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
  error?: { message?: string };
}

const CONTRADICTION_PROMPT = `Analyze if the recent answer contains a genuine factual contradiction with prior statements.

IMPORTANT INSTRUCTIONS:
1. Only flag HIGH-CONFIDENCE factual conflicts (e.g., "I have 5 years experience" vs "I have 2 years experience")
2. IGNORE stylistic rephrasing or elaboration
3. IGNORE self-corrections like "Actually, let me correct that..." - these are NOT contradictions
4. IGNORE different aspects of the same topic
5. Only flag contradictions where the candidate states mutually exclusive facts

Prior answers:
{priorAnswers}

Recent answer to check:
{recentAnswer}

Respond in JSON format only:
{
  "contradiction": true/false,
  "confidence": 0-100,
  "message": "Brief neutral description if contradiction found, empty if none"
}

JSON response:`;

function stripFences(text: string): string {
  let stripped = text.trim();
  stripped = stripped.replace(/^```(?:json)?\s*\n?/i, "");
  stripped = stripped.replace(/\n?```\s*$/i, "");
  return stripped.trim();
}

async function callGroq(prompt: string): Promise<{ contradiction: boolean; confidence: number; message: string }> {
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
      max_tokens: 100,
      temperature: 0.2,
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

  const content = stripFences(data.choices?.[0]?.message?.content ?? "{}");

  try {
    const parsed = JSON.parse(content);
    return {
      contradiction: parsed.contradiction ?? false,
      message: parsed.message ?? "",
      confidence: parsed.confidence ?? 50,
    };
  } catch {
    return { contradiction: false, message: "", confidence: 0 };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { recentAnswer, priorAnswers } = body;

    if (!recentAnswer || !priorAnswers) {
      return new Response(
        JSON.stringify({ error: "recentAnswer and priorAnswers are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Truncate to stay in context limits
    const truncatedPrior = priorAnswers.length > 2000 ? priorAnswers.slice(-2000) : priorAnswers;
    const truncatedRecent = recentAnswer.length > 500 ? recentAnswer.slice(0, 500) : recentAnswer;

    const prompt = CONTRADICTION_PROMPT
      .replace("{priorAnswers}", truncatedPrior)
      .replace("{recentAnswer}", truncatedRecent);

    const result = await callGroq(prompt);

    return new Response(
      JSON.stringify(result),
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
