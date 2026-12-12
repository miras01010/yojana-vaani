// Generates labelled training data for the profile-extraction model.
//
// Labels come FIRST: we pick a random but realistic set of facts, then ask the AI to say
// those facts the way a real person would (Hindi, English, Hinglish, mixed or Odia).
// So every row's label is correct by construction, not guessed from the text.
//
// Run:  npx tsx --env-file=.env.local scripts/gen-dataset.ts [rows=1200]
// Out:  data/train.csv (for Adaption), data/eval.jsonl (held out for measuring accuracy)

import { mkdirSync, writeFileSync } from "node:fs";
import OpenAI from "openai";
import { QUESTION_HINTS } from "../lib/profile";
import { responseText } from "../lib/llm";
import type { Profile, ProfileField } from "../lib/types";

const TOTAL = Number(process.argv[2] ?? 1200);
const ANSWER_SHARE = 0.15; // rows that are short answers to a follow-up question
const EVAL_SHARE = 0.1;
const BATCH = 8;
const PARALLEL = 4;

const client = new OpenAI({
  apiKey: process.env.PRUNE_API_KEY,
  baseURL: process.env.PRUNE_BASE_URL || "https://api.withprune.com/v1",
  timeout: 60_000,
  maxRetries: 2,
});
const MODEL = process.env.PRUNE_MODEL || "gemini-2.5-flash";

// ---------- Random but realistic profiles ----------

const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T,>(xs: readonly T[]): T => xs[rand(xs.length)];
const chance = (p: number) => Math.random() < p;
const between = (lo: number, hi: number) => lo + rand(hi - lo + 1);

const DISTRICTS = ["Kalahandi", "Koraput", "Puri", "Cuttack", "Ganjam", "Balasore", "Sambalpur", "Mayurbhanj", "Bolangir", "Keonjhar", "Rayagada", "Nuapada", "Bhadrak", "Khordha"];

type Persona = "farmer" | "labourer" | "homemaker" | "elderly" | "widow" | "student" | "artisan" | "pregnant" | "salaried" | "shopkeeper";

function makeProfile(): { profile: Profile; context: string } {
  const persona: Persona = pick(["farmer", "farmer", "labourer", "homemaker", "elderly", "widow", "student", "artisan", "pregnant", "salaried", "shopkeeper"]);
  const p: Profile = {};
  const district = pick(DISTRICTS);
  if (chance(0.75)) p.odisha_resident = true;

  switch (persona) {
    case "farmer":
      p.occupation = "farmer";
      p.land_acres = pick([0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 12]);
      p.gender = chance(0.8) ? "male" : "female";
      p.age = between(24, 68);
      break;
    case "labourer":
      p.occupation = "landless_labourer";
      p.gender = chance(0.6) ? "male" : "female";
      p.age = between(20, 60);
      if (chance(0.6)) p.area = "rural";
      break;
    case "homemaker":
      p.occupation = "homemaker";
      p.gender = "female";
      p.age = between(21, 58);
      break;
    case "elderly":
      p.age = between(60, 88);
      p.gender = chance(0.5) ? "male" : "female";
      break;
    case "widow":
      p.gender = "female";
      p.is_widow = true;
      p.age = between(30, 80);
      break;
    case "student":
      p.occupation = "student";
      p.age = between(16, 24);
      p.gender = chance(0.5) ? "male" : "female";
      if (chance(0.6)) p.caste_category = pick(["sc", "st", "obc", "general"] as const);
      break;
    case "artisan":
      p.occupation = "artisan";
      p.age = between(22, 65);
      p.gender = chance(0.7) ? "male" : "female";
      break;
    case "pregnant":
      p.gender = "female";
      p.is_pregnant = true;
      p.age = between(19, 35);
      break;
    case "salaried":
      p.occupation = "salaried";
      p.age = between(23, 58);
      p.gender = chance(0.6) ? "male" : "female";
      if (chance(0.5)) p.govt_employee = chance(0.4);
      if (chance(0.5)) p.income_tax_payer = chance(0.5);
      p.area = "urban";
      break;
    case "shopkeeper":
      p.occupation = "self_employed";
      p.age = between(22, 62);
      p.gender = chance(0.7) ? "male" : "female";
      break;
  }

  // Extra facts, each sometimes mentioned.
  if (chance(0.35) && p.area === undefined) p.area = chance(0.75) ? "rural" : "urban";
  if (chance(0.4)) p.has_ration_card = chance(0.7);
  if (chance(0.3)) p.annual_family_income = pick([36000, 50000, 60000, 80000, 100000, 120000, 150000, 200000, 250000, 300000, 500000]);
  if (chance(0.2)) p.has_bank_account = chance(0.8);
  if (chance(0.15)) p.has_lpg_connection = chance(0.5);
  if (chance(0.15)) p.house_type = pick(["pucca", "kutcha", "none"] as const);
  if (chance(0.12) && p.disability_percent === undefined) p.disability_percent = pick([40, 50, 60, 75, 80, 90]);
  if (chance(0.15) && p.caste_category === undefined) p.caste_category = pick(["sc", "st", "obc", "general"] as const);
  if (chance(0.25)) delete p.age; // people often don't say their age
  if (chance(0.15)) delete p.gender;

  // Mentioning the district is how people say they live in Odisha.
  const context = p.odisha_resident ? `lives in ${district} district, Odisha` : "location not mentioned";
  return { profile: p, context };
}

