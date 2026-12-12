// All AI calls go through Prune (an LLM gateway) to Gemini.
// The app only holds the Prune key; the Gemini key lives in Prune's vault.

import OpenAI from "openai";
import { cleanProfile, FIELD_GUIDE, QUESTION_HINTS } from "./profile";
import type { Language, Profile, ProfileField, SchemeResult } from "./types";

export interface PruneReceipt {
  step: "extract" | "reply";
  cache_hit?: boolean;
  original_model?: string;
  routed_model?: string;
  route_applied?: boolean;
  original_tokens?: number;
  optimized_tokens?: number;
  tokens_saved?: number;
  optimizations_applied?: string[];
  pii_shield?: { active?: boolean; fields_masked?: string[] };
  cost_without_prune_usd?: number;
  cost_with_prune_usd?: number;
  receipt_signature?: string;
  receipt_signing_key_id?: string;
  latency_ms: number;
  mock?: boolean;
}

const LANGUAGE_NAME: Record<Language, string> = {
  en: "simple English",
  hi: "simple Hindi written in Devanagari script, never in English letters",
  or: "simple Odia written in Odia script (ଓଡ଼ିଆ ଅକ୍ଷର), never in English letters",
};

export const isMock = () => !process.env.PRUNE_API_KEY || process.env.MOCK_LLM === "1";

let client: OpenAI | undefined;
function getClient() {
  client ??= new OpenAI({
    apiKey: process.env.PRUNE_API_KEY,
    baseURL: process.env.PRUNE_BASE_URL || "https://api.withprune.com/v1",
    timeout: 30_000,
    maxRetries: 1,
  });
  return client;
}
const MODEL = () => process.env.PRUNE_MODEL || "gemini-2.5-flash";

async function chat(step: PruneReceipt["step"], system: string, user: string, json: boolean, maxTokens: number) {
  const started = Date.now();
  const res = await getClient().chat.completions.create({
    model: MODEL(),
    temperature: 0,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    ...(json ? { response_format: { type: "json_object" as const } } : {}),
  });
  // Prune adds its receipt as an extra field on the response.
  const raw = res as unknown as GatewayResponse;
  const meta = raw.prune_metadata ?? {};
  const receipt: PruneReceipt = {
    ...meta,
    routed_model: meta.routed_model ?? raw.modelVersion ?? raw.model,
    step,
    latency_ms: Date.now() - started,
  };
  return { text: responseText(raw), receipt };
}

/**
 * For Gemini, Prune returns Google's native format ("candidates") instead of the
 * OpenAI format ("choices"). Read whichever one came back. Skip Gemini's thinking parts.
 */
interface GatewayResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
  model?: string;
  modelVersion?: string;
  prune_metadata?: Omit<PruneReceipt, "step" | "latency_ms">;
}

export function responseText(r: GatewayResponse): string {
  const openai = r.choices?.[0]?.message?.content;
  if (typeof openai === "string") return openai;
  const parts = r.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("");
}

function parseJsonObject(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return {};
    try {
      return JSON.parse(m[0]);
    } catch {
      return {};
    }
  }
}

/** Step 1: pull profile details out of what the person said. */
export async function extractProfile(utterance: string, known: Profile) {
  if (isMock()) return { profile: mockExtract(utterance), receipt: mockReceipt("extract") };

  const system = `You extract facts about a person in India from what they say, to check welfare scheme eligibility.
They may speak English, Hindi, Odia or a mix, possibly transcribed from speech.
Return ONLY a JSON object with the fields below that the person clearly stated or clearly implied in THIS message.
Never guess. Leave out anything not stated. Use the exact enum values.
Fields:
${FIELD_GUIDE}`;
  const user = JSON.stringify({ already_known: known, message: utterance });
  const { text, receipt } = await chat("extract", system, user, true, 1024);
  return { profile: cleanProfile(parseJsonObject(text)), receipt };
}

/** Same as extractProfile, but tells the AI which question the person is answering. */
export async function extractAnswer(utterance: string, known: Profile, lastQuestion?: ProfileField) {
  if (isMock()) return { profile: mockAnswer(utterance, lastQuestion), receipt: mockReceipt("extract") };
  if (!lastQuestion) return extractProfile(utterance, known);
  const system = `You extract facts about a person in India to check welfare scheme eligibility.
They may speak English, Hindi, Odia or a mix, possibly transcribed from speech.
They were just asked: "${QUESTION_HINTS[lastQuestion]}" (field "${lastQuestion}").
Return ONLY a JSON object with the fields below that the person clearly stated in this message, including the answer to that question.
A short reply like "haan", "nahi", "yes", "no" answers that question.
If the question was about a government job or income tax: "no" means govt_employee=false AND income_tax_payer=false;
"yes" means set whichever one they name, or govt_employee=true if they don't say which.
Never guess anything else. Use the exact enum values.

Fields:
${FIELD_GUIDE}`;
  const { text, receipt } = await chat("extract", system, JSON.stringify({ already_known: known, message: utterance }), true, 1024);
  return { profile: fillPairedAnswer(cleanProfile(parseJsonObject(text)), lastQuestion), receipt };
}

