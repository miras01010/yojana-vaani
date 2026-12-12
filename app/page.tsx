"use client";

import { useEffect, useRef, useState } from "react";
import type { PruneReceipt } from "@/lib/llm";
import type { Language, Profile, ProfileField } from "@/lib/types";
import {
  browserRecognitionAvailable,
  speak,
  startBrowserRecognition,
  startRecording,
  stopSpeaking,
} from "@/lib/voice-client";
import { PrunePanel } from "./components/PrunePanel";
import { SchemeCard, type SchemeView } from "./components/SchemeCard";
import { EXAMPLES, LANG_LABEL, T } from "./ui-text";

type Msg = { role: "user" | "bot"; text: string };
type Listening = { stop: () => Promise<string | Blob>; cancel: () => void; kind: "gnani" | "browser" };

const PROFILE_LABELS: Partial<Record<ProfileField, (v: never) => string>> = {
  age: (v: number) => `Age ${v}`,
  gender: (v: string) => v,
  odisha_resident: (v: boolean) => (v ? "Lives in Odisha" : "Outside Odisha"),
  area: (v: string) => (v === "rural" ? "Village" : "Town/city"),
  occupation: (v: string) => v.replace("_", " "),
  land_acres: (v: number) => `${v} acres`,
  annual_family_income: (v: number) => `₹${v.toLocaleString("en-IN")}/yr`,
  has_ration_card: (v: boolean) => (v ? "Ration card" : "No ration card"),
  income_tax_payer: (v: boolean) => (v ? "Pays income tax" : "No income tax"),
  govt_employee: (v: boolean) => (v ? "Govt employee" : "Not govt employee"),
  has_bank_account: (v: boolean) => (v ? "Bank account" : "No bank account"),
  has_lpg_connection: (v: boolean) => (v ? "Has LPG" : "No LPG"),
  house_type: (v: string) => `${v} house`,
  is_pregnant: (v: boolean) => (v ? "Pregnant / new mother" : ""),
  is_widow: (v: boolean) => (v ? "Widow" : ""),
  disability_percent: (v: number) => `${v}% disability`,
  caste_category: (v: string) => v.toUpperCase(),
};

