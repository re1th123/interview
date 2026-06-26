import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GROQ_MODEL = "llama-3.1-8b-instant";

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string; code?: string; type?: string };
}

const INTERPRETATION_PROMPTS: Record<string, string> = {
  comm: `Generate a brief (1 sentence, under 20 words) interpretation of this Communication Quotient score. The candidate has {score}/100 ({band} range). Based on: {inputs}. Respond with ONLY the interpretation text, no JSON.`,
  eq: `Generate a brief (1 sentence, under 20 words) interpretation of this EQ Index score. The candidate has {score}/100 ({band} range). Based on: {inputs}. Respond with ONLY the interpretation text, no JSON.`,
  aq: `Generate a brief (1 sentence, under 20 words) interpretation of this AQ/Composure Index score. The candidate has {score}/100 ({band} range). Based on: {inputs}. Respond with ONLY the interpretation text, no JSON.`,
  cq: `Generate a brief (1 sentence, under 20 words) interpretation of this CQ Index score. The candidate has {score}/100 ({band} range). Based on: {inputs}. Respond with ONLY the interpretation text, no JSON.`,
  conf: `Generate a brief (1 sentence, under 20 words) interpretation of this Confidence Index score. The candidate has {score}/100 ({band} range). Based on: {inputs}. Respond with ONLY the interpretation text, no JSON.`,
  wq: `Generate a brief (1 sentence, under 20 words) interpretation of this Work Quotient (WQ) score. The candidate has {score}/100 ({band} range). Based on: {inputs}. Respond with ONLY the interpretation text, no JSON.`,
  iq_proxy: `Generate a brief (1 sentence, under 20 words) interpretation of this IQ Proxy score — a heuristic measure of observable reasoning patterns in this interview context, NOT a validated intelligence measure. The candidate has {score}/100 ({band} range). Based on: {inputs}. Respond with ONLY the interpretation text, no JSON.`,
  overall: `Generate a brief (1 sentence, under 20 words) interpretation of this Overall Fit Score. The candidate has {score}/100 ({band} range). Based on: {inputs}. Respond with ONLY the interpretation text, no JSON.`,
};

const FALLBACK_INTERPRETATIONS: Record<string, Record<string, string>> = {
  comm: {
    "Very Low": "Communication needs significant development",
    "Low": "Basic communication skills with room for improvement",
    "Moderate": "Competent communication with some areas to strengthen",
    "Moderate-High": "Strong communication skills overall",
    "High": "Very effective communicator",
    "Very High": "Exceptional communication abilities",
  },
  eq: {
    "Very Low": "Limited emotional awareness signals",
    "Low": "Developing emotional intelligence",
    "Moderate": "Adequate emotional awareness",
    "Moderate-High": "Good emotional intelligence",
    "High": "Strong emotional awareness",
    "Very High": "Exceptional emotional intelligence",
  },
  aq: {
    "Very Low": "High stress reactivity observed",
    "Low": "Some stress signals under pressure",
    "Moderate": "Reasonable composure with fluctuations",
    "Moderate-High": "Generally composed under pressure",
    "High": "Strong stress resilience",
    "Very High": "Exceptional composure throughout",
  },
  cq: {
    "Very Low": "Limited curiosity signals",
    "Low": "Minimal follow-up or elaboration",
    "Moderate": "Moderate engagement with topics",
    "Moderate-High": "Good curiosity and depth",
    "High": "Strong intellectual engagement",
    "Very High": "Exceptional curiosity and depth",
  },
  conf: {
    "Very Low": "Low confidence indicators observed",
    "Low": "Some confidence hesitation",
    "Moderate": "Adequate confidence with variation",
    "Moderate-High": "Generally confident presentation",
    "High": "Strong self-assurance",
    "Very High": "Exceptional confidence throughout",
  },
  overall: {
    "Very Low": "Below expectations for this role",
    "Low": "Some gaps vs role requirements",
    "Moderate": "Partial match with growth areas",
    "Moderate-High": "Good overall alignment with role",
    "High": "Strong fit for this position",
    "Very High": "Exceptional match for role requirements",
  },
  wq: {
    "Very Low": "Ownership and follow-through need significant development",
    "Low": "Basic ownership signals with room for improvement",
    "Moderate": "Competent ownership and follow-through with some gaps",
    "Moderate-High": "Strong ownership and results orientation",
    "High": "Very strong work ethic and accountability",
    "Very High": "Exceptional ownership, follow-through, and accountability",
  },
  iq_proxy: {
    "Very Low": "Reasoning structure needs significant development",
    "Low": "Basic reasoning patterns with room for improvement",
    "Moderate": "Adequate reasoning structure with some gaps",
    "Moderate-High": "Good analytical reasoning and problem decomposition",
    "High": "Strong systematic reasoning and logical structure",
    "Very High": "Exceptional reasoning clarity and problem-solving structure",
  },
};

