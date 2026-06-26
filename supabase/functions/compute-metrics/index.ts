import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Groq API configuration
const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GROQ_SENTIMENT_MODEL = "llama-3.1-8b-instant";
const GROQ_RUBRIC_MODEL = "llama-3.3-70b-versatile";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const FILLER_WORDS = new Set([
  "um", "uh", "like", "you know", "sort of", "kind of", "basically",
  "actually", "literally", "right", "so", "well", "i mean", "honestly",
]);

const HEDGE_PHRASES = [
  "i think", "i believe", "maybe", "possibly", "perhaps", "might",
  "could be", "seems like", "i guess", "sort of", "kind of", "somewhat",
  "it seems", "probably", "apparently",
];

const ASSERTIVE_PHRASES = [
  "definitely", "absolutely", "clearly", "obviously", "certainly",
  "without a doubt", "i am confident", "i know", "i am sure",
  "undoubtedly", "unquestionably", "i can confirm",
];

const OWNERSHIP_PHRASES = [
  "i decided", "i was responsible for", "i owned", "i led",
];

const PASSIVE_PHRASES = [
  "the team did", "we kind of", "it just happened",
];

const FOLLOW_THROUGH_PHRASES = [
  "i delivered", "i followed up", "i made sure", "the outcome was",
];

const TRAIL_OFF_PHRASES = [
  "we started", "i was working on", "we tried",
];

// Collaborative phrases used to detect team framing in Agreeableness.
// Note: Unlike passive/diffuse attribution (penalized by WQ), collaborative framing
// rewards referencing the team ('we', 'our team') ALONGSIDE personal ownership ('I', 'my role').
const COLLABORATIVE_PHRASES = [
  "we", "our team", "my team", "worked with", "collaborated with", "co-developed", "us", "together",
];

// Minimum interval between rubric calls to control costs (ms)
const RUBRIC_MIN_INTERVAL = 5000;
let lastRubricCallTime = 0;

function countFillerWords(text: string): number {
  const lower = text.toLowerCase();
  let count = 0;
  for (const word of FILLER_WORDS) {
    if (lower.includes(word)) count++;
  }
  return count;
}

function countPhraseMatches(text: string, phrases: string[]): number {
  const lower = text.toLowerCase();
  let count = 0;
  for (const phrase of phrases) {
    const regex = new RegExp(`\\b${phrase.replace(/\s+/g, "\\s+")}\\b`, "gi");
    const matches = lower.match(regex);
    if (matches) count += matches.length;
  }
  return count;
}

function computeLexicalDiversity(text: string): number {
  const words = text.toLowerCase().split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return 0;
  const unique = new Set(words);
  return unique.size / words.length;
}

/**
 * Strip markdown code fences from model output.
 * Models sometimes wrap JSON in ```json ... ``` despite instructions.
 */