/** Government job and income tax are asked as one question, so a "no" answers both. */
export function fillPairedAnswer(p: Profile, lastQuestion?: ProfileField): Profile {
  if (lastQuestion !== "govt_employee" && lastQuestion !== "income_tax_payer") return p;
  const out = { ...p };
  if (out.govt_employee === false && out.income_tax_payer === undefined) out.income_tax_payer = false;
  if (out.income_tax_payer === false && out.govt_employee === undefined) out.govt_employee = false;
  return out;
}

/** Step 2: explain the rules-engine result in the person's language, short enough to be spoken. */
export async function writeReply(
  language: Language,
  results: SchemeResult[],
  followUp?: ProfileField,
  firstTurn = false,
  alreadyTold: string[] = [],
  gender?: Profile["gender"],
) {
  const told = new Set(alreadyTold);
  const allEligible = results.filter((r) => r.status === "eligible");
  const eligible = allEligible.filter((r) => !told.has(r.scheme.id)).slice(0, 3);
  // "Likely": only one condition is still unknown, so we can name the scheme with an "if".
  const likely = results
    .filter((r) => r.status === "maybe")
    .map((r) => ({ r, unknown: r.checks.filter((c) => c.status === "unknown") }))
    .filter((x) => x.unknown.length === 1 && !told.has(x.r.scheme.id))
    .slice(0, eligible.length ? 1 : 2);
  const facts = {
    first_turn: firstTurn,
    person_gender: gender ?? "unknown",
    newly_eligible: eligible.map((r) => ({ name: r.scheme.name, benefit: r.scheme.benefit })),
    already_mentioned_count: allEligible.filter((r) => told.has(r.scheme.id)).length,
    likely_if_condition_met: likely.map((x) => ({
      name: x.r.scheme.name,
      benefit: x.r.scheme.benefit,
      condition: x.unknown[0].openConditions.join(" or "),
    })),
    next_question: followUp ? QUESTION_HINTS[followUp] : null,
  };

  if (isMock()) return { text: mockReply(language, facts), receipt: mockReceipt("reply") };

  const system = `You are Yojana Saathi, a warm helper who tells people in Odisha which government schemes they can get.
Reply in ${LANGUAGE_NAME[language]}. It will be read aloud: no markdown, no lists, no emojis, short sentences, under 50 words.
Use ONLY the facts given. Never add a scheme, amount, age or rule that is not in the facts.
Write every rupee amount exactly as in the facts, using digits (for example ₹436, ₹6,000, ₹2 lakh). Never convert amounts to words.
Translate each "condition" naturally into the reply language without adding anything to it (keep its numbers exact). For Hindi or Odia replies, write EVERYTHING in that script, including scheme names and abbreviations (for example पीएम किसान, सीएम किसान, एनएफएसए / ପିଏମ କିସାନ). No English letters at all; only digits and ₹ may stay as they are.
Use grammar that matches person_gender. If it is unknown, use gender-neutral phrasing.
If first_turn is true, start with one short greeting. If first_turn is false, do NOT greet at all; continue the conversation directly.
If "newly_eligible" is non-empty, name those schemes and their main benefit in a few words.
Do not repeat schemes already mentioned earlier.
If "likely_if_condition_met" is non-empty, mention them as "you can probably get X, if <condition>".
NEVER say that you cannot find or cannot tell any scheme yet, and never apologise for asking questions.
If "next_question" is set, end with that one question, phrased naturally. Do not ask anything else.
If there is nothing new, nothing likely and no question, briefly say the schemes shown on screen are the ones that match, and suggest the block office or a Common Service Centre to apply.`;
  let { text, receipt } = await chat("reply", system, JSON.stringify(facts), false, 1024);
  // Fast models sometimes write Hindi/Odia in English letters. Check the script and retry
  // up to twice; the second retry is worded differently so the gateway cache can't return
  // the same reply. Keep whichever attempt has the fewest English letters.
  for (let attempt = 1; attempt <= 2 && !inRightScript(text, language); attempt++) {
    const retry = await chat(
      "reply",
      `${system}\nIMPORTANT (attempt ${attempt + 1}): the previous answer contained English (Latin) letters. Write the entire reply in ${SCRIPT_NAME[language]} script only, scheme names included.`,
      JSON.stringify(facts),
      false,
      1024,
    );
    if (!text || latinShare(retry.text, language) < latinShare(text, language)) ({ text, receipt } = retry);
  }
  const clean = fixScript(text.trim(), language);
  return { text: firstTurn ? clean : stripGreeting(clean), receipt };
}

const SCRIPT_NAME: Record<Language, string> = { en: "Latin", hi: "Devanagari", or: "Odia" };
const SCRIPT_RANGE: Partial<Record<Language, RegExp>> = { hi: /[\u0900-\u097F]/g, or: /[\u0B00-\u0B7F]/g };

