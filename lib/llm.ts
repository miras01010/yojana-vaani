// All AI calls go through Prune (an LLM gateway) to Gemini.
// The app only holds the Prune key; the Gemini key lives in Prune's vault.

import OpenAI from "openai";
import { evonChat, evonEnabled } from "./evon";
import { verifyReceipt } from "./receipt-verify";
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
  /** The Prune feature tag sent with this call (X-Prune-Feature-Id). */
  feature?: string;
  /** "block" when this call asked Prune to block prompt injection (X-Prune-Injection). */
  injection_guard?: "block";
  /** From Prune: a secret canary was added to the instructions, and whether the reply leaked it. */
  shield_canary_injected?: boolean;
  shield_canary_leaked?: boolean;
  /** The model that answered (Prune's routed_model, or the model the response names). */
  served_model?: string;
  /** Prune's Ed25519 signature checked against its published key: true, false, or not checkable. */
  signature_verified?: boolean;
  /** Set when Prune Shield refused the call, e.g. "prompt_injection". */
  shield_blocked?: string;
  /** True when Prune could not be reached and the app answered with its offline fallback. */
  fallback?: boolean;
  /** Set when Gemini through Prune failed and Gnani's Evon model answered instead. */
  backup?: "gnani-evon";
}

/**
 * Prune headers for each call. The person's own words only reach the AI in the extract step,
 * so that is where Shield works: block prompt injection, and add a secret canary to the
 * instructions so a reply that leaks them ("repeat everything above") is refused.
 * Every call is tagged with its feature.
 */
export function pruneHeaders(step: PruneReceipt["step"], noCache = false): Record<string, string> {
  const h: Record<string, string> = { "X-Prune-Feature-Id": FEATURE[step] };
  if (step === "extract") {
    h["X-Prune-Injection"] = "block";
    h["X-Prune-Shield-Canary"] = "true";
    h["X-Prune-Shield-Canary-Block"] = "true";
  }
  if (noCache) h["X-Prune-Cache"] = "off";
  return h;
}

/** Feature tags, so Prune's dashboard and receipts group spend by what the app was doing. */
export const FEATURE: Record<PruneReceipt["step"], string> = {
  extract: "extract-facts",
  reply: "write-reply",
};

/**
 * Thrown when Prune Shield blocks a call (HTTP 403 with X-Prune-Shield-Code, e.g.
 * "prompt_injection"). It is not a rate limit, so we don't fall through to the next model.
 */
export class ShieldBlocked extends Error {
  constructor(public code: string, public receipt: PruneReceipt) {
    super(`Prune Shield blocked the request: ${code}`);
  }
}

/** Refusals caused by the message itself; other Shield codes (e.g. model_blocked) are setup errors. */
const MESSAGE_REFUSALS = new Set(["prompt_injection", "canary_leak", "refused"]);

export function shieldCode(err: unknown): string | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const e = err as { status?: number; headers?: Headers; error?: { code?: string } };
  if (e.status !== 403) return undefined;
  // A 403 without Prune's code still means the request was refused before reaching the model
  // (e.g. by the firewall in front of the gateway), so it is treated as a block too.
  return e.headers?.get?.("x-prune-shield-code") ?? e.error?.code ?? "refused";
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
    timeout: 25_000,
    // No SDK retries: on a rate limit we move to the next model instead of waiting.
    maxRetries: 0,
  });
  return client;
}
/**
 * Models to try, in order. Each Gemini model has its own free-tier quota, so when Google
 * rate-limits one (HTTP 429) the next one usually still works. PRUNE_MODEL, if set, goes first.
 */
export function modelChain(): string[] {
  const preferred = process.env.PRUNE_MODEL?.trim();
  const chain = ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-3.5-flash"];
  return preferred ? [preferred, ...chain.filter((m) => m !== preferred)] : chain;
}

/**
 * Errors worth trying the next model for: a rate limit (429), a gateway or provider hiccup
 * (5xx), or no HTTP status at all (timeout, dropped connection).
 */
export function isTransient(err: unknown) {
  if (typeof err !== "object" || err === null) return false;
  const status = (err as { status?: number }).status;
  return status === undefined || status === 429 || status >= 500;
}

