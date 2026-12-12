"use client";
// Browser-side voice helpers.
// Recording: microphone → WAV (16 kHz mono), because Gnani accepts WAV but not Chrome's default WebM.
// Speaking: Gnani audio from /api/tts, or the browser's built-in voice if that isn't available.

import type { Language } from "./types";

export const BCP47: Record<Language, string> = { en: "en-IN", hi: "hi-IN", or: "or-IN" };

// ---------- Recording to WAV ----------

export interface Recorder {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

export async function startRecording(maxSeconds = 28): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();
  const timer = setTimeout(() => rec.state === "recording" && rec.stop(), maxSeconds * 1000);

  const done = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType }));
  });
  const release = () => {
    clearTimeout(timer);
    stream.getTracks().forEach((t) => t.stop());
  };

  return {
    stop: async () => {
      if (rec.state === "recording") rec.stop();
      const raw = await done;
      release();
      return toWav16k(raw);
    },
    cancel: () => {
      if (rec.state === "recording") rec.stop();
      release();
    },
  };
}

async function toWav16k(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();
  const rate = 16000;
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start();
  const mono = (await offline.startRendering()).getChannelData(0);
  return new Blob([encodeWav(mono, rate)], { type: "audio/wav" });
}

function encodeWav(samples: Float32Array, rate: number): ArrayBuffer {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return buf;
}

// ---------- Browser speech recognition (fallback when Gnani isn't set up) ----------

type SR = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function browserRecognitionAvailable() {
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startBrowserRecognition(lang: Language) {
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) throw new Error("Speech recognition is not supported in this browser.");
  const r = new Ctor();
  r.lang = BCP47[lang];
  r.interimResults = false;
  r.continuous = true;
  let text = "";
  const done = new Promise<string>((resolve, reject) => {
    r.onresult = (e) => {
      text = Array.from(e.results)
        .map((res) => res[0].transcript)
        .join(" ");
    };
    r.onerror = (e) => (e.error === "no-speech" ? resolve("") : reject(new Error(e.error)));
    r.onend = () => resolve(text.trim());
  });
  r.start();
  return {
    stop: () => {
      r.stop();
      return done;
    },
    cancel: () => r.stop(),
  };
}

// ---------- Speaking ----------

let current: HTMLAudioElement | null = null;
let seq = 0; // bumps on every new clip or stop, so a slow download can't start playing late

export function stopSpeaking() {
  seq += 1;
  current?.pause();
  current = null;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

/** Pause the clip that is playing, keeping its place. */
export function pauseSpeaking() {
  current?.pause();
  if ("speechSynthesis" in window) speechSynthesis.pause();
}

/** Carry on from where it was paused. */
export function resumeSpeaking() {
  current?.play().catch(() => {});
  if ("speechSynthesis" in window) speechSynthesis.resume();
}

/**
 * Find a browser voice for the language. Browsers (Edge especially) load their voice list
 * a moment after the page opens, so wait briefly if it is still empty.
 * Edge's online "Natural" voices include Odia, and sound best, so prefer them.
 */
async function findVoice(lang: Language): Promise<SpeechSynthesisVoice | undefined> {
  let voices = speechSynthesis.getVoices();
  if (voices.length === 0) {
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      speechSynthesis.addEventListener("voiceschanged", done, { once: true });
      setTimeout(done, 1500);
    });
    voices = speechSynthesis.getVoices();
  }
  const code = BCP47[lang].slice(0, 2);
  const matching = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(code));
  return matching.find((v) => /natural|online/i.test(v.name)) ?? matching[0];
}

/** Returns how the text was spoken, or "none" if no voice exists for this language. */
export async function speak(text: string, lang: Language, onEnd?: () => void): Promise<"server" | "browser" | "none" | "stopped"> {
  stopSpeaking();
  const mine = seq;
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language: lang }),
    });
    if (res.ok) {
      const blob = await res.blob();
      if (mine !== seq) return "stopped"; // stopped while downloading
      const url = URL.createObjectURL(blob);
      current = new Audio(url);
      current.onended = () => {
        URL.revokeObjectURL(url);
        onEnd?.();
      };
      await current.play();
      return "server";
    }
  } catch {
    // fall through to the browser voice
  }
  if (!("speechSynthesis" in window)) return "none";
  const voice = await findVoice(lang);
  if (mine !== seq) return "stopped";
  if (!voice && lang === "or") return "none";
  const u = new SpeechSynthesisUtterance(text);
  u.lang = BCP47[lang];
  if (voice) u.voice = voice;
  u.onend = () => onEnd?.();
  speechSynthesis.speak(u);
  return "browser";
}
