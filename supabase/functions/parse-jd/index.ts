import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GROQ_MODEL = "llama-3.3-70b-versatile";

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string; code?: string; type?: string };
}

/**
 * Strip markdown code fences from model output.
 */
function stripFences(text: string): string {
  let stripped = text.trim();
  stripped = stripped.replace(/^```(?:json)?\s*\n?/i, "");
  stripped = stripped.replace(/\n?```\s*$/i, "");
  return stripped.trim();
}

/**
 * Parse JSON from model response with defensive handling.
 */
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

async function callGroq(
  messages: Array<{ role: string; content: string }>,
  maxTokens: number = 1000,
  temperature: number = 0.1
): Promise<string> {
  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      max_tokens: maxTokens,
      temperature,
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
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

function normalizeSkill(skill: string): string {
  return skill.toLowerCase().trim().replace(/\s+/g, " ");
}

function deduplicateSkills(skills: string[]): string[] {
  const normalized = new Map<string, string>();
  for (const skill of skills) {
    const norm = normalizeSkill(skill);
    if (!normalized.has(norm)) {
      normalized.set(norm, skill);
    }
  }
  return Array.from(normalized.values());
}

const JD_PARSE_PROMPT = `You are a job description parser. Extract structured information from the JD text. Reply with ONLY a JSON object, no markdown, no explanation.

Extract these fields:
- jobTitle: The position title
- department: The team/department if mentioned
- seniorityLevel: junior, mid, senior, staff, principal, or director+
- requiredSkills: Array of REQUIRED technical/professional skills that can be scored against interview answers. Exclude administrative requirements (background checks, visa requirements, etc.)
- niceToHaveSkills: Array of PREFERRED/BONUS skills (marked as "preferred", "nice to have", "bonus", etc.)
- requiredExperienceYears: Number or range string like "3-5" or "5+" or "0-2"
- keyResponsibilities: Array of 3-7 main responsibilities/achievements expected. Be specific and concise.
- cultureValues: Array of culture-related phrases, values, or behavioral descriptors explicitly stated or clearly implied in the JD (e.g., "fast-paced environment," "ownership mindset," "collaborative culture," "data-driven decision making"). Extract ONLY what's genuinely stated, never infer or invent culture language not present in the document.
- competencyCategories: Structured object mapping 3-5 named competency categories derived from the requiredSkills in this specific JD (e.g., Technical, Communication, Leadership, Domain Knowledge, Process/Methodology). Derive these categories from the actual skills in this specific JD, not a generic fixed taxonomy. Assignment of skills to categories must be non-overlapping (each skill belongs to exactly one category).

IMPORTANT:
- Do NOT include administrative/legal requirements (background checks, visa status, physical location unless remote-specific, certifications unless core to role)
- Do include technical tools, languages, frameworks, methodologies
- Normalize similar terms: keep the more common/descriptive version
- If a skill appears in both required and preferred sections, only include in requiredSkills
- For responsibilities, focus on outcomes/achievements not daily tasks

JD text:
`;

const JD_RETRY_PROMPT = `The previous extraction had issues. Re-parse this JD more carefully. Return ONLY valid JSON with these exact keys: jobTitle, department, seniorityLevel, requiredSkills (array), niceToHaveSkills (array), requiredExperienceYears, keyResponsibilities (array), cultureValues (array), competencyCategories (object). No extra fields. No markdown. No explanation.

JD text:
`;

function validateJDParse(parsed: Record<string, unknown>): {
  valid: boolean;
  errors: string[];
  partial?: Record<string, unknown>;
} {
  const errors: string[] = [];
  const partial: Record<string, unknown> = {};

  // Job title is critical
  if (typeof parsed.jobTitle === "string" && parsed.jobTitle.length > 0) {
    partial.jobTitle = parsed.jobTitle;
  } else {
    errors.push("Missing job title");
  }

  // Required skills array
  if (Array.isArray(parsed.requiredSkills)) {
    const skills = parsed.requiredSkills.filter(
      (s): s is string => typeof s === "string" && s.length > 0
    );
    partial.requiredSkills = deduplicateSkills(skills);
  } else {
    partial.requiredSkills = [];
    errors.push("Missing required skills");
  }

  // Nice-to-have skills array (optional)
  if (Array.isArray(parsed.niceToHaveSkills)) {
    const skills = parsed.niceToHaveSkills.filter(
      (s): s is string => typeof s === "string" && s.length > 0
    );
    partial.niceToHaveSkills = deduplicateSkills(skills);
  } else {
    partial.niceToHaveSkills = [];
  }

  // Key responsibilities array
  if (Array.isArray(parsed.keyResponsibilities)) {
    partial.keyResponsibilities = parsed.keyResponsibilities.filter(
      (s): s is string => typeof s === "string" && s.length > 0
    );
  } else {
    partial.keyResponsibilities = [];
    if (partial.requiredSkills.length === 0) {
      errors.push("Missing responsibilities");
    }
  }

  // Experience years (optional but useful)
  if (parsed.requiredExperienceYears !== undefined) {
    partial.requiredExperienceYears = parsed.requiredExperienceYears;
  }

  // Seniority level
  if (typeof parsed.seniorityLevel === "string") {
    partial.seniorityLevel = parsed.seniorityLevel.toLowerCase();
  } else {
    partial.seniorityLevel = "mid"; // Default
  }

  // Department (optional)
  if (typeof parsed.department === "string") {
    partial.department = parsed.department;
  }

  // Culture/values language array
  if (Array.isArray(parsed.cultureValues)) {
    const vals = parsed.cultureValues.filter(
      (v): v is string => typeof v === "string" && v.length > 0
    );
    partial.cultureValues = Array.from(new Set(vals));
  } else {
    partial.cultureValues = [];
  }

  // Competency categories mapping
  const categories: Record<string, string[]> = {};
  if (parsed.competencyCategories && typeof parsed.competencyCategories === "object" && !Array.isArray(parsed.competencyCategories)) {
    const rawCategories = parsed.competencyCategories as Record<string, unknown>;
    const seenSkills = new Set<string>();

    for (const [catName, skillList] of Object.entries(rawCategories)) {
      if (Array.isArray(skillList)) {
        const validSkills = skillList.filter(
          (s): s is string => typeof s === "string" && s.length > 0 && (partial.requiredSkills as string[]).includes(s)
        );
        // Enforce non-overlapping
        const nonOverlapping: string[] = [];
        for (const skill of validSkills) {
          if (!seenSkills.has(skill)) {
            seenSkills.add(skill);
            nonOverlapping.push(skill);
          }
        }
        if (nonOverlapping.length > 0) {
          categories[catName] = nonOverlapping;
        }
      }
    }
  }
  partial.competencyCategories = categories;

  const valid = errors.length === 0 || ((partial.requiredSkills as string[]).length > 0 || (partial.keyResponsibilities as string[]).length > 0);
  return { valid, errors, partial };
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
    const { text, chunkIndex, totalChunks } = body;

    if (!text || typeof text !== "string") {
      return new Response(
        JSON.stringify({ error: "text is required and must be a string" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check for empty/whitespace-only text
    if (text.trim().length < 50) {
      return new Response(
        JSON.stringify({
          error: "JD text too short or empty",
          sparseWarning: true,
          needsManualEntry: true,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Truncate if too long (chunk before sending)
    const maxChars = 4000;
    const truncatedText = text.length > maxChars ? text.slice(0, maxChars) : text;

    // First attempt at parsing
    let result: string;
    try {
      result = await callGroq([
        { role: "user", content: JD_PARSE_PROMPT + truncatedText },
      ], 800, 0.1);
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : "Unknown error";
      return new Response(
        JSON.stringify({ error: `JD parsing failed: ${errorMsg}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let parsed = parseModelJson(result);

    // If first parse failed or returned null, retry with stricter prompt
    let retryAttempted = false;
    if (!parsed) {
      retryAttempted = true;
      try {
        const retryResult = await callGroq([
          { role: "user", content: JD_RETRY_PROMPT + truncatedText },
        ], 600, 0.05);
        parsed = parseModelJson(retryResult);
      } catch {
        // Retry failed, proceed with empty partial
      }
    }

    // Validate and build result
    const validation = parsed ? validateJDParse(parsed) : validateJDParse({});

    // Merge chunk results if this is part of a multi-chunk parse
    const response: Record<string, unknown> = {
      success: validation.valid,
      partialData: !validation.valid,
      retryAttempted,
      chunkIndex: chunkIndex ?? null,
      totalChunks: totalChunks ?? null,
      ...validation.partial,
    };

    if (validation.errors.length > 0) {
      response.parseWarnings = validation.errors;
    }

    if (!validation.valid && validation.partial) {
      response.needsManualEntry = true;
    }

    return new Response(
      JSON.stringify(response),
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