export default function Home() {
  const [lang, setLang] = useState<Language>("hi");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [profile, setProfile] = useState<Profile>({});
  const [results, setResults] = useState<SchemeView[]>([]);
  const [lastQuestion, setLastQuestion] = useState<ProfileField | null>(null);
  const [questionsAsked, setQuestionsAsked] = useState(0);
  const [receipts, setReceipts] = useState<PruneReceipt[]>([]);
  const [masked, setMasked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState<Listening | null>(null);
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [config, setConfig] = useState<{ gnani: boolean; mock: boolean } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const t = T[lang];

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setConfig({ gnani: false, mock: true }));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);

  async function say(text: string, language: Language) {
    const how = await speak(text, language);
    setNotice(how === "none" ? T[language].noVoice : null);
  }

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    stopSpeaking();
    setInput("");
    setNotice(null);
    setMessages((m) => [...m, { role: "user", text: clean }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean, language: lang, profile, lastQuestion: lastQuestion ?? undefined, questionsAsked, alreadyTold: results.filter((r) => r.status === "eligible").map((r) => r.id) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setProfile(data.profile);
      setResults(data.results);
      setLastQuestion(data.followUp);
      if (data.followUp) setQuestionsAsked((n) => n + 1);
      setReceipts((r) => [...r, ...data.receipts]);
      setMasked((m) => [...new Set([...m, ...data.privacy.maskedLocally])]);
      setMessages((m) => [...m, { role: "bot", text: data.reply }]);
      say(data.reply, lang);
    } catch (e) {
      setMessages((m) => [...m, { role: "bot", text: e instanceof Error ? e.message : "Something went wrong." }]);
    } finally {
      setBusy(false);
    }
  }

  async function switchLanguage(next: Language) {
    if (next === lang) return;
    setLang(next);
    stopSpeaking();
    if (messages.length === 0 || busy) return;
    // Same answer, new language: one short AI call, no re-extraction.
    setBusy(true);
    try {
      const res = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, language: next, askAgain: lastQuestion !== null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setReceipts((r) => [...r, ...data.receipts]);
      setMessages((m) => [...m, { role: "bot", text: data.reply }]);
      say(data.reply, next);
    } catch {
      // Keep the old answer if this fails.
    } finally {
      setBusy(false);
    }
  }

  async function toggleMic() {
    if (listening) {
      setListening(null);
      try {
        const out = await listening.stop();
        if (typeof out === "string") {
          if (out) send(out);
          return;
        }
        setBusy(true);
        const form = new FormData();
        form.append("audio", out, "clip.wav");
        const res = await fetch("/api/stt", { method: "POST", body: form });
        const data = await res.json();
        setBusy(false);
        if (!res.ok) throw new Error(data.error);
        if (data.transcript) send(data.transcript);
        else setNotice("I didn't catch that. Please try again.");
      } catch (e) {
        setBusy(false);
        setNotice(e instanceof Error ? e.message : "Microphone problem.");
      }
      return;
    }

    stopSpeaking();
    setNotice(null);
    try {
      if (config?.gnani) {
        const rec = await startRecording();
        setListening({ ...rec, kind: "gnani" });
      } else if (browserRecognitionAvailable()) {
        const rec = startBrowserRecognition(lang);
        setListening({ ...rec, kind: "browser" });
      } else {
        setNotice("Voice input is not supported in this browser. Please type instead.");
      }
    } catch {
      setNotice("Please allow microphone access to speak.");
    }
  }

  function reset() {
    stopSpeaking();
    listening?.cancel();
    setListening(null);
    setMessages([]);
    setProfile({});
    setResults([]);
    setLastQuestion(null);
    setQuestionsAsked(0);
    setNotice(null);
  }

  const eligible = results.filter((r) => r.status === "eligible");
  const maybe = results.filter((r) => r.status === "maybe");
  const known = Object.entries(profile)
    .map(([k, v]) => PROFILE_LABELS[k as ProfileField]?.(v as never))
    .filter(Boolean) as string[];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-dark sm:text-3xl">Yojana Saathi</h1>
          <p className="mt-1 max-w-xl text-muted">{t.tagline}</p>
        </div>
        <div role="group" aria-label="Language" className="flex rounded-full border border-line bg-white p-1">
          {(Object.keys(LANG_LABEL) as Language[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => switchLanguage(l)}
              aria-pressed={lang === l}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                lang === l ? "bg-brand text-white" : "text-ink hover:bg-paper"
              }`}
            >
              {LANG_LABEL[l]}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* Conversation */}
        <section className="flex flex-col rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="flex min-h-64 flex-1 flex-col gap-3 overflow-y-auto" aria-live="polite">
            {messages.length === 0 && (
              <div className="text-sm text-muted">
                <p className="font-medium text-ink">{t.examples}:</p>
                <ul className="mt-2 space-y-2">
                  {EXAMPLES[lang].map((ex) => (
                    <li key={ex}>
                      <button
                        type="button"
                        onClick={() => send(ex)}
                        className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-left text-ink hover:border-brand"
                      >
                        “{ex}”
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rise max-w-[85%] rounded-2xl px-4 py-2.5 ${
                  m.role === "user" ? "self-end bg-brand text-white" : "self-start bg-paper"
                }`}
              >
                {m.text}
                {m.role === "bot" && (
                  <button
                    type="button"
                    onClick={() => say(m.text, lang)}
                    className="ml-2 align-middle text-xs text-brand underline"
                    aria-label="Play this answer aloud"
                  >
                    🔊
                  </button>
                )}
              </div>
            ))}
            {busy && <div className="self-start text-sm text-muted">{t.thinking}</div>}
            <div ref={endRef} />
          </div>

          {notice && <p className="mt-3 rounded-md bg-amber-50 p-2 text-sm text-amber-900">{notice}</p>}

          <div className="mt-4 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={toggleMic}
              disabled={busy && !listening}
              aria-pressed={Boolean(listening)}
              className={`flex h-20 w-20 items-center justify-center rounded-full text-3xl text-white shadow-md transition disabled:opacity-50 ${
                listening ? "recording bg-bad" : "bg-brand hover:bg-brand-dark"
              }`}
            >
              <span aria-hidden>{listening ? "■" : "🎤"}</span>
              <span className="sr-only">{listening ? t.tapToStop : t.tapToSpeak}</span>
            </button>
            <span aria-hidden className="text-sm text-muted">{listening ? t.tapToStop : t.tapToSpeak}</span>

            <form
              className="flex w-full gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
            >
              <label htmlFor="msg" className="sr-only">
                {t.typeHere}
              </label>
              <input
                id="msg"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={600}
                placeholder={t.typeHere}
                className="min-w-0 flex-1 rounded-full border border-line bg-paper px-4 py-2 outline-none focus:border-brand"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                {t.send}
              </button>
            </form>
          </div>
        </section>

        {/* Results */}
        <section className="space-y-4">
          {known.length > 0 && (
            <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">{t.whatWeKnow}</h2>
                <button type="button" onClick={reset} className="text-xs text-muted underline">
                  {t.startOver}
                </button>
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {known.map((k) => (
                  <li key={k} className="rounded-full bg-paper px-2.5 py-1 text-xs capitalize">
                    {k}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {eligible.length > 0 && (
            <div className="space-y-2">
              <h2 className="font-semibold text-good">
                {t.eligible} ({eligible.length})
              </h2>
              {eligible.map((s, i) => (
                <SchemeCard key={s.id} s={s} t={t} defaultOpen={i === 0} />
              ))}
            </div>
          )}

          {maybe.length > 0 && (
            <div className="space-y-2">
              <h2 className="font-semibold text-accent">
                {t.maybe} ({maybe.length})
              </h2>
              {maybe.slice(0, 4).map((s) => (
                <SchemeCard key={s.id} s={s} t={t} />
              ))}
            </div>
          )}

          {results.length > 0 && <p className="text-xs text-muted">{t.note}</p>}

          <PrunePanel receipts={receipts} maskedLocally={masked} />
        </section>
      </div>

      {config?.mock && (
        <p className="mt-6 text-center text-xs text-muted">
          Running in demo mode: add PRUNE_API_KEY to .env.local to use the real AI.
        </p>
      )}
    </main>
  );
}
