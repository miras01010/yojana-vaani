// Sarvam AI text-to-speech, used only for Odia (Gnani doesn't speak Odia).
// Docs: https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/overview

const key = () => process.env.SARVAM_API_KEY;
export const sarvamEnabled = () => Boolean(key());

// The free credit is small (₹100 ≈ 33,000 characters on bulbul:v3), so:
// 1. the same reply is never paid for twice (replay button, re-renders), and
// 2. each server copy stops calling Sarvam after a character budget (8,000 ≈ ₹24), and the app
//    shows text instead. Hosts like Vercel run several copies, so keep this well under the credit.
const cache = new Map<string, ArrayBuffer>();
const CACHE_MAX = 200;
let charsUsed = 0;
const budget = () => Number(process.env.SARVAM_CHAR_BUDGET || 8_000);

export async function synthesizeOdia(text: string): Promise<ArrayBuffer> {
  const hit = cache.get(text);
  if (hit) return hit;
  if (charsUsed + text.length > budget()) throw new Error("Sarvam character budget reached");
  charsUsed += text.length;
  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-subscription-key": key()! },
    body: JSON.stringify({
      text,
      language_code: "od-IN",
      model: process.env.SARVAM_MODEL || "bulbul:v3",
      ...(process.env.SARVAM_SPEAKER ? { speaker: process.env.SARVAM_SPEAKER } : {}),
      output_audio_codec: "wav",
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Sarvam TTS ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { audios?: string[] };
  const b64 = data.audios?.[0];
  if (!b64) throw new Error("Sarvam TTS returned no audio");
  const bytes = Buffer.from(b64, "base64");
  const audio = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(text, audio);
  return audio;
}

// Sarvam speech-to-text, used only for Odia (Gnani's speech-to-text has no Odia).
// Docs: https://docs.sarvam.ai/api-reference/speech-to-text/transcribe
// Each copy of the server stops after SARVAM_STT_BUDGET clips (default 120, a few rupees at most).
let sttCalls = 0;
const sttBudget = () => Number(process.env.SARVAM_STT_BUDGET || 120);

// Scheme and place names the recogniser should expect.
const KEYTERMS = ["KALIA", "CM-KISAN", "PM-KISAN", "Subhadra", "Madhu Babu", "Gopabandhu", "Ayushman", "Ujjwala", "MAMATA", "e-Shram", "Mudra", "Anganwadi"];

export async function transcribeOdia(audio: Blob): Promise<{ transcript: string; language: string }> {
  if (sttCalls >= sttBudget()) throw new Error("Sarvam speech-to-text budget reached");
  sttCalls += 1;
  const form = new FormData();
  form.append("file", audio, "clip.wav");
  form.append("model", process.env.SARVAM_STT_MODEL || "saaras:v4");
  form.append("mode", "transcribe");
  form.append("language_code", "od-IN");
  form.append("keyterms", JSON.stringify(KEYTERMS));
  const res = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: { "api-subscription-key": key()! },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Sarvam STT ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { transcript?: string };
  return { transcript: (data.transcript ?? "").trim(), language: "or" };
}
