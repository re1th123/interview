import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GROQ_MODEL = "llama-3.1-8b-instant";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

async function fetchSessionMetrics(sessionId: string): Promise<{
  linguistic: Record<string, unknown>[];
  vocal: Record<string, unknown>[];
  visual: Record<string, unknown>[];
  transcript: { speaker: string; text: string }[];
  alerts: { alert_type: string; message: string }[];
}> {
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  };

  const [lingRes, vocalRes, visualRes, transcriptRes, alertsRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/linguistic_metrics?session_id=eq.${sessionId}&select=*&order=created_at.asc&limit=20`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/vocal_metrics?session_id=eq.${sessionId}&select=*&order=created_at.asc&limit=20`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/visual_metrics?session_id=eq.${sessionId}&select=*&order=created_at.asc&limit=20`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/transcript_segments?session_id=eq.${sessionId}&select=speaker,text&is_final=eq.true&order=created_at.asc`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/session_alerts?session_id=eq.${sessionId}&select=alert_type,message&order=created_at.asc`, { headers }),
  ]);

  return {
    linguistic: lingRes.ok ? await lingRes.json() : [],
    vocal: vocalRes.ok ? await vocalRes.json() : [],
    visual: visualRes.ok ? await visualRes.json() : [],
    transcript: transcriptRes.ok ? await transcriptRes.json() : [],
    alerts: alertsRes.ok ? await alertsRes.json() : [],
  };
}

async function callGroq(prompt: string): Promise<string> {
  if (!GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY not configured");
  }

  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 300,
      temperature: 0.5,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`Groq API error: ${res.status} ${errBody}`);
  }

  const data: GroqResponse = await res.json();
  if (data.error) {
    throw new Error(`Groq error: ${data.error.message}`);
  }

  return data.choices?.[0]?.message?.content ?? "";
}

function buildSummaryPrompt(
  metrics: Awaited<ReturnType<typeof fetchSessionMetrics>>,
  role: string,
  overallScore: number | null
): string {
  const avgLinguistic = metrics.linguistic.length > 0
    ? {
        lexicalDiversity: metrics.linguistic.reduce((s: number, m: Record<string, unknown>) => s + ((m.lexical_diversity as number) ?? 0), 0) / metrics.linguistic.length,
        coherence: metrics.linguistic.reduce((s: number, m: Record<string, unknown>) => s + ((m.logical_coherence as number) ?? 0), 0) / metrics.linguistic.length,
      }
    : null;

  const avgVocal = metrics.vocal.length > 0
    ? {
        speechRate: metrics.vocal.reduce((s: number, m: Record<string, unknown>) => s + ((m.speech_rate_wpm as number) ?? 0), 0) / metrics.vocal.length,
        stress: (metrics.vocal.map(m => m.vocal_stress).filter(Boolean).pop() as string) ?? 'unknown',
      }
    : null;

  const avgVisual = metrics.visual.length > 0
    ? {
        eyeContact: metrics.visual.reduce((s: number, m: Record<string, unknown>) => s + ((m.eye_contact_percentage as number) ?? 0), 0) / metrics.visual.length,
        engagement: metrics.visual.reduce((s: number, m: Record<string, unknown>) => s + ((m.engagement_score as number) ?? 0), 0) / metrics.visual.length,
      }
    : null;

  const candidateAnswers = metrics.transcript
    .filter(t => t.speaker === 'candidate')
    .slice(-5)
    .map(t => t.text.slice(0, 150))
    .join('\n');

  const alertSummary = metrics.alerts.length > 0
    ? `${metrics.alerts.length} alerts: ${metrics.alerts.slice(0, 3).map(a => a.alert_type).join(', ')}`
    : 'No alerts triggered';

  return `Generate a brief, neutral summary paragraph (3-4 sentences) for an interview report.

IMPORTANT CONSTRAINTS:
1. Stay DESCRIPTIVE - do NOT make hire/no-hire recommendations
2. Acknowledge data limitations honestly (insufficient data, consent gaps)
3. Use professional, observation-focused language
4. This summary supports human judgment - it does not replace it

Candidate role: ${role}
Overall Fit Score: ${overallScore !== null ? overallScore : 'N/A'}/100

Metrics:
- Linguistic: Lexical diversity ${avgLinguistic ? `${(avgLinguistic.lexicalDiversity * 100).toFixed(0)}%` : 'N/A'}, Coherence ${avgLinguistic ? avgLinguistic.coherence.toFixed(0) : 'N/A'}
- Vocal: Speech rate ${avgVocal ? `${avgVocal.speechRate.toFixed(0)} WPM` : 'N/A'}, Stress ${avgVocal?.stress ?? 'N/A'}
- Visual: ${avgVisual ? `Eye contact ${avgVisual.eyeContact.toFixed(0)}%, Engagement ${avgVisual.engagement.toFixed(0)}` : 'Not available (no consent or data)'}
- Alerts: ${alertSummary}

Recent candidate answers excerpt:
${candidateAnswers || 'N/A'}

Write ONLY the summary paragraph (no headers, no bullet points):`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { sessionId, role, overallScore } = body;

    if (!sessionId) {
      return new Response(
        JSON.stringify({ error: "sessionId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const metrics = await fetchSessionMetrics(sessionId);
    const prompt = buildSummaryPrompt(metrics, role || "Software Engineer", overallScore);

    let summary: string;
    try {
      summary = await callGroq(prompt);
    } catch (err) {
      // Fallback to a basic summary without Groq
      const hasLinguistic = metrics.linguistic.length > 0;
      const hasVocal = metrics.vocal.length > 0;
      const hasVisual = metrics.visual.length > 0;

      summary = `This interview session for the ${role || "Software Engineer"} position was analyzed using ` +
        `${hasLinguistic ? 'linguistic metrics' : ''}${hasVocal ? (hasLinguistic ? ', vocal analysis' : 'vocal analysis') : ''}` +
        `${hasVisual ? ', and visual engagement signals' : ''}. ` +
        `${!hasVisual ? 'Visual analysis was not available for this session. ' : ''}` +
        `${metrics.alerts.length > 0 ? `${metrics.alerts.length} alert(s) were logged during the session.` : 'No notable alerts were triggered.'} ` +
        `Review the detailed metrics below for a comprehensive assessment.`;
    }

    return new Response(
      JSON.stringify({ summary }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