function stripFences(text: string): string {
  let stripped = text.trim();
  // Remove leading ```json or ```
  stripped = stripped.replace(/^```(?:json)?\s*\n?/i, "");
  // Remove trailing ```
  stripped = stripped.replace(/\n?```\s*$/i, "");
  return stripped.trim();
}

/**
 * Parse JSON from model response with defensive handling.
 * Returns null if parsing fails after stripping fences.
 */
function parseModelJson(text: string): Record<string, unknown> | null {
  const stripped = stripFences(text);
  try {
    return JSON.parse(stripped);
  } catch {
    // Try extracting JSON object from within text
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

interface GroqMessage {
  role: string;
  content: string;
}

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string; code?: string; type?: string };
}

async function callGroq(
  messages: GroqMessage[],
  model: string,
  maxTokens: number = 200,
  temperature: number = 0.3
): Promise<string> {
  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: maxTokens,
      temperature,
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    // Check for Groq rate limit
    if (res.status === 429) {
      throw new Error(`Groq rate limit: ${errBody}`);
    }
    throw new Error(`Groq API error: ${res.status} ${errBody}`);
  }

  const data: GroqResponse = await res.json();
  if (data.error) {
    throw new Error(`Groq error: ${data.error.message ?? JSON.stringify(data.error)}`);
  }

  return data.choices?.[0]?.message?.content ?? "";
}

async function detectQuestionVsAnswer(text: string): Promise<boolean> {
  const prompt = `Classify this speaker segment as either an "answer" or a "question" (clarifying question). Reply with ONLY a JSON object: {"classification": "answer"} or {"classification": "question"}

Segment: "${text.slice(0, 500)}"`;

  try {
    const result = await callGroq(
      [{ role: "user", content: prompt }],
      GROQ_SENTIMENT_MODEL,
      30,
      0.1
    );
    const parsed = parseModelJson(result);
    if (parsed && typeof parsed.classification === "string") {
      return parsed.classification.toLowerCase().includes("answer");
    }
    return true;
  } catch {
    return true;
  }
}

async function scoreRubric(
  text: string,
  questionText: string | null,
  seniorityLevel: string | null,
  jobTitle: string | null,
  requiredSkills: string[] | null
): Promise<any> {
  const now = Date.now();
  const elapsed = now - lastRubricCallTime;
  if (elapsed < RUBRIC_MIN_INTERVAL) {
    await new Promise((resolve) => setTimeout(resolve, RUBRIC_MIN_INTERVAL - elapsed));
  }
  lastRubricCallTime = Date.now();

  const prompt = `You are scoring an interview answer on multiple dimensions. Reply with ONLY a valid JSON object, no markdown, no explanation.

1. LOGICAL_COHERENCE (1-10): Is the reasoning internally consistent? Does the answer flow logically?
2. SPECIFICITY (1-10): Does it include concrete examples, metrics, or details vs vague generalities?
3. GRAMMAR (1-10): Grammatical correctness and sentence clarity.
4. IS_NARRATIVE (boolean): Is this answer telling a story or recounting a specific past experience?
5. STORYTELLING (1-10): Narrative flow and structure (only score if IS_NARRATIVE is true, else 0).
${questionText ? `6. ON_TOPIC_RATIO (0.0-1.0): Does the answer actually address what was asked in the question? (0.0 = completely missed, 1.0 = directly answered).\n   Question: "${questionText}"` : ''}
${seniorityLevel ? `7. JARGON_APPROPRIATENESS (1-10): Does the vocabulary and domain terminology match expectations for a "${seniorityLevel}" level role? (e.g., 1-3 = too basic for senior or confusing/wrong, 7-10 = highly appropriate)` : ''}
8. DOMAIN_KNOWLEDGE_DEPTH (1-10): Evaluate the depth of domain knowledge shown in the answer, specific to the Job Title and Required Skills of this position.
   - 1-3: Surface level or generic answers, lacks specific context or technical depth.
   - 4-7: Moderate depth, shows solid familiarity with tools, techniques, and domain concepts.
   - 8-10: High depth, demonstrates advanced expertise, detailed problem solving, and professional maturity.
   Job Title: "${jobTitle ?? 'Not Specified'}"
   Required Skills: [${requiredSkills ? requiredSkills.map(s => `"${s}"`).join(", ") : 'None specified'}]
9. STAR_COMPLETENESS: Does the answer contain a Situation, Task, Action, and Result? (four booleans + overall completeness percentage 0-100).
10. PROBLEM_SOLVING_STRUCTURE (1-10): How well-structured is the candidate's reasoning? Evaluate:
    - Argument structure: Does the answer present a clear thesis, supporting evidence, and conclusions?
    - Causal reasoning: Does the candidate explain WHY decisions were made, not just WHAT happened?
    - Systematic breakdown: Does the candidate decompose complex problems into components?
    - 1-3: Rambling, no clear structure, assertions without reasoning.
    - 4-7: Some structure, partial causal reasoning, basic problem decomposition.
    - 8-10: Excellent structure, strong causal chains, systematic analytical approach.

Answer: "${text.slice(0, 1000)}"

Required JSON format:
{
  "coherence": <1-10>,
  "specificity": <1-10>,
  "grammar": <1-10>,
  "is_narrative": <boolean>,
  "storytelling": <1-10>,
  ${questionText ? `"on_topic_ratio": <0.0-1.0>,` : ''}
  ${seniorityLevel ? `"jargon_appropriateness": <1-10>,` : ''}
  "domain_knowledge_depth": <1-10>,
  "problem_solving_structure": <1-10>,
  "star_completeness": {
    "situation": <boolean>,
    "task": <boolean>,
    "action": <boolean>,
    "result": <boolean>,
    "percentage": <0-100>
  }
}`;

  const defaultResult = {
    coherence: 5, specificity: 5, grammar: 5,
    is_narrative: false, storytelling: null,
    on_topic_ratio: null, jargon_appropriateness: null,
    domain_knowledge_depth: 5,
    problem_solving_structure: 5,
    star_completeness: { situation: false, task: false, action: false, result: false, percentage: 0 }
  };

  try {
    const result = await callGroq(
      [{ role: "user", content: prompt }],
      GROQ_RUBRIC_MODEL,
      250,
      0.2
    );
    const parsed = parseModelJson(result);
    if (parsed) {
      return {
        coherence: typeof parsed.coherence === "number" ? Math.min(10, Math.max(1, Math.round(parsed.coherence))) : 5,
        specificity: typeof parsed.specificity === "number" ? Math.min(10, Math.max(1, Math.round(parsed.specificity))) : 5,
        grammar: typeof parsed.grammar === "number" ? Math.min(10, Math.max(1, Math.round(parsed.grammar))) : 5,
        is_narrative: typeof parsed.is_narrative === "boolean" ? parsed.is_narrative : false,
        storytelling: typeof parsed.storytelling === "number" && parsed.is_narrative ? Math.min(10, Math.max(1, Math.round(parsed.storytelling))) : null,
        on_topic_ratio: typeof parsed.on_topic_ratio === "number" ? Math.min(1.0, Math.max(0.0, parsed.on_topic_ratio)) : null,
        jargon_appropriateness: typeof parsed.jargon_appropriateness === "number" ? Math.min(10, Math.max(1, Math.round(parsed.jargon_appropriateness))) : null,
        domain_knowledge_depth: typeof parsed.domain_knowledge_depth === "number" ? Math.min(10, Math.max(1, Math.round(parsed.domain_knowledge_depth))) : 5,
        problem_solving_structure: typeof parsed.problem_solving_structure === "number" ? Math.min(10, Math.max(1, Math.round(parsed.problem_solving_structure))) : 5,
        star_completeness: typeof parsed.star_completeness === "object" && parsed.star_completeness !== null ? {
          situation: !!(parsed.star_completeness as any).situation,
          task: !!(parsed.star_completeness as any).task,
          action: !!(parsed.star_completeness as any).action,
          result: !!(parsed.star_completeness as any).result,
          percentage: typeof (parsed.star_completeness as any).percentage === "number" ? Math.min(100, Math.max(0, (parsed.star_completeness as any).percentage)) : 0
        } : defaultResult.star_completeness
      };
    }
    return defaultResult;
  } catch {
    return defaultResult;
  }
}

async function scoreSentiment(text: string): Promise<{ score: number; label: string }> {
  const prompt = `Classify the sentiment of this interview answer. Reply with ONLY a JSON object, no markdown, no explanation.

Sentiment scale: 1=very negative, 50=neutral, 100=very positive.
Labels: "positive", "neutral", or "negative".

Answer: "${text.slice(0, 500)}"

Required JSON format: {"score": <1-100>, "label": "<positive|neutral|negative>"}`;

  try {
    const result = await callGroq(
      [{ role: "user", content: prompt }],
      GROQ_SENTIMENT_MODEL,
      30,
      0.1
    );
    const parsed = parseModelJson(result);
    if (parsed) {
      const score = typeof parsed.score === "number"
        ? Math.min(100, Math.max(1, Math.round(parsed.score)))
        : 50;
      const label = typeof parsed.label === "string"
        ? parsed.label.toLowerCase()
        : "neutral";
      return {
        score,
        label: ["positive", "negative", "neutral"].includes(label) ? label : "neutral",
      };
    }
    return { score: 50, label: "neutral" };
  } catch {
    return { score: 50, label: "neutral" };
  }
}

async function saveMetrics(sessionId: string, segmentId: string, speaker: string, metrics: Record<string, unknown>) {
  await fetch(`${SUPABASE_URL}/rest/v1/linguistic_metrics`, {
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
      speaker,
      ...metrics,
    }),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (!GROQ_API_KEY) {
      return new Response(
        JSON.stringify({ error: "GROQ_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { sessionId, segmentId, speaker, text, durationMs, wordCount, isProbing } = body;

    if (!sessionId || !segmentId || !text) {
      return new Response(
        JSON.stringify({ error: "sessionId, segmentId, and text are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const words = text.split(/\s+/).filter((w: string) => w.length > 0);
    const actualWordCount = wordCount || words.length;

    // Minimum word check — below 10 words, many metrics aren't meaningful
    const isScorable = actualWordCount >= 10;

    // Fast local computations
    const fillerCount = countFillerWords(text);
    const durationMin = (durationMs || 1) / 60000;
    const speechRateWpm = durationMs > 0 ? (actualWordCount / durationMin) : null;
    const fillerRate = durationMin > 0 ? fillerCount / durationMin : null;
    const lexicalDiversity = computeLexicalDiversity(text);
    const hedgeCount = countPhraseMatches(text, HEDGE_PHRASES);
    const assertiveCount = countPhraseMatches(text, ASSERTIVE_PHRASES);
    const totalHedgeAssertive = hedgeCount + assertiveCount;
    const hedgingAssertiveRatio = totalHedgeAssertive > 0 ? assertiveCount / totalHedgeAssertive : 0.5;

    const ownershipCount = countPhraseMatches(text, OWNERSHIP_PHRASES);
    const passiveCount = countPhraseMatches(text, PASSIVE_PHRASES);
    const totalOwnershipPassive = ownershipCount + passiveCount;
    const ownershipScore = totalOwnershipPassive > 0 ? (ownershipCount / totalOwnershipPassive) * 100 : 50;

    const followThroughCount = countPhraseMatches(text, FOLLOW_THROUGH_PHRASES);
    const trailOffCount = countPhraseMatches(text, TRAIL_OFF_PHRASES);
    const totalFollowThrough = followThroughCount + trailOffCount;
    const followThroughScore = totalFollowThrough > 0 ? (followThroughCount / totalFollowThrough) * 100 : 50;

    let isAnswer = true;
    let sentiment = { score: 50, label: "neutral" };
    let rubricResult: any = {
      coherence: 5, specificity: 5, grammar: 5,
      is_narrative: false, storytelling: null,
      on_topic_ratio: null, jargon_appropriateness: null,
      domain_knowledge_depth: 5,
      star_completeness: { situation: false, task: false, action: false, result: false, percentage: 0 }
    };
    let isStale = false;

    // Fetch context for prompt
    let seniorityLevel: string | null = null;
    let jobTitle: string | null = null;
    let requiredSkills: string[] | null = null;
    let questionText: string | null = null;

    if (isScorable && speaker === "candidate") {
      try {
        const jdRes = await fetch(`${SUPABASE_URL}/rest/v1/interview_sessions?id=eq.${sessionId}&select=jd_json`, {
          method: "GET",
          headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` },
        });
        const jdData = await jdRes.json();
        if (jdData && jdData.length > 0 && jdData[0].jd_json) {
          seniorityLevel = jdData[0].jd_json.seniorityLevel ?? null;
          jobTitle = jdData[0].jd_json.jobTitle ?? null;
          requiredSkills = Array.isArray(jdData[0].jd_json.requiredSkills) ? jdData[0].jd_json.requiredSkills : null;
        }
      } catch (e) {}

      try {
        const qRes = await fetch(`${SUPABASE_URL}/rest/v1/transcript_segments?session_id=eq.${sessionId}&speaker=eq.interviewer&order=id.desc&limit=1`, {
          method: "GET",
          headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` },
        });
        const qData = await qRes.json();
        if (Array.isArray(qData) && qData.length > 0) {
          questionText = qData[0].text;
        }
      } catch (e) {}
    }

    if (isScorable && speaker === "candidate") {
      // Detect question vs answer
      try {
        isAnswer = await detectQuestionVsAnswer(text);
      } catch {
        isAnswer = true;
      }

      if (isAnswer) {
        // Run sentiment and rubric in parallel
        const [sentimentResult, rubricRun] = await Promise.allSettled([
          scoreSentiment(text),
          scoreRubric(text, questionText, seniorityLevel, jobTitle, requiredSkills),
        ]);

        if (sentimentResult.status === "fulfilled") {
          sentiment = sentimentResult.value;
        } else {
          isStale = true;
        }

        if (rubricRun.status === "fulfilled") {
          rubricResult = rubricRun.value;
        } else {
          isStale = true;
          // Retry rubric once
          try {
            rubricResult = await scoreRubric(text, questionText, seniorityLevel, jobTitle, requiredSkills);
            isStale = false;
          } catch {}
        }
      }
    }

    // Elaboration depth signal (ratio of candidate word count to expected question word count, scaled)
    let elaborationDepthScore = null;
    if (isScorable && isAnswer) {
      const questionWords = questionText ? questionText.split(/\s+/).filter((w) => w.length > 0).length : 15;
      const expectedMin = Math.max(20, questionWords * 1.5);
      const elaborationRatio = actualWordCount / expectedMin;
      elaborationDepthScore = Math.min(100, Math.round(elaborationRatio * 50));
    }

    // Collaborative framing signal (team references alongside first-person ownership)
    let collaborativeFramingScore = null;
    if (isScorable && isAnswer) {
      const hasTeamPhrases = countPhraseMatches(text, COLLABORATIVE_PHRASES) > 0;
      const hasOwnershipPhrases = countPhraseMatches(text, OWNERSHIP_PHRASES) > 0;

      if (hasTeamPhrases && hasOwnershipPhrases) {
        collaborativeFramingScore = 100;
      } else if (hasTeamPhrases) {
        collaborativeFramingScore = 60;
      } else if (hasOwnershipPhrases) {
        collaborativeFramingScore = 50;
      } else {
        collaborativeFramingScore = 50;
      }
    }

    const metrics = {
      speech_rate_wpm: speechRateWpm,
      filler_word_count: fillerCount,
      filler_word_rate: fillerRate,
      sentiment_score: isScorable ? sentiment.score : null,
      sentiment_label: isScorable ? sentiment.label : null,
      lexical_diversity: isScorable ? lexicalDiversity : null,
      logical_coherence: isScorable ? rubricResult.coherence * 10 : null, // scale 1-100
      specificity_index: isScorable ? rubricResult.specificity * 10 : null,
      grammar_score: isScorable ? rubricResult.grammar * 10 : null,
      storytelling_score: isScorable && rubricResult.storytelling !== null ? rubricResult.storytelling * 10 : null,
      on_topic_ratio: isScorable ? rubricResult.on_topic_ratio : null,
      jargon_score: isScorable && rubricResult.jargon_appropriateness !== null ? rubricResult.jargon_appropriateness * 10 : null,
      domain_depth_score: isScorable ? rubricResult.domain_knowledge_depth * 10 : null, // scale 1-100
      is_narrative: isScorable ? rubricResult.is_narrative : false,
      star_situation: isScorable ? rubricResult.star_completeness.situation : false,
      star_task: isScorable ? rubricResult.star_completeness.task : false,
      star_action: isScorable ? rubricResult.star_completeness.action : false,
      star_result: isScorable ? rubricResult.star_completeness.result : false,
      star_percentage: isScorable ? rubricResult.star_completeness.percentage : 0,
      hedging_count: hedgeCount,
      assertive_count: assertiveCount,
      hedging_assertive_ratio: isScorable ? hedgingAssertiveRatio * 100 : null,
      ownership_score: isScorable ? ownershipScore : null,
      follow_through_score: isScorable ? followThroughScore : null,
      star_result_quantified: isScorable ? rubricResult.star_completeness.result : false,
      problem_solving_structure: isScorable ? rubricResult.problem_solving_structure * 10 : null, // scale 1-100
      is_probing: isProbing ?? false,
      duration_ms: durationMs ?? 0,
      word_count: actualWordCount ?? 0,
      elaboration_depth_score: elaborationDepthScore,
      collaborative_framing_score: collaborativeFramingScore,
      is_answer: isAnswer,
      is_scorable: isScorable,
      is_stale: isStale,
    };

    // Persist to database
    await saveMetrics(sessionId, segmentId, speaker, metrics);

    return new Response(
      JSON.stringify({ ...metrics, segmentId, sessionId, speaker }),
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
