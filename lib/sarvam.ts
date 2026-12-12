// Sarvam AI text-to-speech, used only for Odia (Gnani doesn't speak Odia).
// Docs: https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/overview

const key = () => process.env.SARVAM_API_KEY;
export const sarvamEnabled = () => Boolean(key());

export async function synthesizeOdia(text: string): Promise<ArrayBuffer> {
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
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
