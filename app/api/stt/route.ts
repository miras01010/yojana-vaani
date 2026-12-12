// POST /api/stt  (multipart: audio = WAV, max 30 s) → { transcript } from Gnani.
// Returns 501 when Gnani isn't set up, so the browser falls back to its own speech recognition.

import { gnaniEnabled, transcribe } from "@/lib/gnani";
import { rateLimit } from "@/lib/rate-limit";

const MAX_BYTES = 2_000_000; // 30 s of 16 kHz mono WAV is about 1 MB

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`stt:${ip}`)) return Response.json({ error: "Too many requests." }, { status: 429 });
  if (!gnaniEnabled()) return Response.json({ error: "Speech service not configured." }, { status: 501 });

  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0 || audio.size > MAX_BYTES || audio.type !== "audio/wav") {
    return Response.json({ error: "Send a WAV recording under 30 seconds." }, { status: 400 });
  }

  try {
    const result = await transcribe(audio);
    return Response.json(result);
  } catch (err) {
    console.error("stt failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not understand the audio. Please try again." }, { status: 502 });
  }
}
