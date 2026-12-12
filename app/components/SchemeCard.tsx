"use client";

import { useState } from "react";

export interface SchemeView {
  id: string;
  name: string;
  level: string;
  category: string;
  benefit: string;
  documents: string[];
  howToApply: string;
  sourceUrl: string;
  caveat: string | null;
  status: "eligible" | "maybe" | "not_eligible";
  checks: { label: string; status: "pass" | "fail" | "unknown" }[];
}

const ICON = { pass: "✓", fail: "✗", unknown: "?" } as const;
const ICON_CLASS = {
  pass: "bg-green-100 text-good",
  fail: "bg-red-100 text-bad",
  unknown: "bg-amber-100 text-accent",
} as const;
const ICON_LABEL = { pass: "met", fail: "not met", unknown: "not known yet" } as const;

export function SchemeCard({ s, t, defaultOpen = false }: { s: SchemeView; t: Record<string, string>; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const border =
    s.status === "eligible" ? "border-l-good" : s.status === "maybe" ? "border-l-accent" : "border-l-line opacity-70";

  return (
    <article className={`rise rounded-xl border border-line border-l-4 ${border} bg-white shadow-sm`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 p-4 text-left"
      >
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-muted">{s.level}</div>
          <h3 className="text-base font-semibold leading-snug">{s.name}</h3>
          <p className="mt-1 text-sm text-ink/80">{s.benefit}</p>
        </div>
        <span className="mt-1 text-muted" aria-hidden>
          {open ? "−" : "+"}
        </span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-line px-4 pb-4 pt-3 text-sm">
          <ul className="space-y-1.5">
            {s.checks.map((c, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${ICON_CLASS[c.status]}`}
                  aria-label={ICON_LABEL[c.status]}
                >
                  {ICON[c.status]}
                </span>
                <span>{c.label}</span>
              </li>
            ))}
          </ul>

          <div>
            <h4 className="font-semibold">{t.documents}</h4>
            <ul className="mt-1 list-disc pl-5 text-ink/80">
              {s.documents.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold">{t.howToApply}</h4>
            <p className="mt-1 text-ink/80">{s.howToApply}</p>
          </div>

          {s.caveat && <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">⚠ {s.caveat}</p>}

          <a
            href={s.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block font-medium text-brand underline underline-offset-2"
          >
            {t.source} ↗
          </a>
        </div>
      )}
    </article>
  );
}