async function chat(
  step: PruneReceipt["step"],
  system: string,
  user: string,
  json: boolean,
  maxTokens: number,
  opts: { noCache?: boolean } = {},
) {
  const started = Date.now();
  const headers = pruneHeaders(step, opts.noCache);
  const guard = step === "extract" ? ("block" as const) : undefined;
  let res: unknown;
  let lastErr: unknown;
  for (const model of modelChain()) {
    // Don't start another model once 20 s have gone; the caller falls back instead.
    if (lastErr !== undefined && Date.now() - started > 20_000) break;
    try {
      res = await getClient().chat.completions.create({
        model,
        temperature: 0,
        max_tokens: maxTokens,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        ...(json ? { response_format: { type: "json_object" as const } } : {}),
      }, { headers });
      break;
    } catch (err) {
      const code = shieldCode(err);
      if (code && MESSAGE_REFUSALS.has(code)) {
        throw new ShieldBlocked(code, {
          step, feature: FEATURE[step], injection_guard: guard, shield_blocked: code,
          latency_ms: Date.now() - started,
        });
      }
      lastErr = err;
      if (!isTransient(err)) throw err;
      const status = (err as { status?: number }).status ?? "no status";
      console.warn(`${model} failed (${status}), trying the next model`);
    }
  }
  if (res === undefined) throw lastErr;
  // Prune adds its receipt as an extra field on the response.
  const raw = res as unknown as GatewayResponse;
  const meta = raw.prune_metadata ?? {};
  // Check Prune's signature on the receipt exactly as Prune sent it, before anything is added.
  const signature_verified = verifyReceipt(meta as Record<string, unknown>);
  const receipt: PruneReceipt = {
    ...meta,
    signature_verified,
    // Prune's own fields stay exactly as signed (routed_model is empty when Prune didn't reroute),
    // so the receipt still verifies anywhere. The model that answered goes in its own field.
    served_model: meta.routed_model ?? raw.modelVersion ?? raw.model,
    step,
    feature: FEATURE[step],
    injection_guard: guard,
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

/**
 * Run an extraction call. Gemini's thinking counts against max_tokens and can leave the answer
 * empty; the gateway may then cache that empty answer. If we get nothing usable back, ask once
 * more with the cache bypassed.
 */
async function extractCall(system: string, user: string) {
  let { text, receipt } = await chat("extract", system, user, true, 4096);
  let parsed = parseJsonObject(text);
  if (!parsed || typeof parsed !== "object" || Object.keys(parsed).length === 0) {
    ({ text, receipt } = await chat("extract", system, user, true, 4096, { noCache: true }));
    parsed = parseJsonObject(text);
  }
  return { parsed, receipt };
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
  const { parsed, receipt } = await extractCall(system, user);
  return { profile: cleanProfile(parsed), receipt };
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
  const { parsed, receipt } = await extractCall(system, JSON.stringify({ already_known: known, message: utterance }));
  return { profile: fillPairedAnswer(cleanProfile(parsed), lastQuestion), receipt };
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
  opts: { skipPrune?: boolean } = {},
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
    // Nothing fits and there is nothing left to ask: say so plainly and point to where else to look.
    no_match: allEligible.length === 0 && likely.length === 0 && !followUp,
    schemes_checked: results.length,
  };

  if (isMock()) return { text: mockReply(language, facts), receipt: mockReceipt("reply") };

  const system = `You are Yojana Vaani (योजना वाणी in Hindi, ଯୋଜନା ବାଣୀ in Odia), a warm helper who tells people in Odisha which government schemes they can get.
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
If "no_match" is true: kindly and plainly say that none of the "schemes_checked" schemes we check fits right now (say the number). Do not invent any other scheme. Suggest the government website myScheme, which lists many more schemes (in English write myscheme.gov.in; in Hindi or Odia write the name in that script, माईस्कीम / ମାଇସ୍କିମ୍, without the web address, because the link is shown on screen), or the nearest Common Service Centre or block office, where staff can check other schemes. Keep it hopeful, not apologetic.
Otherwise, if there is nothing new, nothing likely and no question, briefly say the schemes shown on screen are the ones that match, and suggest the block office or a Common Service Centre to apply.`;
  try {
    // Prune already failed on this turn: go straight to the backup instead of waiting again.
    if (opts.skipPrune) throw new Error("Prune unreachable on this turn");
    let { text, receipt } = await chat("reply", system, JSON.stringify(facts), false, 2048);
    if (!text.trim()) ({ text, receipt } = await chat("reply", system, JSON.stringify(facts), false, 2048, { noCache: true }));
    // Fast models sometimes write Hindi/Odia in English letters. Check the script and retry
    // up to twice; the second retry is worded differently so the gateway cache can't return
    // the same reply. Keep whichever attempt has the fewest English letters.
    for (let attempt = 1; attempt <= 2 && !inRightScript(text, language); attempt++) {
      const retry = await chat(
        "reply",
        `${system}\nIMPORTANT (attempt ${attempt + 1}): the previous answer contained English (Latin) letters. Write the entire reply in ${SCRIPT_NAME[language]} script only, scheme names included.`,
        JSON.stringify(facts),
        false,
        2048,
      );
      if (!text || latinShare(retry.text, language) < latinShare(text, language)) ({ text, receipt } = retry);
    }
    const clean = fixScript(text.trim(), language);
    return { text: firstTurn ? clean : stripGreeting(clean), receipt };
  } catch (err) {
    // Evon's Odia replies weren't good enough in testing, so Odia goes to the fixed offline reply.
    if (!evonEnabled() || language === "or") throw err;
    console.warn("reply via Prune failed, trying Gnani Evon:", (err instanceof Error ? err.message : String(err)).slice(0, 120));
    const started = Date.now();
    const { text, model } = await evonChat(system, JSON.stringify(facts), { maxTokens: 500 });
    // Evon sometimes answers with a generic "how can I help?" that names nothing. Then the
    // fixed offline reply, which always lists the right schemes, is the better answer.
    if (!text.trim() || !namesTheFacts(text, facts)) throw err;
    const clean = fixScript(text.trim(), language);
    const receipt: PruneReceipt = { step: "reply", backup: "gnani-evon", served_model: model, latency_ms: Date.now() - started };
    return { text: firstTurn ? clean : stripGreeting(clean), receipt };
  }
}

/**
 * Does a backup reply actually use the facts? When there are schemes to tell, it must repeat at
 * least one of their amounts (₹6,000, ₹2 lakh...). Turns with nothing to tell pass.
 */
export function namesTheFacts(
  text: string,
  facts: { newly_eligible: Array<{ benefit: string }>; likely_if_condition_met: Array<{ benefit: string }> },
): boolean {
  const benefits = [...facts.newly_eligible, ...facts.likely_if_condition_met].map((s) => s.benefit);
  if (benefits.length === 0) return true;
  const digits = (t: string) =>
    t.replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966))
      .replace(/[\u0B66-\u0B6F]/g, (d) => String(d.charCodeAt(0) - 0x0B66))
      .replace(/(\d),(?=\d)/g, "$1");
  const amounts = benefits.flatMap((b) => digits(b).match(/₹\s?\d+(?:\.\d+)?/g) ?? []).map((a) => a.replace(/₹\s?/, ""));
  if (amounts.length === 0) return true;
  const reply = digits(text);
  return amounts.some((a) => new RegExp(`(^|[^\\d.])${a.replace(".", "\\.")}(?![\\d])`).test(reply));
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
  const greeting = /^(?:नमस्ते|नमस्कार|प्रणाम|ନମସ୍କାର|hello|hi|namaste)/i;
  if (!greeting.test(text)) return text;
  // The first sentence ends at । ! ? or a full stop followed by a space; "₹1.2" is not an end.
  const first = text.match(/^(?:[^।!?.]|\.(?=\S))*(?:[।!?]|\.(?=\s|$))\s*/);
  // A short first sentence is only a greeting ("Hello, I am Yojana Vaani."): drop it. A long one
  // carries content ("Namaskar, you can get ₹1.2 lakh…"): drop only the greeting word.
  const rest = first && first[0].length <= 45
    ? text.slice(first[0].length)
    : text.replace(greeting, "").replace(/^[\s,!।.]+/, "");
  return rest.trim() || text;
}

