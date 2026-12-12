"use client";

import Image from "next/image";
import { useState } from "react";
import { docLabel } from "@/lib/apply-plan";
import { howToApplyIn } from "@/lib/apply-text";
import type { Language } from "@/lib/types";

export interface SchemeView {
  id: string;
  name: string;
  level: string;
  category: string;
  benefit: string;
  yearlyCash: number | null;
  documents: string[];
  howToApply: string;
  sourceUrl: string;
  caveat: string | null;
  status: "eligible" | "maybe" | "not_eligible";
  checks: { label: string; status: "pass" | "fail" | "unknown" }[];
}

// Pattachitra-style pictures. Files that are not in public/art yet fall back to the line icon.
const ART: Record<string, { src: string; alt: string }> = {
  "pm-kisan": { src: "/art/kisan.png", alt: "A farmer holding sheaves of paddy" },
  "cm-kisan": { src: "/art/kalia.png", alt: "A woman farmer planting paddy" },
  "cm-kisan-landless": { src: "/art/kalia.png", alt: "A woman farmer planting paddy" },
  gjay: { src: "/art/health.png", alt: "A doctor examining a child with the family" },
  "pmjay-70": { src: "/art/health.png", alt: "A doctor examining a child with the family" },
  apy: { src: "/art/pension.jpg", alt: "An elderly couple resting under a tree" },
  "madhu-babu": { src: "/art/pension.jpg", alt: "An elderly couple resting under a tree" },
  subhadra: { src: "/art/women.jpg", alt: "A young woman with her savings purse" },
  pmmvy: { src: "/art/women.jpg", alt: "A young woman with her savings purse" },
  "pmay-g": { src: "/art/housing.jpg", alt: "A family in front of their new pucca house" },
  pmuy: { src: "/art/gas.jpg", alt: "A woman cooking on a gas stove" },
  pmjjby: { src: "/art/insurance.jpg", alt: "A family sheltered under an umbrella" },
  pmsby: { src: "/art/insurance.jpg", alt: "A family sheltered under an umbrella" },
  "post-matric-sc-st": { src: "/art/education.jpg", alt: "A student with books and a lamp" },
  "pm-vishwakarma": { src: "/art/artisan.jpg", alt: "A potter at the wheel" },
  kcc: { src: "/art/kisan.png", alt: "A farmer holding sheaves of paddy" },
  pmfby: { src: "/art/kalia.png", alt: "A woman farmer planting paddy" },
  mudra: { src: "/art/artisan.jpg", alt: "A potter at the wheel" },
  eshram: { src: "/art/artisan.jpg", alt: "A potter at the wheel" },
  "pm-sym": { src: "/art/pension.jpg", alt: "An elderly couple resting under a tree" },
  "pm-surya-ghar": { src: "/art/housing.jpg", alt: "A family in front of their new pucca house" },
};

// Line icons for the rest, drawn on a 24px grid.
const ICON: Record<string, string> = {
  farmers: "M12 21V9m0 0c0-3 2-5 5-6 0 3-2 5-5 6Zm0 0C12 6 10 4 7 3c0 3 2 5 5 6Zm0 5c-2-2-4-2-6-2 0 2 2 4 6 4m0-2c2-2 4-2 6-2 0 2-2 4-6 4",
  women: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 9c0-4 3-6 6-6s6 2 6 6",
  health: "M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11ZM12 9v5m-2.5-2.5h5",
  pension: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2",
  housing: "M4 11 12 4l8 7v9H4v-9Zm6 9v-5h4v5",
  insurance: "M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6l-7-3Zm-3 9 2 2 4-4",
  education: "M3 8l9-4 9 4-9 4-9-4Zm4 2v5c3 2 7 2 10 0v-5",
  livelihood: "M14 4l6 6-3 3-6-6 3-3Zm-3 3L4 14v3h3l7-7",
};

const CHECK = {
  pass: "bg-good-soft text-good",
  fail: "bg-sindoor-soft text-bad",
  unknown: "bg-turmeric-soft text-accent",
} as const;
const CHECK_LABEL = { pass: "met", fail: "not met", unknown: "not known yet" } as const;

function Mark({ status }: { status: "pass" | "fail" | "unknown" }) {
  if (status === "unknown") return <span aria-hidden className="font-bold">?</span>;
  return (
    <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
      <path d={status === "pass" ? "m5 12 5 5 9-10" : "M6 6l12 12M18 6 6 18"} />
    </svg>
  );
}