// ---------- Language styles ----------

const STYLES = [
  { id: "hi", weight: 30, text: "Hindi in Devanagari script, spoken and casual" },
  { id: "hinglish", weight: 20, text: "Hindi written in English letters (Hinglish), like a WhatsApp message" },
  { id: "en", weight: 18, text: "simple Indian English, spoken style" },
  { id: "mixed", weight: 17, text: "Hindi in Devanagari mixed with some English words, as people really speak" },
  { id: "or", weight: 15, text: "Odia in Odia script, spoken and casual" },
] as const;
function pickStyle() {
  let r = rand(100);
  for (const s of STYLES) if ((r -= s.weight) < 0) return s;
  return STYLES[0];
}

// ---------- Ask the AI to voice each profile ----------

async function voice(batch: { profile: Profile; context: string }[], style: (typeof STYLES)[number]) {
  const system = `You write realistic things that people in Odisha, India, say to a helper when asking about government schemes.
For each item, write ONE short message (1-3 sentences) in ${style.text}.
The message must state EXACTLY the given facts, no more and no less. Do not add any other fact (no age, land, income, card, house etc. unless given).
Say it naturally: people round numbers, say "do acre", "dedh lakh", "45 saal", use filler like "ji", "toh", "achha". Vary the wording a lot.
If the context mentions a district, mention the district or village area naturally. Never mention fields that are absent.
Field meanings: land_acres = land the family owns; annual_family_income = rupees per year (you may say it per month if you convert correctly);
has_ration_card = NFSA/BPL/food card; govt_employee / income_tax_payer = someone in the family; disability_percent = from a disability certificate.
Return ONLY a JSON object: {"messages": ["...", "..."]} with one message per item, in the same order.`;
  const user = JSON.stringify(batch.map((b) => ({ facts: b.profile, context: b.context })));
  const res = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.9,
    max_tokens: 4000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const text = responseText(res as never);
  const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { messages?: unknown };
  const msgs = Array.isArray(json.messages) ? json.messages : [];
  return msgs.map((m) => (typeof m === "string" ? m.trim() : ""));
}

// ---------- Short answers to follow-up questions (no AI needed) ----------

const YES = ["हाँ", "हाँ जी", "haan", "haan ji", "yes", "ji haan", "हां है", "ହଁ", "ହଁ ଅଛି", "yes, we have"];
const NO = ["नहीं", "नहीं जी", "nahi", "nahin", "no", "ji nahi", "कोई नहीं", "ନା", "ନାହିଁ", "no, nobody"];
const BOOL_QUESTIONS: ProfileField[] = ["has_ration_card", "has_bank_account", "has_lpg_connection", "is_widow", "is_pregnant", "odisha_resident"];

