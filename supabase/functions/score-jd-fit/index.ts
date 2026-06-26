import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

// OpenRouter configuration
const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY") ?? "";
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const OPENROUTER_EMBEDDING_MODEL = "nvidia/llama-nemotron-embed-vl-1b-v2:free";

// Groq configuration for experience-level alignment
const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GROQ_MODEL = "llama-3.1-8b-instant";

// Rate limiting
const RATE_LIMITS = {
  requestsPerMinute: 20,
  requestsPerDay: 50,
  minIntervalMs: 3100,
};

let lastRequestTime = 0;
let dailyRequestCount = 0;
let dailyResetTime = Date.now() + 24 * 60 * 60 * 1000;

// Similarity thresholds - TODO: Tune empirically
const THRESHOLDS = {
  covered: 0.75,
  partial: 0.50,
};

// Minimum words for coverage status
const MIN_WORDS_FOR_COVERAGE = 20;

interface EmbeddingResponse {
  data?: Array<{ embedding?: number[]; index?: number }>;
  error?: { message?: string; code?: string; type?: string };
}

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string; code?: string; type?: string };
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    magnitudeA += a[i] * a[i];
    magnitudeB += b[i] * b[i];
  }
  magnitudeA = Math.sqrt(magnitudeA);
  magnitudeB = Math.sqrt(magnitudeB);
  if (magnitudeA === 0 || magnitudeB === 0) return 0;
  return dotProduct / (magnitudeA * magnitudeB);
}

async function waitForRateLimit(): Promise<void> {
  const now = Date.now();
  if (now >= dailyResetTime) {
    dailyRequestCount = 0;
    dailyResetTime = now + 24 * 60 * 60 * 1000;
  }
  if (dailyRequestCount >= RATE_LIMITS.requestsPerDay) {
    throw new Error(`DAILY_LIMIT_REACHED`);
  }
  const elapsed = now - lastRequestTime;
  if (elapsed < RATE_LIMITS.minIntervalMs) {
    await new Promise((resolve) => setTimeout(resolve, RATE_LIMITS.minIntervalMs - elapsed));
  }
  lastRequestTime = Date.now();
  dailyRequestCount++;
}

async function createEmbedding(text: string): Promise<number[]> {
  if (!OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY not configured");
  }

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
    throw new Error(`OpenRouter API error: ${res.status} ${errBody}`);
  }

  const data: EmbeddingResponse = await res.json();
  if (data.error) {
    throw new Error(`OpenRouter error: ${data.error.message}`);
  }

  const embedding = data.data?.[0]?.embedding;
  if (!embedding || embedding.length === 0) {
    throw new Error("No embedding returned");
  }

  return embedding;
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
 * Store JD requirement embeddings
 */
async function storeJDRequirementEmbeddings(
  sessionId: string,
  requirements: Array<{ type: string; text: string }>
): Promise<void> {
  // Store each requirement's embedding
  for (const req of requirements) {
    try {
      const embedding = await createEmbedding(req.text);
      await fetch(`${SUPABASE_URL}/rest/v1/jd_requirements_embeddings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          session_id: sessionId,
          requirement_type: req.type,
          requirement_text: req.text,
          embedding,
          model: OPENROUTER_EMBEDDING_MODEL,
        }),
      });
    } catch (err) {
      console.error(`Failed to embed requirement "${req.text}":`, err);
      // Continue with other requirements
    }
  }
}

/**
 * Get all JD requirement embeddings for a session
 */
async function getJDRequirementEmbeddings(
  sessionId: string
): Promise<Array<{ id: number; type: string; text: string; embedding: number[] }>> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/jd_requirements_embeddings?session_id=eq.${sessionId}&select=id,requirement_type,requirement_text,embedding`,
    {
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
    }
  );

  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  return data.map((row: Record<string, unknown>) => ({
    id: row.id as number,
    type: row.requirement_type as string,
    text: row.requirement_text as string,
    embedding: row.embedding as number[],
  }));
}

/**
 * Get latest answer embedding for a session
 */
async function getLatestAnswerEmbedding(
  sessionId: string,
  segmentId: string
): Promise<{ embedding: number[]; wordCount: number } | null> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/answer_embeddings?session_id=eq.${sessionId}&segment_id=eq.${segmentId}&select=embedding,word_count`,
    {
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
    }
  );

  if (!res.ok) {
    return null;
  }

  const data = await res.json();
  if (data.length === 0) {
    return null;
  }

  return {
    embedding: data[0].embedding as number[],
    wordCount: data[0].word_count as number,
  };
}

/**
 * Get current coverage scores for a session
 */
async function getCoverageScores(
  sessionId: string
): Promise<Record<string, { maxSimilarity: number; status: string; wordCount: number; requirementType: string; substantiatingSegmentId: string | null }>> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/jd_coverage_scores?session_id=eq.${sessionId}&select=requirement_text,max_similarity,status,word_count,requirement_type,substantiating_segment_id`,
    {
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
    }
  );

  if (!res.ok) {
    return {};
  }

  const data = await res.json().catch(() => []);
  const scores: Record<string, { maxSimilarity: number; status: string; wordCount: number; requirementType: string; substantiatingSegmentId: string | null }> = {};
  for (const row of data) {
    scores[row.requirement_text as string] = {
      maxSimilarity: row.max_similarity as number,
      status: row.status as string,
      wordCount: row.word_count as number,
      requirementType: row.requirement_type as string,
      substantiatingSegmentId: row.substantiating_segment_id as string | null,
    };
  }
  return scores;
}