export function SchemeCard({
  s,
  t,
  index = 0,
  lang = "en",
}: {
  s: SchemeView;
  t: Record<string, string>;
  index?: number;
  lang?: Language;
}) {
  const [open, setOpen] = useState(false);
  const [artMissing, setArtMissing] = useState(false);
  const eligible = s.status === "eligible";
  const art = ART[s.id];
  const levelText = s.level === "Central" ? t.central : t.odisha;

  return (
    <article
      className={`rise lift relative overflow-hidden rounded-[20px] border p-4 sm:p-5 ${
        eligible ? "border-ink/10 bg-card shadow-[0_2px_8px_rgba(40,26,10,0.06)]" : "border-2 border-dashed border-turmeric bg-turmeric-soft"
      }`}
      style={{ animationDelay: `${150 + index * 150}ms` }}
    >
      {eligible && (
        <div aria-hidden className="stamp-wrap absolute top-4 right-4">
        <div
          className="stamp flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full border-[3px] border-double border-bad leading-none text-bad sm:h-[88px] sm:w-[88px]"
          style={{ animationDelay: `${700 + index * 200}ms` }}
        >
          <span className="font-deva-display text-[20px] sm:text-[24px]">{t.stamp}</span>
          <span className="mt-1 text-[9px] tracking-[0.12em]">✓ ELIGIBLE</span>
        </div>
        </div>
      )}

      <div className="flex gap-4 sm:gap-5">
        <div
          className={`art-frame flex shrink-0 items-end justify-center overflow-hidden border-2 border-turmeric bg-[#f3e4c2] ${
            eligible ? "h-[120px] w-[100px] rounded-t-[50px] rounded-b-[14px] sm:h-[156px] sm:w-[132px] sm:rounded-t-[66px]" : "h-14 w-14 rounded-full"
          }`}
        >
          {art && eligible && !artMissing ? (
            <Image src={art.src} alt={art.alt} width={132} height={132} unoptimized onError={() => setArtMissing(true)} className="h-auto w-full mix-blend-multiply" />
          ) : (
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="#9a2e1c"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={eligible ? "mb-7 h-14 w-14" : "m-auto h-7 w-7"}
            >
              <path d={ICON[s.category] ?? ICON.livelihood} />
            </svg>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className={eligible ? "pr-20 sm:pr-24" : ""}>
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${
                s.level === "Central" ? "bg-indigo-soft text-indigo" : "bg-sindoor-soft text-sindoor"
              }`}
            >
              {levelText}
            </span>
            <h3 className="font-display mt-1.5 text-[22px] leading-tight text-indigo sm:text-[26px]">{s.name}</h3>
            {s.yearlyCash ? (
              <div className="num font-num mt-0.5 text-[26px] font-semibold leading-tight text-sindoor sm:text-[30px]">
                ₹{s.yearlyCash.toLocaleString("en-IN")} <span className="text-[18px] font-medium">{t.yr}</span>
              </div>
            ) : null}
            <p className="mt-1 text-[15px] leading-snug text-muted">{s.benefit}</p>
          </div>

          <ul className="mt-3 flex flex-wrap gap-2">
            {s.checks.map((c, i) => (
              <li
                key={i}
                className={`hov-pop flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[14px] leading-[22px] ${CHECK[c.status]}`}
              >
                <Mark status={c.status} />
                <span className="sr-only">{CHECK_LABEL[c.status]}: </span>
                {c.label}
              </li>
            ))}
          </ul>

          <div className="mt-3.5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="arrow-go hov flex min-h-[42px] items-center gap-2 rounded-xl bg-indigo px-4 text-[15px] font-semibold text-cream hover:bg-[#2a3470]"
            >
              {open ? t.hide : t.howToApply}
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={open ? "rotate-90" : ""}>
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
            <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="uline text-[14px] text-muted hover:text-sindoor">
              {t.source}: {s.sourceUrl.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}
            </a>
          </div>
        </div>
      </div>

      {open && (
        <div className="rise mt-4 grid gap-4 border-t border-dashed border-ink/15 pt-4 text-[15px] sm:grid-cols-2">
          <div>
            <h4 className="font-semibold text-indigo">{t.documents}</h4>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink/85">
              {s.documents.map((d) => (
                <li key={d}>{lang === "en" ? d : docLabel(d, lang)}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-indigo">{t.howToApply}</h4>
            <p className="mt-1 text-ink/85">{howToApplyIn(s.id, s.howToApply, lang)}</p>
            {s.caveat && <p className="mt-2 rounded-lg bg-turmeric-soft p-2 text-[13px] text-ink/80">{s.caveat}</p>}
          </div>
        </div>
      )}
    </article>
  );
}
