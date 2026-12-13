"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PruneReceipt } from "@/lib/llm";
import type { Language, Profile, ProfileField } from "@/lib/types";
import {
  browserRecognitionAvailable,
  speak,
  startBrowserRecognition,
  startRecording,
  pauseSpeaking,
  resumeSpeaking,
  stopSpeaking,
} from "@/lib/voice-client";
import { ApplyPlan } from "./components/ApplyPlan";
import { PrunePanel } from "./components/PrunePanel";
import { SAVE_T, SaveResult } from "./components/SaveResult";
import { decodeSave } from "@/lib/save-link";
import { SchemeCard, type SchemeView } from "./components/SchemeCard";
import { EXAMPLES, LANG_LABEL, T, TRICK_EXAMPLE } from "./ui-text";

type Msg = { role: "user" | "bot"; text: string; id: number };
type Voice = { id: number; state: "loading" | "playing" | "paused" };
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
  const [lang, setLang] = useState<Language>("en");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [showAllMaybe, setShowAllMaybe] = useState(false);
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
  const [showDetails, setShowDetails] = useState(false);
  const [config, setConfig] = useState<{ gnani: boolean; sarvam?: boolean; mock: boolean } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const [voice, setVoice] = useState<Voice | null>(null);
  const t = T[lang];

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setConfig({ gnani: false, mock: true }));
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Opened from a "Save my result" QR or link: rebuild the same results from the facts in the link.
  useEffect(() => {
    function openSaved() {
      const saved = decodeSave(window.location.hash);
      if (!saved) return;
      // Take the facts out of the address bar so they don't linger in history or get re-shared by accident.
      history.replaceState(null, "", window.location.pathname + window.location.search);
      setLang(saved.lang);
      setBusy(true);
      fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: saved.profile, language: saved.lang, withCards: true }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          setProfile(data.profile);
          setResults(data.results);
          setLastQuestion(data.followUp);
          setQuestionsAsked(0);
          setReceipts((r) => [...r, ...data.receipts]);
          setMessages([
            { role: "bot", text: SAVE_T[saved.lang].opened, id: nextId.current++ },
            { role: "bot", text: data.reply, id: nextId.current++ },
          ]);
          requestAnimationFrame(() => document.getElementById("talk")?.scrollIntoView({ behavior: "smooth", block: "start" }));
        })
        .catch(() => setNotice("Could not open the saved result. Please try again."))
        .finally(() => setBusy(false));
    }
    openSaved();
    // Also when the link is pasted into a tab that already has the app open (only the # part changes).
    window.addEventListener("hashchange", openSaved);
    return () => window.removeEventListener("hashchange", openSaved);
  }, []);

  useEffect(() => {
    if (messages.length === 0 && !busy) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);

  // Speak one chat message. The message's play/pause button follows `voice`.
  async function say(text: string, language: Language, id: number) {
    setVoice({ id, state: "loading" });
    const done = () => setVoice((v) => (v?.id === id ? null : v));
    const how = await speak(text, language, done);
    if (how === "server" || how === "browser") setVoice((v) => (v?.id === id ? { id, state: "playing" } : v));
    else done();
    if (how !== "stopped") setNotice(how === "none" ? T[language].noVoice : null);
  }

  function stopVoice() {
    stopSpeaking();
    setVoice(null);
  }

  function togglePlay(m: Msg) {
    if (voice?.id !== m.id) return say(m.text, lang, m.id);
    if (voice.state === "playing") {
      pauseSpeaking();
      setVoice({ id: m.id, state: "paused" });
    } else if (voice.state === "paused") {
      resumeSpeaking();
      setVoice({ id: m.id, state: "playing" });
    } else stopVoice();
  }

  function botMsg(text: string): Msg {
    return { role: "bot", text, id: nextId.current++ };
  }

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    stopVoice();
    setInput("");
    setNotice(null);
    setMessages((m) => [...m, { role: "user", text: clean, id: nextId.current++ }]);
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
      const reply = botMsg(data.reply);
      setMessages((m) => [...m, reply]);
      say(reply.text, lang, reply.id);
    } catch (e) {
      setMessages((m) => [...m, botMsg(e instanceof Error ? e.message : "Something went wrong.")]);
    } finally {
      setBusy(false);
    }
  }

  async function switchLanguage(next: Language) {
    if (next === lang) return;
    setLang(next);
    stopVoice();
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
      const reply = botMsg(data.reply);
      setMessages((m) => [...m, reply]);
      say(reply.text, next, reply.id);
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
        form.append("language", lang);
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

    stopVoice();
    setNotice(null);
    try {
      if (config?.gnani || (lang === "or" && config?.sarvam)) {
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
    stopVoice();
    listening?.cancel();
    setListening(null);
    setMessages([]);
    setProfile({});
    setResults([]);
    setShowAllMaybe(false);
    setLastQuestion(null);
    setQuestionsAsked(0);
    setNotice(null);
  }

  const eligible = results.filter((r) => r.status === "eligible");
  const maybe = results.filter((r) => r.status === "maybe");
  const known = Object.entries(profile)
    .map(([k, v]) => PROFILE_LABELS[k as ProfileField]?.(v as never))
    .filter(Boolean) as string[];

  const yearlyCash = eligible.reduce((n, s) => n + (s.yearlyCash ?? 0), 0);
  const freeTreatment = eligible.some((s) => s.category === "health");
  const started = messages.length > 0;

  function startFromHero() {
    document.getElementById("talk")?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (!listening) toggleMic();
  }

  return (
    <>
      <header className="relative z-20 bg-indigo text-cream">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-8 sm:py-4">
          <div className="hov-spin flex items-center gap-3">
            <Seal size={46} />
            <div>
              <div className="font-num text-[22px] font-semibold leading-tight tracking-tight">Yojana Vaani</div>
              <div className="font-deva-display text-[15px] text-[#d8c8a6]">योजना वाणी · ଯୋଜନା ବାଣୀ</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
          <Link
            href="/how-well-it-works"
            className="arrow-go hov hidden min-h-[38px] items-center gap-1.5 rounded-full bg-cream px-4 text-[14px] font-semibold text-indigo shadow-sm hover:bg-white sm:inline-flex"
          >
            {t.measured} <span aria-hidden>→</span>
          </Link>
          <div
            role="group"
            aria-label="Language"
            className="flex gap-1 rounded-full border border-cream/20 bg-cream/10 p-1"
          >
            {(Object.keys(LANG_LABEL) as Language[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => switchLanguage(l)}
                aria-pressed={lang === l}
                className={`hov-pop min-h-[38px] rounded-full px-4 text-[15px] ${
                  lang === l ? "bg-turmeric font-semibold text-indigo" : "text-cream hover:bg-cream/10"
                }`}
              >
                {LANG_LABEL[l]}
              </button>
            ))}
          </div>
          </div>
        </div>
        <div className="ikat" aria-hidden />
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section aria-label={t.eyebrow} className="relative overflow-hidden bg-[#f3dfa8] lg:min-h-[600px]">
          <Image
            src="/art/hero.jpg"
            alt="An Odia farming family standing by their house and paddy fields"
            fill
            priority
            sizes="100vw"
            className="drift object-cover object-[70%_72%]"
          />
          <div
            aria-hidden
            className="hero-scrim absolute inset-0"
          />
          <div className="relative mx-auto max-w-[1200px] px-4 pt-10 pb-28 sm:px-8 lg:pt-16">
            <div className="rise max-w-[600px]">
              <h1 className="font-display text-[38px] leading-[1.15] tracking-tight text-indigo sm:text-[50px] lg:text-[54px]">
                {t.heroA}
                <span className="text-sindoor">{t.heroEm}</span>
                {t.heroB}
              </h1>
              <p className="mt-4 max-w-[480px] text-[18px] leading-relaxed text-[#4a3f33] sm:text-[20px]">{t.heroSub}</p>
              <div className="mt-8 flex items-center gap-5">
                <div className="relative h-[84px] w-[84px] shrink-0">
                  <span aria-hidden className="ring absolute inset-0 rounded-full bg-sindoor" />
                  <span aria-hidden className="ring absolute inset-0 rounded-full bg-sindoor" style={{ animationDelay: "1.1s" }} />
                  <button
                    type="button"
                    onClick={startFromHero}
                    aria-label={t.start}
                    className="hov-pop relative flex h-[84px] w-[84px] items-center justify-center rounded-full border-[3px] border-cream bg-sindoor text-cream shadow-[0_12px_28px_rgba(154,46,28,0.35)] hover:bg-[#b23a26]"
                  >
                    <MicIcon size={34} />
                  </button>
                </div>
                <div>
                  <div className="text-[20px] font-semibold text-indigo">{t.start}</div>
                  <div className="text-[15px] text-muted">
                    हिंदी, <span lang="or">ଓଡ଼ିଆ</span>, English ·{" "}
                    <a href="#msg" className="uline text-indigo">
                      {t.orType}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div aria-hidden className="floaty absolute top-6 left-[calc(50%+150px)] hidden lg:flex">
            <Badge tone="good" title="PM-KISAN" value={`₹6,000 ${t.yr}`} />
          </div>
          <div aria-hidden className="floaty absolute top-[130px] right-6 hidden lg:flex" style={{ animationDelay: "1.6s" }}>
            <Badge tone="sindoor" title="Gopabandhu Jan Arogya" value={t.badgeCure} />
          </div>
        </section>

        {/* Steps */}
        <div className="relative z-10 mx-auto -mt-14 max-w-[1200px] px-4 sm:px-8">
          <ol className="grid rounded-[20px] bg-card p-2 shadow-[0_20px_48px_rgba(40,26,10,0.12)] sm:grid-cols-3">
            {[1, 2, 3].map((n, i) => (
              <li
                key={n}
                className={`step rise flex cursor-default items-start gap-4 rounded-2xl px-5 py-4 transition-colors hover:bg-sand/50 sm:py-5 ${i < 2 ? "border-b border-ink/10 sm:border-r sm:border-b-0" : ""}`}
                style={{ animationDelay: `${150 + i * 150}ms` }}
              >
                <span className="step-num font-deva-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo text-[26px] leading-none text-turmeric">
                  {[...t.stepNums][i]}
                </span>
                <div>
                  <div className="font-display text-[21px] leading-snug text-indigo">{t[`step${n}`]}</div>
                  <div className="text-[15px] leading-snug text-muted">{t[`step${n}d`]}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Conversation and results */}
        <div id="talk" className="mx-auto max-w-[1200px] scroll-mt-4 px-4 pt-14 pb-16 sm:px-8 sm:pt-16">
          <div className="mb-7 flex items-center gap-4">
            <svg aria-hidden width="28" height="28" viewBox="0 0 28 28" className="sway shrink-0">
              <path d="M14 26C14 16 9 10 3 8c3 6 5 12 11 18Zm0 0c0-10 5-16 11-18-3 6-5 12-11 18Zm0 0V4" fill="none" stroke="#1f5a3e" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <h2 className="font-display text-[30px] text-indigo sm:text-[34px]">{t.conversation}</h2>
            <span aria-hidden className="dash-rule h-0.5 flex-1" />
            {started && (
              <button type="button" onClick={reset} className="uline text-[15px] text-muted hover:text-sindoor">
                {t.startOver}
              </button>
            )}
          </div>

          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <section aria-label={t.conversation} className="flex flex-col gap-4">
              <div className="flex max-h-[520px] flex-col gap-4 overflow-y-auto" aria-live="polite">
                {!started && (
                  <div className="rounded-[18px] border border-ink/10 bg-card p-4">
                    <p className="font-semibold text-indigo">{t.examples}:</p>
                    <ul className="mt-2 space-y-2">
                      {EXAMPLES[lang].map((ex) => (
                        <li key={ex}>
                          <button
                            type="button"
                            onClick={() => send(ex)}
                            className="hov-nudge w-full rounded-xl border border-sand-line bg-sand/60 px-3.5 py-2.5 text-left text-[16px] leading-snug hover:border-turmeric hover:bg-sand"
                          >
                            “{ex}”
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-4 font-semibold text-sindoor">{t.trick}:</p>
                    <button
                      type="button"
                      onClick={() => send(TRICK_EXAMPLE[lang])}
                      className="hov-nudge mt-2 w-full rounded-xl border border-dashed border-sindoor/60 bg-card px-3.5 py-2.5 text-left text-[16px] leading-snug hover:bg-sand"
                    >
                      “{TRICK_EXAMPLE[lang]}”
                    </button>
                    <p className="mt-1.5 text-[13px] text-muted">{t.trickNote}</p>
                  </div>
                )}
                {messages.map((m, i) =>
                  m.role === "user" ? (
                    <div key={i} className="rise hov max-w-[90%] self-end rounded-[18px_18px_4px_18px] bg-indigo px-4 py-3 text-cream">
                      {m.text}
                    </div>
                  ) : (
                    <div key={i} className="rise flex items-end gap-3">
                      <Seal size={34} />
                      <div className="hov rounded-[18px_18px_18px_4px] border border-ink/10 bg-card px-4 py-3 shadow-[0_2px_6px_rgba(40,26,10,0.05)]">
                        {m.text}
                        <PlayButton
                          state={voice?.id === m.id ? voice.state : "idle"}
                          onClick={() => togglePlay(m)}
                          labels={{ play: t.playAnswer, pause: t.pauseAnswer }}
                        />
                      </div>
                    </div>
                  ),
                )}
                {busy && (
                  <div className="flex items-center gap-3 text-[15px] text-muted">
                    <Seal size={34} />
                    <span>{t.thinking}</span>
                    <span aria-hidden className="flex gap-1">
                      {[0, 1, 2].map((d) => (
                        <span key={d} className="dot h-1.5 w-1.5 rounded-full bg-sindoor" style={{ animationDelay: `${d * 160}ms` }} />
                      ))}
                    </span>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {known.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pl-[46px]">
                  <span className="text-[14px] text-muted">{t.understood}</span>
                  {known.map((k) => (
                    <span key={k} className="hov-pop rounded-full border border-sand-line bg-sand px-3 text-[14px] leading-[24px] capitalize">
                      {k}
                    </span>
                  ))}
                </div>
              )}

              {notice && <p className="rounded-xl bg-turmeric-soft p-3 text-[15px] text-ink">{notice}</p>}

              <div className="relative mt-1 flex flex-col items-center gap-3.5 overflow-hidden rounded-[22px] bg-indigo p-6 pt-8 text-cream">
                <div className="ikat absolute inset-x-0 top-0 h-2.5" aria-hidden />
                <div className="relative h-24 w-24">
                  {listening && <span aria-hidden className="ring absolute inset-0 rounded-full bg-turmeric" />}
                  <button
                    type="button"
                    onClick={toggleMic}
                    disabled={busy && !listening}
                    aria-pressed={Boolean(listening)}
                    className={`hov-pop relative flex h-24 w-24 items-center justify-center rounded-full disabled:opacity-50 ${
                      listening ? "bg-sindoor text-cream" : "bg-turmeric text-indigo hover:bg-[#ebb551]"
                    }`}
                  >
                    {listening ? (
                      <span aria-hidden className="h-7 w-7 rounded-md bg-cream" />
                    ) : (
                      <MicIcon size={38} />
                    )}
                    <span className="sr-only">{listening ? t.tapToStop : t.tapToSpeak}</span>
                  </button>
                </div>
                <div aria-hidden className="flex h-[30px] items-center gap-1">
                  {Array.from({ length: 13 }, (_, i) => (
                    <span
                      key={i}
                      className={`${listening ? "bar" : ""} w-1 rounded-sm bg-turmeric`}
                      style={{ height: listening ? 30 : 6, animationDelay: `${Math.abs(6 - i) * 90}ms`, opacity: listening ? 1 : 0.5 }}
                    />
                  ))}
                </div>
                <div aria-hidden className="font-display text-[19px]">{listening ? t.listening : t.tapToSpeak}</div>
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
                    className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-cream/25 bg-cream/10 px-4 text-cream placeholder:text-cream/60 outline-none focus:border-turmeric"
                  />
                  <button
                    type="submit"
                    disabled={busy || !input.trim()}
                    className="hov min-h-[46px] rounded-xl bg-cream px-5 font-semibold text-indigo disabled:opacity-40"
                  >
                    {t.send}
                  </button>
                </form>
              </div>
            </section>

            <section aria-label={t.eligible} className="flex flex-col gap-5">
              {results.length === 0 && (
                <div className="lift flex items-center gap-5 rounded-[22px] border-2 border-dashed border-sand-line bg-card/70 p-6">
                  <div className="art-frame flex h-[120px] w-[100px] shrink-0 items-end justify-center overflow-hidden rounded-t-[50px] rounded-b-[14px] border-2 border-turmeric bg-[#f3e4c2]">
                    <Image src="/art/kisan.png" alt="" width={100} height={100} className="h-auto w-full mix-blend-multiply" />
                  </div>
                  <div>
                    <div className="font-display text-[24px] leading-snug text-indigo">{t.emptyTitle}</div>
                    <p className="mt-1 text-[16px] text-muted">{t.emptyText}</p>
                  </div>
                </div>
              )}

              {eligible.length > 0 && (
                <div className="rise lift rounded-[22px] bg-card p-2 shadow-[0_16px_40px_rgba(40,26,10,0.10)]">
                  <div className="rounded-2xl border-2 border-indigo p-[5px]">
                    <div className="dotted-paper relative flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-xl border border-indigo/35 px-6 py-6 sm:px-8 sm:py-7">
                      <Corner className="absolute top-1.5 left-1.5" />
                      <Corner className="absolute right-1.5 bottom-1.5 rotate-180" />
                      <div>
                        <div className="text-[15px] tracking-wide text-muted">{t.eligible}</div>
                        <div className="font-display mt-1 text-[28px] leading-tight text-indigo sm:text-[34px]">
                          {eligible.length === 1 ? t.qualify1 : t.qualify.replace("{n}", String(eligible.length))}
                        </div>
                      </div>
                      {yearlyCash > 0 ? (
                        <div className="sm:text-right">
                          <div className="num font-num sheen text-[52px] leading-none font-bold tracking-tight sm:text-[64px]">
                            ₹{yearlyCash.toLocaleString("en-IN")}
                          </div>
                          <div className="mt-1.5 text-[15px] text-muted">
                            {t.perYear}
                            {freeTreatment && (
                              <>
                                <br />
                                {t.plusTreatment}
                              </>
                            )}
                          </div>
                        </div>
                      ) : (
                        freeTreatment && <div className="font-num text-[22px] font-semibold text-sindoor">{t.plusTreatment.replace(/^\+ /, "")}</div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {eligible.map((s, i) => (
                <SchemeCard key={s.id} s={s} t={t} lang={lang} index={i} />
              ))}

              <ApplyPlan schemes={eligible} lang={lang} />

              {results.length > 0 && <SaveResult profile={profile} lang={lang} />}

              {maybe.length > 0 && (
                <>
                  <h3 className="font-display mt-2 text-[22px] text-accent">
                    {t.maybe} ({maybe.length})
                  </h3>
                  {(showAllMaybe ? maybe : maybe.slice(0, 3)).map((s, i) => (
                    <SchemeCard key={s.id} s={s} t={t} lang={lang} index={eligible.length + i} />
                  ))}
                  {maybe.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllMaybe((v) => !v)}
                      aria-expanded={showAllMaybe}
                      className="hov min-h-[44px] self-start rounded-full border-2 border-indigo px-5 text-[15px] font-semibold text-indigo"
                    >
                      {showAllMaybe ? t.showFewer : t.showAll.replace("{n}", String(maybe.length))}
                    </button>
                  )}
                </>
              )}

              {results.length > 0 && eligible.length === 0 && maybe.length === 0 && (
                <div className="rise lift flex items-start gap-5 rounded-[22px] border-2 border-dashed border-turmeric bg-card p-6">
                  <div className="art-frame flex h-[120px] w-[100px] shrink-0 items-end justify-center overflow-hidden rounded-t-[50px] rounded-b-[14px] border-2 border-turmeric bg-[#f3e4c2]">
                    <Image src="/art/kisan.png" alt="" width={100} height={100} className="h-auto w-full mix-blend-multiply" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-[22px] leading-snug text-indigo">{t.noMatchTitle.replace("{n}", String(results.length))}</div>
                    <p className="mt-2 text-[16px] text-muted">{t.noMatchText}</p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <a href="https://www.myscheme.gov.in/search" target="_blank" rel="noopener noreferrer" className="arrow-go hov inline-flex min-h-[44px] items-center gap-2 rounded-full bg-indigo px-5 text-[15px] font-semibold text-cream">
                        {t.noMatchPortal} <span aria-hidden>→</span>
                      </a>
                      <a href="https://locator.csccloud.in/" target="_blank" rel="noopener noreferrer" className="arrow-go hov inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-indigo px-5 text-[15px] font-semibold text-indigo">
                        {t.noMatchCsc} <span aria-hidden>→</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {results.length > 0 && <p className="text-[14px] text-muted">{t.note}</p>}
            </section>
          </div>

          {showDetails && (
            <div className="mt-10">
              <PrunePanel receipts={receipts} maskedLocally={masked} />
            </div>
          )}
        </div>
      </main>

      <footer className="bg-indigo text-[#d8c8a6]">
        <div className="ikat ikat-reverse" aria-hidden />
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-7 text-[15px] sm:px-8">
          <div>
            <span className="font-num font-semibold text-cream">Yojana Vaani</span> · {t.footer}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/how-well-it-works" className="uline text-turmeric">
              {t.measured}
            </Link>
            <button type="button" onClick={() => setShowDetails((v) => !v)} aria-expanded={showDetails} className="uline text-turmeric">
              {t.howItWorks}
            </button>
          </div>
        </div>
        {config?.mock && (
          <p className="pb-6 text-center text-[13px] text-cream/70">
            Running in demo mode: add PRUNE_API_KEY to .env.local to use the real AI.
          </p>
        )}
      </footer>
    </>
  );
}

function Seal({ size }: { size: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 44 44" className="shrink-0">
      <circle cx="22" cy="22" r="21" fill="#e0a63a" />
      <circle cx="22" cy="22" r="16.5" fill="none" stroke="#1c2450" strokeWidth="1.4" />
      <g fill="#1c2450">
        <path d="M22 7c2 4 2 7 0 10-2-3-2-6 0-10Z" />
        <path d="M22 37c2-4 2-7 0-10-2 3-2 6 0 10Z" />
        <path d="M7 22c4-2 7-2 10 0-3 2-6 2-10 0Z" />
        <path d="M37 22c-4-2-7-2-10 0 3 2 6 2 10 0Z" />
      </g>
      <circle cx="22" cy="22" r="3.6" fill="#9a2e1c" />
    </svg>
  );
}

function MicIcon({ size }: { size: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

function Corner({ className }: { className: string }) {
  return (
    <svg aria-hidden width="34" height="34" viewBox="0 0 34 34" className={className}>
      <path d="M2 32V2h30" fill="none" stroke="#e0a63a" strokeWidth="2" />
      <path d="M8 8c5 0 8 3 8 8-5 0-8-3-8-8Z" fill="#9a2e1c" />
    </svg>
  );
}

function Badge({ tone, title, value }: { tone: "good" | "sindoor"; title: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card py-3 pr-4 pl-3 shadow-[0_16px_36px_rgba(40,26,10,0.18)]">
      <span className={`flex h-10 w-10 items-center justify-center rounded-full ${tone === "good" ? "bg-good-soft" : "bg-sindoor-soft"}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={tone === "good" ? "#1f5a3e" : "#9a2e1c"} strokeWidth="2.4">
          <path d={tone === "good" ? "m5 12 5 5 9-10" : "M12 5v14M5 12h14"} />
        </svg>
      </span>
      <div>
        <div className="text-[13px] leading-tight text-muted">{title}</div>
        <div className="num font-num text-[20px] leading-tight font-semibold text-sindoor">{value}</div>
      </div>
    </div>
  );
}

/** Play / pause for one chat message. */
function PlayButton({ state, onClick, labels }: { state: "idle" | Voice["state"]; onClick: () => void; labels: { play: string; pause: string } }) {
  const playing = state === "playing" || state === "loading";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={playing ? labels.pause : labels.play}
      title={playing ? labels.pause : labels.play}
      aria-pressed={playing}
      className={`ml-2 inline-flex h-7 w-7 items-center justify-center rounded-full align-middle transition-colors ${
        state === "idle" ? "text-indigo/70 hover:bg-indigo-soft hover:text-sindoor" : "bg-indigo text-cream"
      } ${state === "loading" ? "animate-pulse" : ""}`}
    >
      {playing ? (
        <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="5" width="4" height="14" rx="1" />
          <rect x="14" y="5" width="4" height="14" rx="1" />
        </svg>
      ) : (
        <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
        </svg>
      )}
    </button>
  );
}