/**
 * Update or insert coverage score
 */
async function upsertCoverageScore(
  sessionId: string,
  requirementText: string,
  requirementType: string,
  maxSimilarity: number,
  status: string,
  wordCount: number,
  segmentId: string
): Promise<void> {
  // First try to get existing record
  const existingRes = await fetch(
    `${SUPABASE_URL}/rest/v1/jd_coverage_scores?session_id=eq.${sessionId}&requirement_text=eq.${encodeURIComponent(requirementText)}&select=id,max_similarity,status,word_count,substantiating_segment_id`,
    {
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
    }
  );

  const existingData = await existingRes.json().catch(() => []);
  const existingId = existingData[0]?.id;

  if (existingId) {
    const existingSim = existingData[0]?.max_similarity ?? 0;
    const isNewHigher = maxSimilarity > existingSim;
    // Update existing - only if new similarity is higher
    await fetch(`${SUPABASE_URL}/rest/v1/jd_coverage_scores?id=eq.${existingId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        max_similarity: Math.max(maxSimilarity, existingSim),
        status: isNewHigher ? status : existingData[0]?.status,
        word_count: isNewHigher ? wordCount : existingData[0]?.word_count,
        substantiating_segment_id: isNewHigher ? segmentId : existingData[0]?.substantiating_segment_id,
        updated_at: new Date().toISOString(),
      }),
    });
  } else {
    // Insert new
    await fetch(`${SUPABASE_URL}/rest/v1/jd_coverage_scores`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        session_id: sessionId,
        requirement_type: requirementType,
        requirement_text: requirementText,
        max_similarity: maxSimilarity,
        status,
        word_count: wordCount,
        substantiating_segment_id: segmentId,
      }),
    });
  }
}

/**
 * Score experience level alignment
 */
async function scoreExperienceAlignment(
  sessionId: string,
  transcriptText: string,
  requiredLevel: string,
  requiredYears: string
): Promise<{ alignment: string; confidence: number }> {
  if (!GROQ_API_KEY) {
    return { alignment: "unknown", confidence: 0 };
  }

  const prompt = `You are judging whether a candidate's described experience matches the required level. Reply with ONLY a JSON object.

Based on this transcript excerpt, judge if the candidate's described experience appears to be:
- "under" - Below the required level
- "matched" - At approximately the required level
- "over" - Above the required level

Required level: ${requiredLevel}
Required years: ${requiredYears}

Transcript excerpt (last few answers):
"${transcriptText.slice(0, 2000)}"

Required JSON format:
{
  "alignment": "under" | "matched" | "over",
  "confidence": 0.0_to_1.0,
  "reasoning": "brief explanation"
}`;

  try {
    const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 200,
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      return { alignment: "unknown", confidence: 0 };
    }

    const data: GroqResponse = await res.json();
    const content = data.choices?.[0]?.message?.content ?? "";
    const parsed = parseModelJson(content);

    if (parsed && typeof parsed.alignment === "string" && typeof parsed.confidence === "number") {
      return {
        alignment: parsed.alignment,
        confidence: Math.min(1, Math.max(0, parsed.confidence)),
      };
    }
    return { alignment: "unknown", confidence: 0 };
  } catch {
    return { alignment: "unknown", confidence: 0 };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { action, sessionId, segmentId, requirements, requiredLevel, requiredYears, transcriptText } = body;

    if (!sessionId) {
      return new Response(
        JSON.stringify({ error: "sessionId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: Store JD requirements embeddings
    if (action === "store_requirements" && requirements) {
      if (!OPENROUTER_API_KEY) {
        return new Response(
          JSON.stringify({ error: "OPENROUTER_API_KEY not configured" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Auto-create/upsert the session into interview_sessions to satisfy foreign key constraints
      try {
        const jdJson = body.parsedJD ?? {};
        const candName = body.candidateName ?? "Candidate";
        const roomName = `interview-${sessionId}`;

        // Attempt to insert/upsert the session record
        const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/interview_sessions?id=eq.${sessionId}`, {
          headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` },
        });
        const checkData = await checkRes.json().catch(() => []);
        if (checkData.length === 0) {
          // Insert
          await fetch(`${SUPABASE_URL}/rest/v1/interview_sessions`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              Prefer: "return=minimal",
            },
            body: JSON.stringify({
              id: sessionId,
              room_name: roomName,
              candidate_name: candName,
              jd_json: jdJson,
              status: "active",
              started_at: new Date().toISOString(),
            }),
          });
        } else {
          // Update
          await fetch(`${SUPABASE_URL}/rest/v1/interview_sessions?id=eq.${sessionId}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              apikey: SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              Prefer: "return=minimal",
            },
            body: JSON.stringify({
              jd_json: jdJson,
              candidate_name: candName,
            }),
          });
        }
      } catch (err) {
        console.error("Failed to auto-create session in DB:", err);
      }

      await storeJDRequirementEmbeddings(
        sessionId,
        requirements as Array<{ type: string; text: string }>
      );

      return new Response(
        JSON.stringify({ ok: true, stored: requirements.length }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: Score answer against JD requirements
    if (action === "score_answer" && segmentId) {
      const jdReqs = await getJDRequirementEmbeddings(sessionId);

      if (jdReqs.length === 0) {
        return new Response(
          JSON.stringify({ error: "No JD requirements stored for this session", ok: false }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const answerEmbedding = await getLatestAnswerEmbedding(sessionId, segmentId);
      if (!answerEmbedding) {
        return new Response(
          JSON.stringify({ error: "No embedding found for this answer", ok: false }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const wordCount = answerEmbedding.wordCount;
      const meetsMinWords = wordCount >= MIN_WORDS_FOR_COVERAGE;

      const scores: Array<{
        requirement: string;
        type: string;
        similarity: number;
        status: string;
        canFlipToCovered: boolean;
      }> = [];

      for (const req of jdReqs) {
        const similarity = cosineSimilarity(answerEmbedding.embedding, req.embedding);

        // Determine status
        let status: string;
        if (similarity >= THRESHOLDS.covered && meetsMinWords) {
          status = "covered";
        } else if (similarity >= THRESHOLDS.partial) {
          status = "partial";
        } else {
          status = "not_covered";
        }

        // Update coverage tracking (takes max across all answers)
        await upsertCoverageScore(sessionId, req.text, req.type, similarity, status, wordCount, segmentId);

        scores.push({
          requirement: req.text,
          type: req.type,
          similarity,
          status,
          canFlipToCovered: meetsMinWords,
        });
      }

      return new Response(
        JSON.stringify({
          ok: true,
          segmentId,
          scores,
          wordCount,
          meetsMinWords,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: Get current coverage summary
    if (action === "get_coverage") {
      const coverage = await getCoverageScores(sessionId);

      const skills: Array<{ text: string; status: string; similarity: number; substantiatingSegmentId: string | null }> = [];
      const responsibilities: Array<{ text: string; status: string; similarity: number; substantiatingSegmentId: string | null }> = [];
      const culture: Array<{ text: string; status: string; similarity: number; substantiatingSegmentId: string | null }> = [];

      for (const [text, data] of Object.entries(coverage)) {
        const entry = {
          text,
          status: data.status,
          similarity: data.maxSimilarity,
          substantiatingSegmentId: data.substantiatingSegmentId,
        };
        if (data.requirementType === "skill") {
          skills.push(entry);
        } else if (data.requirementType === "responsibility") {
          responsibilities.push(entry);
        } else if (data.requirementType === "culture") {
          culture.push(entry);
        }
      }

      // Calculate skill match percentage (using skill status)
      const coveredCount = skills.filter((s) => s.status === "covered").length;
      const totalCount = skills.length || 1;
      const matchPercentage = Math.round((coveredCount / totalCount) * 100);

      return new Response(
        JSON.stringify({
          ok: true,
          skills,
          responsibilities,
          culture,
          matchPercentage,
          totalRequirements: totalCount,
          coveredCount,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: Score experience alignment
    if (action === "score_experience" && transcriptText) {
      const result = await scoreExperienceAlignment(
        sessionId,
        transcriptText,
        requiredLevel || "mid",
        requiredYears || "0"
      );

      return new Response(
        JSON.stringify({
          ok: true,
          alignment: result.alignment,
          confidence: result.confidence,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action. Use: store_requirements, score_answer, get_coverage, or score_experience" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
