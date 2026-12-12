// Gnani (Vachana) speech APIs. Docs: https://docs.gnani.ai
// Text-to-speech covers en, hi and 8 other Indian languages, but not Odia,
// so Odia answers are shown as text (the browser may still read them if it has a voice).

import type { Language } from "./types";

const BASE = "https://api.vachana.ai";
const key = () => process.env.GNANI_API_KEY;
export const gnaniEnabled = () => Boolean(key());

const TTS_LANG: Partial<Record<Language, string>> = { en: "en-IN", hi: "hi-IN" };
export const gnaniCanSpeak = (lang: Language) => gnaniEnabled() && lang in TTS_LANG;

export async function synthesize(text: string, lang: Language): Promise<ArrayBuffer> {
  const res = await fetch(`${BASE}/api/v1/tts/inference`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key-ID": key()! },
    body: JSON.stringify({
      text,
      voice: process.env.GNANI_VOICE || "Shivani",
      model: "timbre-v3.0",
      language: TTS_LANG[lang],
      audio_config: { sample_rate: 24000, encoding: "linear_pcm", container: "wav" },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Gnani TTS ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.arrayBuffer();
}

export async function transcribe(audio: Blob): Promise<{ transcript: string; language?: string }> {
  const form = new FormData();
  form.append("audio_file", audio, "clip.wav");
  form.append("model", "prisma-v3.0");
  form.append("language_code", "indic-auto");
  const res = await fetch(`${BASE}/stt/v3`, {
    method: "POST",
    headers: { "X-API-Key-ID": key()! },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Gnani STT ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { transcript?: string; detected_language_code?: string };
  return { transcript: data.transcript ?? "", language: data.detected_language_code };
}
