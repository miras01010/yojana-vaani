// GET /api/config → which services are switched on, so the page can pick fallbacks.
// Never returns keys, only true/false.

import { connection } from "next/server";
import { gnaniEnabled } from "@/lib/gnani";
import { isMock } from "@/lib/llm";
import { sarvamEnabled } from "@/lib/sarvam";

export async function GET() {
  await connection(); // read env at request time, not build time
  return Response.json({ gnani: gnaniEnabled(), sarvam: sarvamEnabled(), mock: isMock() });
}
