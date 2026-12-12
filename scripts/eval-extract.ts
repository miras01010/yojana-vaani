// Measures how accurately a model extracts profile facts, on the held-out rows in data/eval.jsonl.
// Scores: exact match (every field right, nothing extra) and field-level precision / recall.
//
// Run:  npx tsx --env-file=.env.local scripts/eval-extract.ts [limit]
//       EXTRACT_MODEL=<id> ... to test another model through the same code path.

import { readFileSync, writeFileSync } from "node:fs";
import { extractProfile } from "../lib/llm";
import type { Profile } from "../lib/types";

interface Row {
  prompt: string;
  completion: string;
  style: string;
}

const limit = Number(process.argv[2] ?? 9999);
const rows: Row[] = readFileSync("data/eval.jsonl", "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  // Short follow-up answers need the question context; score full messages only.
  .filter((r: Row) => r.style !== "answer")
  .slice(0, limit);

const messageOf = (prompt: string) => prompt.slice(prompt.indexOf("Message: ") + 9);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

async function main() {
  let exact = 0, tp = 0, fp = 0, fn = 0, skipped = 0;
  const byStyle: Record<string, { n: number; exact: number }> = {};
  const mistakes: unknown[] = [];

  for (const [i, row] of rows.entries()) {
    const want = JSON.parse(row.completion) as Profile;
    let got: Profile | undefined;
    for (let attempt = 0; attempt < 2 && !got; attempt++) {
      try {
        got = (await extractProfile(messageOf(row.prompt), {})).profile;
      } catch (e) {
        console.error("call failed:", e instanceof Error ? e.message.slice(0, 100) : e);
      }
    }
    // A network failure says nothing about accuracy: leave the row out instead of scoring it wrong.
    if (!got) {
      skipped++;
      continue;
    }
    const keys = new Set([...Object.keys(want), ...Object.keys(got)]);
    let rowOk = true;
    for (const k of keys) {
      const w = (want as Record<string, unknown>)[k];
      const g = (got as Record<string, unknown>)[k];
      if (w !== undefined && same(w, g)) tp++;
      else {
        rowOk = false;
        if (w !== undefined) fn++;
        if (g !== undefined) fp++;
      }
    }
    if (rowOk) exact++;
    else mistakes.push({ message: messageOf(row.prompt), want, got });
    const s = (byStyle[row.style] ??= { n: 0, exact: 0 });
    s.n++;
    if (rowOk) s.exact++;
    if ((i + 1) % 10 === 0) console.log(`${i + 1}/${rows.length}`);
  }

  const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
  const precision = tp / (tp + fp || 1);
  const recall = tp / (tp + fn || 1);
  const report = {
    model: process.env.PRUNE_MODEL || "gemini-2.5-flash",
    rows_scored: rows.length - skipped,
    skipped_network_errors: skipped,
    exact_match: pct(exact / (rows.length - skipped || 1)),
    field_precision: pct(precision),
    field_recall: pct(recall),
    field_f1: pct((2 * precision * recall) / (precision + recall || 1)),
    by_style: Object.fromEntries(Object.entries(byStyle).map(([k, v]) => [k, `${v.exact}/${v.n}`])),
  };
  console.log(report);
  writeFileSync("data/eval-baseline.json", JSON.stringify({ report, mistakes }, null, 2), "utf8");
}

main();
