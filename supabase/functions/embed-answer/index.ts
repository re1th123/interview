import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// OpenRouter configuration
const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY") ?? "";
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
// NVIDIA Llama Nemotron Embed VL 1B V2 (free tier) - multimodal embedding model
// Using text-only mode for this use case
const OPENROUTER_EMBEDDING_MODEL = "nvidia/llama-nemotron-embed-vl-1b-v2:free";

// Rate limiting: Free tier is 50 requests/day, 20 requests/minute
const RATE_LIMITS = {
  requestsPerMinute: 20,
  requestsPerDay: 50,
  minIntervalMs: 3100, // ~19 req/min to stay under limit with buffer
};

let lastRequestTime = 0;
let dailyRequestCount = 0;
let dailyResetTime = Date.now() + 24 * 60 * 60 * 1000;

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

// Groq configuration for fallback relevance judging
const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GROQ_MODEL = "llama-3.1-8b-instant";

// Scoring mode type
type ScoringMode = "embedding" | "chat_fallback" | "unavailable";

interface EmbeddingResponse {
  data?: Array<{ embedding?: number[]; index?: number }>;
  error?: { message?: string; code?: string; type?: string };
}

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string; code?: string; type?: string };
}

interface RelevanceScore {
  skill: string;
  score: number; // 0-1
  matched: boolean;
}

async function waitForRateLimit(): Promise<void> {
  const now = Date.now();

  // Reset daily counter if 24h passed
  if (now >= dailyResetTime) {
    dailyRequestCount = 0;
    dailyResetTime = now + 24 * 60 * 60 * 1000;
  }

  // Check daily limit
  if (dailyRequestCount >= RATE_LIMITS.requestsPerDay) {
    throw new Error(`DAILY_LIMIT_REACHED: Daily request limit (${RATE_LIMITS.requestsPerDay}) reached`);
  }

  // Check minute limit
  const elapsed = now - lastRequestTime;
  if (elapsed < RATE_LIMITS.minIntervalMs) {
    await new Promise((resolve) => setTimeout(resolve, RATE_LIMITS.minIntervalMs - elapsed));
  }

  lastRequestTime = Date.now();
  dailyRequestCount++;
}

function stripFences(text: string): string {
  let stripped = text.trim();
  stripped = stripped.replace(/^```(?:json)?\s*\n?/i, "");
  stripped = stripped.replace(/\n?```\s*$/i, "");
  return stripped.trim();
}

function parseModelJson(text: string): Record<string, unknown> | null {
  const stripped = stripFences(text);
  try {
    return JSON.parse(stripped);
  } catch {
    const jsonMatch = stripped.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Create embedding via OpenRouter with rate limiting.
 * Returns null if rate limited or API unavailable.
 */
async function createEmbedding(text: string): Promise<{ embedding: number[]; mode: ScoringMode } | null> {
  if (!OPENROUTER_API_KEY) {
    return null;
  }

  try {
    await waitForRateLimit();

    const res = await fetch(`${OPENROUTER_BASE_URL}/embeddings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        model: OPENROUTER_EMBEDDING_MODEL,
        input: text.slice(0, 2000),
        encoding_format: "float",
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      // Check for rate limit or daily cap
      if (res.status === 429) {
        throw new Error(`RATE_LIMITED: ${errBody}`);
      }
      throw new Error(`OpenRouter API error: ${res.status} ${errBody}`);
    }

    const data: EmbeddingResponse = await res.json();
    if (data.error) {
      throw new Error(`OpenRouter error: ${data.error.message ?? JSON.stringify(data.error)}`);
    }

    const embedding = data.data?.[0]?.embedding;
    if (!embedding || embedding.length === 0) {
      throw new Error("No embedding returned from OpenRouter");
    }

    return { embedding, mode: "embedding" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    // Signal that we should fall back to chat-based scoring
    if (message.includes("DAILY_LIMIT_REACHED") || message.includes("RATE_LIMITED")) {
      console.log(`Embedding failed (${message}), falling back to chat-based scoring`);
    }
    return null;
  }
}

/**
 * Fallback relevance scoring using Groq chat.
 * Judges which skills/responsibilities an answer addresses and how strongly.
 */
async function judgeRelevanceWithChat(
  answerText: string,
  skills: string[],
  responsibilities: string[]
): Promise<{ scores: RelevanceScore[]; mode: ScoringMode }> {
  if (!GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY not configured for fallback scoring");
  }

  const items = [
    ...skills.map((s) => ({ type: "skill" as const, text: s })),
    ...responsibilities.map((r) => ({ type: "responsibility" as const, text: r })),
  ];

  if (items.length === 0) {
    return { scores: [], mode: "unavailable" };
  }

  const prompt = `You are scoring how well an interview answer addresses specific JD requirements. Reply with ONLY a JSON object, no markdown.

For each item, judge how strongly the answer demonstrates that skill or addresses that responsibility:
- 0.0: Not mentioned or irrelevant
- 0.3: Briefly touched, weak indication
- 0.5: Mentioned with some detail but not deeply
- 0.7: Clear evidence with specifics
- 1.0: Strong, detailed evidence directly addressing it

Interview Answer: "${answerText.slice(0, 1500)}"

Items to score:
${items.map((item, i) => `${i + 1}. [${item.type}] ${item.text}`).join("\n")}

Required JSON format:
{
  "scores": [
    {"item_index": 0, "score": 0.0_to_1.0},
    {"item_index": 1, "score": 0.0_to_1.0},
    ...
  ]
}`;

  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 600,
      temperature: 0.1,
      response_format: { type: "json_object" },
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
  const parsed = parseModelJson(content);

  const scores: RelevanceScore[] = [];
  if (parsed && Array.isArray(parsed.scores)) {
    for (const item of parsed.scores) {
      if (
        typeof item === "object" &&
        item !== null &&
        typeof (item as Record<string, unknown>).item_index === "number" &&
        typeof (item as Record<string, unknown>).score === "number"
      ) {
        const idx = (item as Record<string, unknown>).item_index as number;
        const score = Math.min(1, Math.max(0, (item as Record<string, unknown>).score as number));
        if (idx >= 0 && idx < items.length) {
          scores.push({
            skill: items[idx].text,
            score,
            matched: score >= 0.5,
          });
        }
      }
    }
  }

  // Fill in any missing items with 0 scores
  for (let i = 0; i < items.length; i++) {
    if (!scores.find((s) => s.skill === items[i].text)) {
      scores.push({
        skill: items[i].text,
        score: 0,
        matched: false,
      });
    }
  }

  return { scores, mode: "chat_fallback" };
}

async function saveEmbedding(
  sessionId: string,
  segmentId: string,
  embedding: number[],
  wordCount: number
) {
  await fetch(`${SUPABASE_URL}/rest/v1/answer_embeddings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      session_id: sessionId,
      segment_id: segmentId,
      embedding,
      model: OPENROUTER_EMBEDDING_MODEL,
      word_count: wordCount,
      scoring_mode: "embedding",
    }),
  });
}