// ---------- Mock mode: lets the whole app run before the keys are set up. ----------

function mockReceipt(step: PruneReceipt["step"]): PruneReceipt {
  return { step, mock: true, latency_ms: 0, feature: FEATURE[step] };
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
  facts: { newly_eligible: { name: string }[]; likely_if_condition_met: { name: string }[]; next_question: string | null; no_match: boolean },
) {
  if (facts.no_match) {
    return language === "hi"
      ? "अभी हमारी जाँची गई योजनाओं में से कोई आप पर लागू नहीं होती। myscheme.gov.in या नज़दीकी कॉमन सर्विस सेंटर पर और योजनाएँ देखें।"
      : "[demo mode] None of the schemes we check fits you right now. Try myscheme.gov.in or your nearest Common Service Centre.";
  }
  const names = [...facts.newly_eligible, ...facts.likely_if_condition_met].map((e) => e.name).join(", ");
  if (language === "hi") {
    const a = names ? `आप इन योजनाओं के लिए पात्र लगते हैं: ${names}.` : "";
    return facts.next_question ? `${a} एक सवाल: ${facts.next_question}` : a;
  }
  const a = names ? `You look eligible for: ${names}.` : "";
  return `[demo mode] ${facts.next_question ? `${a} One question: ${facts.next_question}` : a}`;
}

