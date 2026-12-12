// POST /api/tts  { text, language } → audio/wav from Gnani.
// Returns 501 when Gnani can't speak this language, so the browser uses its own voice instead.

import { z } from "zod";
import { gnaniCanSpeak, synthesize } from "@/lib/gnani";
import { rateLimit } from "@/lib/rate-limit";

const Body = z.object({ text: z.string().trim().min(1).max(800), language: z.enum(["en", "hi", "or"]) });

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`tts:${ip}`)) return Response.json({ error: "Too many requests." }, { status: 429 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const { text, language } = parsed.data;

  if (!gnaniCanSpeak(language)) return Response.json({ error: "Not available for this language." }, { status: 501 });

  try {
    const audio = await synthesize(text, language);
    return new Response(audio, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("tts failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Voice is not available right now." }, { status: 502 });
  }
}