/** Share of letters that are English (Latin), from 0 to 1. */
export function latinShare(text: string, language: Language): number {
  const range = SCRIPT_RANGE[language];
  if (!range) return 0;
  const native = text.match(range)?.length ?? 0;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return native + latin === 0 ? 0 : latin / (native + latin);
}

/** True when the reply is (almost) entirely in the language's own script. */
export function inRightScript(text: string, language: Language): boolean {
  return latinShare(text, language) <= 0.03;
}

/**
 * Backstop: fast models occasionally slip a Gurmukhi letter into Hindi text (e.g. "ਸਕते").
 * Indian scripts share one layout, so Gurmukhi U+0A00–0A7F maps to Devanagari U+0900–097F.
 */
export function fixScript(text: string, language: Language): string {
  if (language !== "hi") return text;
  return text.replace(/[\u0A00-\u0A7F]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x100));
}

/** Backstop: the model sometimes greets again mid-conversation. */
export function stripGreeting(text: string): string {
  return text.replace(/^(?:नमस्ते|नमस्कार|प्रणाम|ନମସ୍କାର|hello|hi|namaste)[^।.!?]*[।.!?]\s*/i, "").trim() || text;
}

// ---------- Mock mode: lets the whole app run before the keys are set up. ----------

function mockReceipt(step: PruneReceipt["step"]): PruneReceipt {
  return { step, mock: true, latency_ms: 0 };
}

function mockExtract(t: string): Profile {
  const s = t.toLowerCase();
  const p: Record<string, unknown> = {};
  const age = s.match(/(\d{1,3})\s*(?:years?|yrs?|saal|sal|वर्ष|साल|ବର୍ଷ)/);
  const age2 = s.match(/(?:i am|i'm|age|umar|उम्र)\s*(?:is\s*)?(\d{1,3})\b/);
  if (age) p.age = Number(age[1]);
  else if (age2) p.age = Number(age2[1]);
  const acres = s.match(/(\d+(?:\.\d+)?)\s*(?:acres?|acre|एकड़|ଏକର)/);
  if (acres) p.land_acres = Number(acres[1]);
  if (/farmer|kisan|kisaan|किसान|ଚାଷୀ|kheti|खेती/.test(s)) p.occupation = "farmer";
  if (/labou?r|mazdoor|मजदूर|landless|ଶ୍ରମିକ/.test(s)) p.occupation = "landless_labourer";
  if (/student|padhai|पढ़ाई|छात्र|ଛାତ୍ର/.test(s)) p.occupation = "student";
  if (/\b(woman|female|widow|mahila|aurat)\b|महिला|औरत|विधवा|ମହିଳା/.test(s)) p.gender = "female";
  if (/\b(man|male)\b|पुरुष/.test(s)) p.gender = "male";
  if (/widow|vidhwa|विधवा|ବିଧବା/.test(s)) p.is_widow = true;
  if (/odisha|orissa|ओडिशा|ଓଡ଼ିଶା|bhubaneswar|cuttack|rourkela|kalahandi|koraput|puri|balasore|sambalpur|ganjam/.test(s))
    p.odisha_resident = true;
  if (/village|gaon|gaanv|गांव|गाँव|ଗାଁ/.test(s)) p.area = "rural";
  if (/ration card|राशन कार्ड|bpl/.test(s)) p.has_ration_card = !/\b(no|nahi|नहीं)\b/.test(s);
  return cleanProfile(p);
}

const BOOLEAN_FIELDS = new Set<ProfileField>([
  "odisha_resident", "has_ration_card", "income_tax_payer", "govt_employee", "has_bank_account",
  "has_lpg_connection", "is_pregnant", "is_widow",
]);

function mockAnswer(t: string, lastQuestion?: ProfileField): Profile {
  const p: Record<string, unknown> = { ...mockExtract(t) };
  const s = t.trim().toLowerCase();
  if (lastQuestion && BOOLEAN_FIELDS.has(lastQuestion)) {
    if (/^(yes|haan|han|ha|हाँ|हां|ହଁ)/.test(s)) p[lastQuestion] = true;
    else if (/^(no|nahi|nahin|नहीं|ନା)/.test(s)) p[lastQuestion] = false;
  }
  Object.assign(p, fillPairedAnswer(cleanProfile(p), lastQuestion));
  if (lastQuestion === "age" && p.age === undefined) {
    const n = s.match(/\d{1,3}/);
    if (n) p.age = Number(n[0]);
  }
  return cleanProfile(p);
}

function mockReply(
  language: Language,
  facts: { newly_eligible: { name: string }[]; likely_if_condition_met: { name: string }[]; next_question: string | null },
) {
  const names = [...facts.newly_eligible, ...facts.likely_if_condition_met].map((e) => e.name).join(", ");
  if (language === "hi") {
    const a = names ? `आप इन योजनाओं के लिए पात्र लगते हैं: ${names}.` : "";
    return facts.next_question ? `${a} एक सवाल: ${facts.next_question}` : a;
  }
  const a = names ? `You look eligible for: ${names}.` : "";
  return `[demo mode] ${facts.next_question ? `${a} One question: ${facts.next_question}` : a}`;
}
