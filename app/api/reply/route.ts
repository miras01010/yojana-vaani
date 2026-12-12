// POST /api/reply  { profile, language } → the same answer again in another language.
// No extraction step: the profile is already known, so this is one short AI call.

import { z } from "zod";
import { checkAll, nextQuestion } from "@/lib/eligibility";
import { writeReply } from "@/lib/llm";
import { cleanProfile } from "@/lib/profile";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({
  profile: z.unknown(),
  language: z.enum(["en", "hi", "or"]),
  askAgain: z.boolean().optional(), // false once the question limit is reached
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(ip)) return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });

  try {
    const profile = cleanProfile(parsed.data.profile);
    const results = checkAll(profile);
    const followUp = parsed.data.askAgain === false ? undefined : nextQuestion(results);
    const reply = await writeReply(parsed.data.language, results, followUp, false, [], profile.gender);
    return Response.json({ reply: reply.text, followUp: followUp ?? null, receipts: [reply.receipt] });
  } catch (err) {
    console.error("reply failed:", (err instanceof Error ? err.message : String(err)).slice(0, 200));
    return Response.json({ error: "The assistant is not available right now." }, { status: 502 });
  }
}