function makeAnswerRow(): Row {
  if (chance(0.3)) {
    // Combined government job / income tax question
    const no = chance(0.7);
    return {
      prompt: prompt(pick(no ? NO : ["हाँ, पापा सरकारी नौकरी में हैं", "haan, bhai govt job karta hai", "yes, my husband is a government teacher"]), "govt_employee"),
      completion: canonical(no ? { govt_employee: false, income_tax_payer: false } : { govt_employee: true }),
      style: "answer",
    };
  }
  if (chance(0.25)) {
    const age = between(18, 85);
    const said = pick([`${age}`, `${age} saal`, `${age} साल`, `मेरी उम्र ${age} है`, `I am ${age}`, `${age} ବର୍ଷ`]);
    return { prompt: prompt(said, "age"), completion: canonical({ age }), style: "answer" };
  }
  const field = pick(BOOL_QUESTIONS);
  const yes = chance(0.5);
  return { prompt: prompt(pick(yes ? YES : NO), field), completion: canonical({ [field]: yes }), style: "answer" };
}

// ---------- Rows ----------

interface Row {
  prompt: string;
  completion: string;
  style: string;
}

/** The exact prompt format the trained model will see. */
export function prompt(message: string, lastQuestion?: ProfileField): string {
  const q = lastQuestion ? `They were just asked: "${QUESTION_HINTS[lastQuestion]}"\n` : "";
  return `Extract the facts this person states, for checking Indian welfare scheme eligibility. Return only JSON.\n${q}Message: ${message}`;
}

/** Same JSON every time for the same facts: keys sorted. */
function canonical(p: Profile): string {
  return JSON.stringify(Object.fromEntries(Object.entries(p).sort(([a], [b]) => a.localeCompare(b))));
}

async function main() {
  if (!process.env.PRUNE_API_KEY) throw new Error("PRUNE_API_KEY is missing. Run with --env-file=.env.local");
  const answerRows = Math.round(TOTAL * ANSWER_SHARE);
  const spokenRows = TOTAL - answerRows;
  const rows: Row[] = Array.from({ length: answerRows }, makeAnswerRow);

  const jobs = Array.from({ length: Math.ceil(spokenRows / BATCH) }, () => {
    const style = pickStyle();
    return { style, items: Array.from({ length: BATCH }, makeProfile) };
  });

  let done = 0;
  let failed = 0;
  async function worker() {
    while (jobs.length) {
      const job = jobs.shift()!;
      try {
        const msgs = await voice(job.items, job.style);
        job.items.forEach((item, i) => {
          const m = msgs[i];
          if (m && m.length > 5 && m.length < 500)
            rows.push({ prompt: prompt(m), completion: canonical(item.profile), style: job.style.id });
        });
      } catch (e) {
        failed++;
        console.error("batch failed:", e instanceof Error ? e.message.slice(0, 120) : e);
      }
      done++;
      if (done % 10 === 0) console.log(`${done} batches done, ${rows.length} rows so far`);
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));

  // Shuffle and split into training and held-out evaluation sets.
  rows.sort(() => Math.random() - 0.5);
  const evalCount = Math.round(rows.length * EVAL_SHARE);
  const evalRows = rows.slice(0, evalCount);
  const trainRows = rows.slice(evalCount);

  mkdirSync("data", { recursive: true });
  const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;
  writeFileSync(
    "data/train.csv",
    ["prompt,completion,style", ...trainRows.map((r) => [r.prompt, r.completion, r.style].map(csvCell).join(","))].join("\n"),
    "utf8",
  );
  writeFileSync("data/eval.jsonl", evalRows.map((r) => JSON.stringify(r)).join("\n"), "utf8");

  const byStyle = rows.reduce<Record<string, number>>((m, r) => ((m[r.style] = (m[r.style] ?? 0) + 1), m), {});
  console.log(`\nDone. ${trainRows.length} training rows, ${evalRows.length} eval rows. Failed batches: ${failed}`);
  console.log("By style:", byStyle);
}

if (process.argv[1]?.includes("gen-dataset")) main();
