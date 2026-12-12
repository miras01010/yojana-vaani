// POST /api/stt  (multipart: audio = WAV, max 30 s; language = en | hi | or) → { transcript }.
// Odia goes to Sarvam (Gnani's speech-to-text has no Odia); everything else to Gnani.
// Returns 501 when no service can listen, so the browser falls back to its own speech recognition.

import { gnaniEnabled, transcribe } from "@/lib/gnani";
import { rateLimit } from "@/lib/rate-limit";
import { sarvamEnabled, transcribeOdia } from "@/lib/sarvam";

const MAX_BYTES = 2_000_000; // 30 s of 16 kHz mono WAV is about 1 MB

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`stt:${ip}`)) return Response.json({ error: "Too many requests." }, { status: 429 });
  const form = await req.formData().catch(() => null);
  const odia = form?.get("language") === "or" && sarvamEnabled();
  if (!odia && !gnaniEnabled()) return Response.json({ error: "Speech service not configured." }, { status: 501 });

  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0 || audio.size > MAX_BYTES || audio.type !== "audio/wav") {
    return Response.json({ error: "Send a WAV recording under 30 seconds." }, { status: 400 });
  }

  try {
    const result = odia ? await transcribeOdia(audio) : await transcribe(audio);
    return Response.json(result);
  } catch (err) {
    console.error("stt failed:", (err instanceof Error ? err.message : String(err)).slice(0, 200));
    return Response.json({ error: "Could not understand the audio. Please try again." }, { status: 502 });
  }
}
