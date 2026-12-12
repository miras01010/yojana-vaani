// POST /api/chat
// One turn of the conversation: mask personal data → AI extracts details → rules engine
// decides eligibility → AI explains the result in the chosen language.

import { z } from "zod";
import { checkAll, nextQuestion } from "@/lib/eligibility";
import { extractAnswer, isMock, writeReply, type PruneReceipt } from "@/lib/llm";
import { maskPII } from "@/lib/privacy";
import { cleanProfile, ProfileSchema } from "@/lib/profile";
import { rateLimit } from "@/lib/rate-limit";
import type { ProfileField } from "@/lib/types";

const Body = z.object({
  text: z.string().trim().min(1).max(600),
  language: z.enum(["en", "hi", "or"]),
  profile: z.unknown().optional(),
  lastQuestion: z.enum(Object.keys(ProfileSchema.shape) as [ProfileField, ...ProfileField[]]).optional(),
  questionsAsked: z.number().int().min(0).max(50).optional(),
  alreadyTold: z.array(z.string().max(40)).max(50).optional(), // scheme ids already announced
});

/** After this many follow-up questions, stop asking and just summarise. */
const MAX_QUESTIONS = 4;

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

  try {
    const extracted = await extractAnswer(safeText, known, body.lastQuestion);
    const profile = { ...known, ...extracted.profile };
    const results = checkAll(profile);
    const asked = body.questionsAsked ?? 0;
    const followUp = asked < MAX_QUESTIONS ? nextQuestion(results) : undefined;
    const firstTurn = Object.keys(known).length === 0 && asked === 0;
    const reply = await writeReply(body.language, results, followUp, firstTurn, body.alreadyTold, profile.gender);

    const receipts: PruneReceipt[] = [extracted.receipt, reply.receipt];
    return Response.json({
      reply: reply.text,
      profile,
      followUp: followUp ?? null,
      results: results.map((r) => ({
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
      })),
      privacy: { maskedLocally: masked },
      receipts,
      mock: isMock(),
    });
  } catch (err) {
    // Log the detail on the server, never send it (it may include provider details) to the browser.
    console.error("chat failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "The assistant is not available right now. Please try again." }, { status: 502 });
  }
}