function stripFences(text: string): string {
  let stripped = text.trim();
  stripped = stripped.replace(/^```(?:json)?\s*\n?/i, "");
  stripped = stripped.replace(/\n?```\s*$/i, "");
  return stripped.trim();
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
      max_tokens: 50,
      temperature: 0.3,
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

  const content = data.choices?.[0]?.message?.content ?? "";
  return stripFences(content);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { compositeKey } = body;

    if (!compositeKey) {
      return new Response(
        JSON.stringify({ error: "compositeKey is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (compositeKey === "personality_signals") {
      const { signals } = body;
      if (!Array.isArray(signals)) {
        return new Response(
          JSON.stringify({ error: "signals array is required for personality_signals" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const signalsList = signals.map((s: any) => `- ${s.name}: ${s.score}/100 (${s.band} strength)`).join("\n");
      const prompt = `You are providing a professional interpretation of a candidate's language pattern signals observed during a live interview.
These are communication style observations only, NOT a stable personality assessment.

Review the following five communication signal dimensions:
${signalsList}

Generate a single combined summary paragraph (under 60 words) interpreting these patterns.
Follow these rules strictly:
1. Describe communication patterns observed in this specific interview only. Use phrasing like "in this interview, the candidate's responses showed..." or "the candidate displayed a pattern of...".
2. NEVER use trait labels like "introverted", "extroverted", "agreeable", "conscientious", "neurotic", "stable", etc.
3. NEVER make personality conclusions or claim this reflects stable traits.
4. NEVER make a hire/no-hire implication or evaluation.
5. Respond with ONLY the single paragraph of text, no JSON, no introduction, no markdown.`;

      let interpretation: string;
      try {
        interpretation = await callGroq(prompt);
        if (interpretation.length > 250) {
          interpretation = interpretation.slice(0, 247) + "...";
        }
      } catch (err) {
        console.log(`Groq call failed for personality signals: ${err}`);
        interpretation = "The candidate's communication style in this interview showed balanced energy and collaborative framing, with moderate structure and curiosity patterns. These observations are based on language patterns in this interview only.";
      }

      return new Response(
        JSON.stringify({ interpretation }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { score, band, contributingInputs } = body;

    if (score === undefined || !band) {
      return new Response(
        JSON.stringify({ error: "score and band are required for single composite quotients" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get prompt template
    const promptTemplate = INTERPRETATION_PROMPTS[compositeKey];
    if (!promptTemplate) {
      return new Response(
        JSON.stringify({ error: `Unknown composite key: ${compositeKey}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build prompt
    const inputsLabel = contributingInputs?.join(", ") || "available metrics";
    const prompt = promptTemplate
      .replace("{score}", String(Math.round(score)))
      .replace("{band}", band)
      .replace("{inputs}", inputsLabel);

    // Try Groq call
    let interpretation: string;
    try {
      interpretation = await callGroq(prompt);
      // Validate it's reasonable
      if (interpretation.length > 100) {
        interpretation = interpretation.slice(0, 97) + "...";
      }
    } catch (err) {
      // Fallback to static interpretation
      console.log(`Groq call failed, using fallback: ${err}`);
      const fallbacks = FALLBACK_INTERPRETATIONS[compositeKey];
      interpretation = fallbacks?.[band] ?? `Score in ${band} range`;
    }

    return new Response(
      JSON.stringify({ interpretation }),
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
