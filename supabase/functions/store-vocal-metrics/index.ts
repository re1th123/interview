import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

interface VocalMetricsInput {
  session_id: string;
  segment_id: string;
  answer_number: number;

  // Pitch features
  pitch_mean?: number;
  pitch_variance?: number;
  pitch_std?: number;

  // Voice quality
  jitter?: number;
  shimmer?: number;

  // Energy/volume
  rms_energy_mean?: number;
  rms_energy_std?: number;

  // Speech rate (from ASR)
  speech_rate_wpm?: number;

  // Pause features (from ASR timestamps)
  pause_count?: number;
  pause_duration_mean?: number;

  // Response latency
  response_latency?: number;

  // Derived
  vocal_stress?: string;
  baseline_established?: boolean;
  audio_quality_flag?: string;

  // Phase 10 metrics
  articulation_clarity?: number;
  enthusiasm_score?: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body: VocalMetricsInput = await req.json();
    const {
      session_id,
      segment_id,
      answer_number,
      ...metrics
    } = body;

    if (!session_id || !segment_id) {
      return new Response(
        JSON.stringify({ error: "session_id and segment_id are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Store in database
    const res = await fetch(`${SUPABASE_URL}/rest/v1/vocal_metrics`, {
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
        answer_number: answer_number ?? 0,
        ...metrics,
      }),
    });

    if (!res.ok) {
      // If duplicate, try update instead
      if (res.status === 409) {
        const updateRes = await fetch(
          `${SUPABASE_URL}/rest/v1/vocal_metrics?session_id=eq.${session_id}&segment_id=eq.${segment_id}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              apikey: SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              Prefer: "return=minimal",
            },
            body: JSON.stringify({
              answer_number: answer_number ?? 0,
              ...metrics,
            }),
          }
        );

        if (!updateRes.ok) {
          const err = await updateRes.text();
          throw new Error(`Failed to update vocal metrics: ${err}`);
        }
      } else {
        const err = await res.text();
        throw new Error(`Failed to store vocal metrics: ${err}`);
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
