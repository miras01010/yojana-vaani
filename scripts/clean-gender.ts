// Removes gender labels the message does not actually support.
//
// The generator picked facts first, and the writer AI did not always make the speaker's gender
// clear. For each row with a gender label, an AI reads only the message and answers
// male / female / unknown. unknown -> drop gender from the label; a contradiction -> drop the row.
//
// Run:  npx tsx --env-file=.env.local scripts/clean-gender.ts
// Reads data/train.csv + data/eval.jsonl, writes them back (originals kept as *.orig).

import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import OpenAI from "openai";
import { responseText } from "../lib/llm";

interface Row {
  prompt: string;
  completion: string;
  style: string;
}

const client = new OpenAI({
  apiKey: process.env.PRUNE_API_KEY,
  baseURL: process.env.PRUNE_BASE_URL || "https://api.withprune.com/v1",
  timeout: 90_000,
  maxRetries: 3,
});
const MODEL = process.env.PRUNE_MODEL || "gemini-2.5-flash";
const BATCH = 6;
const PARALLEL = 4;

/** Parses the quoted CSV our generator writes (every cell quoted, "" for a quote). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    }
    else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    }
    else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const messageOf = (prompt: string) => prompt.slice(prompt.indexOf("Message: ") + 9);

async function judge(messages: string[]): Promise<string[]> {
  const system = `For each message, say the SPEAKER's gender ONLY if the message states it or makes it clear
(e.g. Hindi verb or adjective endings like "रही हूँ / वाली / करती" = female, "रहा हूँ / वाला / करता" = male;
words like widow, pregnant, housewife, "my husband" = female; "my wife" = male; saying "I am a man/woman").
Odia and English usually do not mark gender in verbs. Do not guess from occupation, names of districts or anything else.
Return ONLY JSON: {"genders": ["male" | "female" | "unknown", ...]} with one entry per message, in order.`;
  const res = await client.chat.completions.create({
    model: MODEL,
    temperature: 0,
    max_tokens: 2000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: JSON.stringify(messages.map((m, i) => ({ i, message: m }))) },
    ],
  });
  const text = responseText(res as never);
  const out = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { genders?: string[] };
  if (!Array.isArray(out.genders) || out.genders.length !== messages.length) throw new Error("bad judge output");
  return out.genders;
}

async function clean(rows: Row[], label: string): Promise<Row[]> {
  const targets = rows.map((r, i) => ({ r, i })).filter(({ r }) => "gender" in JSON.parse(r.completion));
  const verdict = new Map<number, string>();
  const jobs: (typeof targets)[] = [];
  for (let i = 0; i < targets.length; i += BATCH) jobs.push(targets.slice(i, i + BATCH));
  async function worker() {
    while (jobs.length) {
      const job = jobs.shift()!;
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const g = await judge(job.map(({ r }) => messageOf(r.prompt)));
          job.forEach(({ i }, k) => verdict.set(i, g[k]));
          break;
        } catch (e) {
          if (attempt === 3) console.error("batch gave up:", e instanceof Error ? e.message.slice(0, 100) : e);
        }
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));

  let kept = 0, dropped = 0, removed = 0, unjudged = 0;
  const out: Row[] = [];
  rows.forEach((r, i) => {
    const want = JSON.parse(r.completion) as Record<string, unknown>;
    if (!("gender" in want)) return out.push(r);
    const v = verdict.get(i);
    if (!v) return unjudged++; // could not check: leave the row out rather than keep a doubtful label
    if (v === want.gender) return kept++, out.push(r);
    if (v === "unknown") {
      delete want.gender;
      removed++;
      return out.push({ ...r, completion: JSON.stringify(Object.fromEntries(Object.entries(want).sort())) });
    }
    dropped++; // the message says the opposite gender: the row is wrong, drop it
  });
  console.log(`${label}: ${targets.length} gender labels -> kept ${kept}, removed ${removed}, rows dropped ${dropped}, unchecked ${unjudged}. Rows ${rows.length} -> ${out.length}`);
  return out;
}

async function main() {
  for (const f of ["data/train.csv", "data/eval.jsonl"]) if (!existsSync(`${f}.orig`)) copyFileSync(f, `${f}.orig`);

  const [header, ...csv] = parseCsv(readFileSync("data/train.csv.orig", "utf8"));
  if (header.join() !== "prompt,completion,style") throw new Error("unexpected CSV header");
  const train = await clean(csv.map(([prompt, completion, style]) => ({ prompt, completion, style })), "train");
  const evalRows = await clean(
    readFileSync("data/eval.jsonl.orig", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row),
    "eval",
  );

  const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;
  writeFileSync("data/train.csv", ["prompt,completion,style", ...train.map((r) => [r.prompt, r.completion, r.style].map(csvCell).join(","))].join("\n"), "utf8");
  writeFileSync("data/eval.jsonl", evalRows.map((r) => JSON.stringify(r)).join("\n"), "utf8");
}

main();
