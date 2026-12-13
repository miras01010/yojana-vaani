// Scheme results as the browser shows them (one card per scheme).
import type { SchemeResult } from "./types";

export function toCards(results: SchemeResult[]) {
  return results.map((r) => ({
    id: r.scheme.id,
    name: r.scheme.name,
    level: r.scheme.level,
    category: r.scheme.category,
    benefit: r.scheme.benefit,
    yearlyCash: r.scheme.yearlyCash ?? null,
    documents: r.scheme.documents,
    howToApply: r.scheme.howToApply,
    sourceUrl: r.scheme.sourceUrl,
    caveat: r.scheme.caveat ?? null,
    status: r.status,
    checks: r.checks.map((c) => ({ label: c.label, status: c.status })),
  }));
}
