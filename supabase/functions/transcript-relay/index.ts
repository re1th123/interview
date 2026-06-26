import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const DEEPGRAM_API_KEY = Deno.env.get("DEEPGRAM_API_KEY") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const CONFIDENCE_THRESHOLD = 0.6;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (!DEEPGRAM_API_KEY) {
      return new Response(
        JSON.stringify({ error: "DEEPGRAM_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { sessionId, speaker, text, isFinal, confidence, segmentId, wordCount, durationMs, isProbing } = body;

    if (!sessionId || !text) {
      return new Response(
        JSON.stringify({ error: "sessionId and text are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Store transcript segment
    if (isFinal && segmentId) {
      const lowConfidence = confidence != null && confidence < CONFIDENCE_THRESHOLD;

      await fetch(`${SUPABASE_URL}/rest/v1/transcript_segments`, {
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
          speaker: speaker || "candidate",
          text,
          is_final: true,
          confidence: confidence ?? null,
          word_count: wordCount || text.split(/\s+/).filter((w: string) => w.length > 0).length,
          duration_ms: durationMs || null,
          is_probing: isProbing ?? false,
        }),
      });

      // Trigger metrics computation for candidate's finalized segments
      if (speaker === "candidate") {
        // Fire-and-forget call to compute-metrics (linguistic analysis)
        fetch(`${SUPABASE_URL}/functions/v1/compute-metrics`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({
            sessionId,
            segmentId,
            speaker,
            text,
            durationMs: durationMs || null,
            wordCount: wordCount || null,
            isProbing: isProbing ?? false,
          }),
        }).catch(() => {}); // Don't block on this

        // Fire-and-forget call to embed-answer (JD-Fit embedding)
        fetch(`${SUPABASE_URL}/functions/v1/embed-answer`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({
            sessionId,
            segmentId,
            text,
            speaker,
            wordCount: wordCount || null,
          }),
        }).catch(() => {}); // Don't block on this

        // Trigger JD-Fit scoring after embedding completes (2s delay)
        setTimeout(() => {
          fetch(`${SUPABASE_URL}/functions/v1/score-jd-fit`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            },
            body: JSON.stringify({
              action: "score_answer",
              sessionId,
              segmentId,
            }),
          }).catch(() => {});
        }, 2000);
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        lowConfidence: confidence != null && confidence < CONFIDENCE_THRESHOLD,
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
