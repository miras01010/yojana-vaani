// POST /api/reply  { profile, language } → the same answer again in another language,
// or the answer for a saved result being reopened (withCards: true also returns the scheme cards).
// No extraction step: the profile is already known, so this is one short AI call.

import { z } from "zod";
import { checkAll, nextQuestion } from "@/lib/eligibility";
import { offlineReply, writeReply } from "@/lib/llm";
import { cleanProfile } from "@/lib/profile";
import { toCards } from "@/lib/cards";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({
  profile: z.unknown(),
  language: z.enum(["en", "hi", "or"]),
  askAgain: z.boolean().optional(), // false once the question limit is reached
  withCards: z.boolean().optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(ip)) return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });

  const profile = cleanProfile(parsed.data.profile);
  const results = checkAll(profile);
  const cards = parsed.data.withCards ? { results: Object.keys(profile).length ? toCards(results) : [], profile } : {};
  try {
    const followUp = parsed.data.askAgain === false ? undefined : nextQuestion(results);
    const reply = await writeReply(parsed.data.language, results, followUp, false, [], profile.gender);
    return Response.json({ reply: reply.text, followUp: followUp ?? null, receipts: [reply.receipt], ...cards });
  } catch (err) {
    console.error("reply failed, answering offline:", (err instanceof Error ? err.message : String(err)).slice(0, 200));
    const reply = offlineReply(parsed.data.language, results);
    return Response.json({ reply: reply.text, followUp: null, receipts: [reply.receipt], fallback: true, ...cards });
  }
}
