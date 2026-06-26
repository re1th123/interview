import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const DAILY_API_KEY = Deno.env.get("DAILY_API_KEY") ?? "";

interface DailyRoomResponse {
  id: string;
  name: string;
  url: string;
  token?: string;
}

async function createDailyRoom(roomName: string): Promise<DailyRoomResponse> {
  const res = await fetch("https://api.daily.co/v1/rooms", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${DAILY_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: roomName,
      properties: {
        max_participants: 2,
        exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour
        enable_chat: false,
        enable_prejoin_ui: false,
        start_video_off: false,
        start_audio_off: false,
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Daily API error: ${res.status} ${err}`);
  }

  return res.json();
}

async function createMeetingToken(roomName: string, userName: string, isOwner: boolean): Promise<string> {
  const res = await fetch("https://api.daily.co/v1/meeting-tokens", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${DAILY_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      properties: {
        room_name: roomName,
        user_name: userName,
        is_owner: isOwner,
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Daily token error: ${res.status} ${err}`);
  }

  const data = await res.json();
  return data.token;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (!DAILY_API_KEY) {
      return new Response(
        JSON.stringify({ error: "DAILY_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { sessionId, candidateName, role = "interviewer" } = body;

    if (!sessionId) {
      return new Response(
        JSON.stringify({ error: "sessionId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const roomName = `interview-${sessionId}`;
    const room = await createDailyRoom(roomName);

    const isOwner = role === "interviewer";
    const userName = role === "interviewer" ? "Interviewer" : candidateName || "Candidate";
    const token = await createMeetingToken(roomName, userName, isOwner);

    return new Response(
      JSON.stringify({
        roomUrl: room.url,
        roomName: room.name,
        token,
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
