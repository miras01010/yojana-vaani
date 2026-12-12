// POST /api/chat
// One turn of the conversation: mask personal data → AI extracts details → rules engine
// decides eligibility → AI explains the result in the chosen language.

import { z } from "zod";
import { checkAll, nextQuestion, normalize } from "@/lib/eligibility";
import { extractAnswer, isMock, offlineExtract, offlineReply, ShieldBlocked, writeReply, type PruneReceipt } from "@/lib/llm";
import { maskPII } from "@/lib/privacy";
import { cleanProfile, ProfileSchema } from "@/lib/profile";
import { rateLimit } from "@/lib/rate-limit";
import type { Language, Profile, ProfileField, SchemeResult } from "@/lib/types";

const Body = z.object({
  text: z.string().trim().min(1).max(600),
  language: z.enum(["en", "hi", "or"]),
  profile: z.unknown().optional(),
  lastQuestion: z.enum(Object.keys(ProfileSchema.shape) as [ProfileField, ...ProfileField[]]).optional(),
  questionsAsked: z.number().int().min(0).max(50).optional(),
  alreadyTold: z.array(z.string().max(40)).max(50).optional(), // scheme ids already announced
});

/** Said when Prune Shield blocks a message as a prompt-injection attempt. */
const BLOCKED_REPLY: Record<Language, string> = {
  en: "That message looked like an instruction to the AI rather than something about you, so I didn't pass it on. Please just tell me about yourself: your age, your work and your family.",
  hi: "यह संदेश आपके बारे में जानकारी के बजाय AI के लिए एक निर्देश जैसा लगा, इसलिए मैंने इसे आगे नहीं भेजा। कृपया अपने बारे में बताइए: आपकी उम्र, काम और परिवार।",
  or: "ଏହି ବାର୍ତ୍ତାଟି ଆପଣଙ୍କ ବିଷୟରେ ସୂଚନା ବଦଳରେ AI ପାଇଁ ଏକ ନିର୍ଦ୍ଦେଶ ପରି ଲାଗିଲା, ତେଣୁ ମୁଁ ଏହାକୁ ଆଗକୁ ପଠାଇଲି ନାହିଁ। ଦୟାକରି ଆପଣଙ୍କ ବିଷୟରେ କୁହନ୍ତୁ: ଆପଣଙ୍କ ବୟସ, କାମ ଏବଂ ପରିବାର।",
};

function toCards(results: SchemeResult[]) {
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

/** After this many follow-up questions, stop asking and just summarise. */
const MAX_QUESTIONS = 4;

// Prune retries and the Evon backup can take a while when something is wrong; give the route room.
export const maxDuration = 60;

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(ip)) {
    return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  }

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const known = cleanProfile(body.profile);
  const { text: safeText, masked } = maskPII(body.text);

  // Step 1: pull out facts. Gemini through Prune, or keyword matching if Prune is unreachable.
  // (Gnani's Evon isn't used here: in testing it invented facts, which is worse than missing one.)
  let extracted: { profile: Profile; receipt: PruneReceipt };
  try {
    extracted = await extractAnswer(safeText, known, body.lastQuestion);
  } catch (err) {
    if (err instanceof ShieldBlocked) {
      // Prune refused the message (e.g. a prompt-injection attempt). Nothing reached any model.
      // Keep what we already knew and ask the person to just talk about themselves.
      return Response.json({
        reply: BLOCKED_REPLY[body.language],
        profile: known,
        followUp: null,
        // Nothing known yet means nothing to show, rather than 21 "need more information" cards.
        results: Object.keys(known).length ? toCards(checkAll(known)) : [],
        privacy: { maskedLocally: masked },
        receipts: [err.receipt],
        blocked: err.code,
        mock: false,
      });
    }
    // Log the detail on the server, never send it (it may include provider details) to the browser.
    console.error("extract failed, using keyword matching:", (err instanceof Error ? err.message : String(err)).slice(0, 200));
    extracted = { profile: offlineExtract(safeText, body.lastQuestion), receipt: { step: "extract", fallback: true, latency_ms: 0 } };
  }

  // Step 2: the rules engine decides. No AI involved.
  // normalize() fills what follows from the facts (a widow is a woman), so it isn't asked again.
  const profile = normalize({ ...known, ...extracted.profile });
  const results = checkAll(profile);
  const offline = extracted.receipt.fallback === true;
  const asked = body.questionsAsked ?? 0;
  const followUp = asked < MAX_QUESTIONS ? nextQuestion(results) : undefined;
  const firstTurn = Object.keys(known).length === 0 && asked === 0;

  // Step 3: explain. Gemini through Prune, then Gnani Evon (English and Hindi), then a fixed reply.
  let reply: { text: string; receipt: PruneReceipt };
  try {
    reply = await writeReply(body.language, results, followUp, firstTurn, body.alreadyTold, profile.gender, { skipPrune: offline });
  } catch (err) {
    console.error("reply failed, using the fixed reply:", (err instanceof Error ? err.message : String(err)).slice(0, 200));
    reply = offlineReply(body.language, results);
  }
  const fixedReply = reply.receipt.fallback === true;

  return Response.json({
    reply: reply.text,
    profile,
    // The fixed reply doesn't ask the follow-up question, so don't wait for an answer to it.
    followUp: fixedReply ? null : (followUp ?? null),
    results: Object.keys(profile).length ? toCards(results) : [],
    privacy: { maskedLocally: masked },
    receipts: [extracted.receipt, reply.receipt],
    ...(offline || fixedReply ? { fallback: true } : {}),
    mock: isMock(),
  });
}