// ---------------------------------------------------------------------------------------------
// Offline fallback: used when Prune can't be reached at all, so the person still gets an answer.
// Facts are picked out with simple keyword matching and the rules engine decides as usual.

/** Pull out what simple keyword matching can find, without any AI call. */
export function offlineExtract(utterance: string, lastQuestion?: ProfileField): Profile {
  return lastQuestion ? mockAnswer(utterance, lastQuestion) : mockExtract(utterance);
}

const OFFLINE_TEXT: Record<Language, { found: (names: string) => string; none: string }> = {
  en: {
    found: (n) => `I'm having trouble reaching the AI right now, so this is a quick check. You look eligible for: ${n}. Tell me more about yourself to check other schemes.`,
    none: "I'm having trouble reaching the AI right now, so this is a quick check, and no scheme matches yet. Please tell me your age, your work and whether you have land.",
  },
  hi: {
    found: (n) => `अभी AI से जुड़ने में दिक्कत है, इसलिए यह एक छोटी जाँच है। आप इन योजनाओं के पात्र लगते हैं: ${n}। दूसरी योजनाएँ देखने के लिए अपने बारे में और बताइए।`,
    none: "अभी AI से जुड़ने में दिक्कत है, इसलिए यह एक छोटी जाँच है और अभी कोई योजना नहीं मिली। कृपया अपनी उम्र, काम और ज़मीन के बारे में बताइए।",
  },
  or: {
    found: (n) => `ବର୍ତ୍ତମାନ AI ସହ ଯୋଗାଯୋଗ କରିବାରେ ଅସୁବିଧା ହେଉଛି, ତେଣୁ ଏହା ଏକ ଛୋଟ ଯାଞ୍ଚ। ଆପଣ ଏହି ଯୋଜନାଗୁଡ଼ିକ ପାଇଁ ଯୋଗ୍ୟ ଲାଗୁଛନ୍ତି: ${n}। ଅନ୍ୟ ଯୋଜନା ଦେଖିବା ପାଇଁ ଆପଣଙ୍କ ବିଷୟରେ ଆହୁରି କୁହନ୍ତୁ।`,
    none: "ବର୍ତ୍ତମାନ AI ସହ ଯୋଗାଯୋଗ କରିବାରେ ଅସୁବିଧା ହେଉଛି, ତେଣୁ ଏହା ଏକ ଛୋଟ ଯାଞ୍ଚ ଏବଂ ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ଯୋଜନା ମିଳିଲା ନାହିଁ। ଦୟାକରି ଆପଣଙ୍କ ବୟସ, କାମ ଏବଂ ଜମି ବିଷୟରେ କୁହନ୍ତୁ।",
  },
};

/** A short, fixed reply in the person's language, built from the rules engine's results. */
export function offlineReply(language: Language, results: SchemeResult[]): { text: string; receipt: PruneReceipt } {
  const names = results.filter((r) => r.status === "eligible").slice(0, 4).map((r) => r.scheme.name).join(", ");
  const t = OFFLINE_TEXT[language];
  return { text: names ? t.found(names) : t.none, receipt: { step: "reply", fallback: true, latency_ms: 0 } };
}