async function saveRelevanceScores(
  sessionId: string,
  segmentId: string,
  scores: RelevanceScore[],
  mode: ScoringMode,
  wordCount: number
) {
  // Store scores in a separate table for chat-fallback mode
  await fetch(`${SUPABASE_URL}/rest/v1/relevance_scores`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      session_id: sessionId,
      segment_id: segmentId,
      scores: JSON.stringify(scores),
      scoring_mode: mode,
      word_count: wordCount,
    }),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { sessionId, segmentId, text, speaker, skills, responsibilities } = body;

    if (!sessionId || !segmentId || !text) {
      return new Response(
        JSON.stringify({ error: "sessionId, segmentId, and text are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Only process candidate answers
    if (speaker && speaker !== "candidate") {
      return new Response(
        JSON.stringify({ ok: true, skipped: true, reason: "not a candidate segment" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const wordCount = text.split(/\s+/).filter((w: string) => w.length > 0).length;

    // Try embedding path first
    const embeddingResult = await createEmbedding(text);

    if (embeddingResult) {
      // Embedding succeeded - save and return
      await saveEmbedding(sessionId, segmentId, embeddingResult.embedding, wordCount);

      return new Response(
        JSON.stringify({
          ok: true,
          segmentId,
          dimensions: embeddingResult.embedding.length,
          model: OPENROUTER_EMBEDDING_MODEL,
          mode: "embedding",
          wordCount,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Embedding failed - fall back to chat-based relevance scoring
    // Need skills and responsibilities for fallback
    const validSkills = Array.isArray(skills) ? skills.filter((s: string) => typeof s === "string") : [];
    const validResp = Array.isArray(responsibilities)
      ? responsibilities.filter((r: string) => typeof r === "string")
      : [];

    if (validSkills.length === 0 && validResp.length === 0) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Embedding failed and no JD requirements available for fallback scoring",
          mode: "unavailable",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!GROQ_API_KEY) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Embedding failed and GROQ_API_KEY not configured for fallback",
          mode: "unavailable",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use chat fallback
    const { scores, mode } = await judgeRelevanceWithChat(text, validSkills, validResp);
    await saveRelevanceScores(sessionId, segmentId, scores, mode, wordCount);

    return new Response(
      JSON.stringify({
        ok: true,
        segmentId,
        mode: "chat_fallback",
        scores,
        wordCount,
        reason: "Using chat-based relevance scoring (embedding unavailable or rate-limited)",
      }),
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
