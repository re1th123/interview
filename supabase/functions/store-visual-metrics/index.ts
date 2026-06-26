import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

interface VisualMetricsInput {
  session_id: string;
  segment_id: string;
  eye_contact_percentage?: number;
  blink_rate?: number;
  blink_rate_context?: string;
  smile_frequency?: number;
  engagement_score?: number;
  confidence_ratio?: number;
  usable?: boolean;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body: VisualMetricsInput = await req.json();
    const {
      session_id,
      segment_id,
      ...metrics
    } = body;

    if (!session_id || !segment_id) {
      return new Response(
        JSON.stringify({ error: "session_id and segment_id are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Store in database
    const res = await fetch(`${SUPABASE_URL}/rest/v1/visual_metrics`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        session_id,
        segment_id,
        ...metrics,
      }),
    });

    if (!res.ok) {
      // If duplicate, try update instead
      if (res.status === 409) {
        const updateRes = await fetch(
          `${SUPABASE_URL}/rest/v1/visual_metrics?session_id=eq.${session_id}&segment_id=eq.${segment_id}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              apikey: SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              Prefer: "return=minimal",
            },
            body: JSON.stringify(metrics),
          }
        );

        if (!updateRes.ok) {
          const err = await updateRes.text();
          throw new Error(`Failed to update visual metrics: ${err}`);
        }
      } else {
        const err = await res.text();
        throw new Error(`Failed to store visual metrics: ${err}`);
      }
    }

    return new Response(
      JSON.stringify({ ok: true, session_id, segment_id }),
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
