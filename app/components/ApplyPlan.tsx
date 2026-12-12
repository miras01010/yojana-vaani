"use client";

import { howToApplyIn } from "@/lib/apply-text";
import { useMemo, useRef, useState } from "react";
import { buildPlan, PLAN_T, planSpeech, planText } from "@/lib/apply-plan";
import type { Language } from "@/lib/types";
import { speak } from "@/lib/voice-client";
import type { SchemeView } from "./SchemeCard";

export function ApplyPlan({ schemes, lang }: { schemes: SchemeView[]; lang: Language }) {
  const t = PLAN_T[lang];
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLDivElement>(null);
  const plan = useMemo(() => buildPlan(schemes, lang), [schemes, lang]);

  if (schemes.length === 0) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        }}
        className="no-print arrow-go hov inline-flex min-h-[52px] items-center justify-center gap-2 self-start rounded-full bg-indigo px-6 text-[17px] font-semibold text-cream"
      >
        {t.open} <span aria-hidden>→</span>
      </button>
    );
  }

  const toggle = (key: string) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div id="apply-plan" ref={ref} className="rise scroll-mt-6 rounded-[22px] border-2 border-turmeric bg-card p-6" lang={lang}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[26px] leading-tight text-indigo">{t.title}</h3>
          <p className="mt-1 text-[16px] text-muted">{t.intro.replace("{n}", String(schemes.length))}</p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button type="button" onClick={() => speak(planSpeech(plan, lang), lang)} className="hov min-h-[44px] rounded-full border-2 border-indigo px-4 text-[15px] font-semibold text-indigo">
            🔊 {t.listen}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(planText(plan, lang))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hov inline-flex min-h-[44px] items-center rounded-full border-2 border-indigo px-4 text-[15px] font-semibold text-indigo"
          >
            {t.whatsapp}
          </a>
          <button type="button" onClick={() => window.print()} className="hov min-h-[44px] rounded-full bg-indigo px-4 text-[15px] font-semibold text-cream">
            {t.print}
          </button>
        </div>
      </div>

      <h4 className="mt-6 text-[14px] font-semibold uppercase tracking-wide text-accent">
        {t.docs} ({done.size}/{plan.docs.length})
      </h4>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {plan.docs.map((d) => (
          <li key={d.key}>
            <label className="flex cursor-pointer items-start gap-3 rounded-[14px] border border-line bg-paper px-3 py-2">
              <input type="checkbox" checked={done.has(d.key)} onChange={() => toggle(d.key)} className="mt-1 h-5 w-5 shrink-0 accent-[#1c2450]" />
              <span>
                <span className={`text-[16px] ${done.has(d.key) ? "text-muted line-through" : "text-indigo"}`}>{d.label}</span>
                <span className="block text-[13px] text-muted">
                  {d.schemes.length === 1 ? t.neededFor1 : t.neededFor.replace("{n}", String(d.schemes.length))}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <h4 className="mt-6 text-[14px] font-semibold uppercase tracking-wide text-accent">{t.where}</h4>
      <ol className="mt-2 flex flex-col gap-3">
        {plan.places.map((p, i) => (
          <li key={p.key} className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-turmeric font-semibold text-indigo">{i + 1}</span>
            <div className="min-w-0">
              <div className="text-[17px] font-semibold text-indigo">{p.label}</div>
              <ul className="mt-1 flex flex-col gap-1">
                {p.schemes.map((s) => (
                  <li key={s.id} className="text-[15px] text-muted">
                    <span className="font-semibold text-indigo">{s.name}</span>: {howToApplyIn(s.id, s.howToApply, lang)}{" "}
                    <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="no-print underline">
                      {t.official}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-6 rounded-[14px] bg-turmeric-soft px-4 py-3 text-[15px] text-indigo">{t.tip}</p>
      <button type="button" onClick={() => setOpen(false)} className="no-print mt-4 text-[14px] text-muted underline">
        {t.close}
      </button>
    </div>
  );
}
