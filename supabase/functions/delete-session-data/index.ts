import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { sessionId } = body;

    if (!sessionId) {
      return new Response(
        JSON.stringify({ error: "sessionId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const headers = {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    };

    // Delete all data associated with the session across all tables
    const tables = [
      "session_alerts",
      "scoring_audit_log",
      "visual_metrics",
      "vocal_metrics",
      "linguistic_metrics",
      "relevance_scores",
      "answer_embeddings",
      "jd_coverage_scores",
      "jd_requirements_embeddings",
      "transcript_segments",
    ];

    const deletePromises = tables.map((table) =>
      fetch(`${SUPABASE_URL}/rest/v1/${table}?session_id=eq.${sessionId}`, {
        method: "DELETE",
        headers: { ...headers, Prefer: "return=minimal" },
      })
    );

    await Promise.all(deletePromises);

    // Finally delete the session itself
    const sessionDeleteRes = await fetch(
      `${SUPABASE_URL}/rest/v1/interview_sessions?id=eq.${sessionId}`,
      {
        method: "DELETE",
        headers: { ...headers, Prefer: "return=minimal" },
      }
    );

    if (!sessionDeleteRes.ok) {
      const err = await sessionDeleteRes.text();
      return new Response(
        JSON.stringify({ error: `Failed to delete session: ${err}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: `Deleted all data for session ${sessionId}` }),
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
