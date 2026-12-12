// Gnani's Evon language model (evon-v3.5), used as the backup reply writer (English and Hindi)
// when Gemini through Prune can't be reached. It is not used to pull facts out of messages:
// in testing it filled in facts nobody stated (caste, house type, converted land units), and
// for eligibility a missing fact (the app asks) is far safer than an invented one. Docs: https://docs.gnani.ai/api/LLM/chat-completions
// Same key as Gnani's speech APIs. Free plan: one request at a time and 100,000 tokens a day,
// which is fine for a backup but too tight to be the main path.

const URL = "https://api.vachana.ai/v1/chat/completions";
const MODEL = "evon-v3.5";

export const evonEnabled = () => Boolean(process.env.GNANI_API_KEY) && process.env.EVON_BACKUP !== "0";

export async function evonChat(system: string, user: string, opts: { json?: boolean; maxTokens: number }) {
  const res = await fetch(URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key-ID": process.env.GNANI_API_KEY! },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0,
      max_tokens: opts.maxTokens,
      reasoning_effort: "none", // thinking is on by default; it only adds delay here
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`Evon ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string | null } }> };
  return { text: data.choices?.[0]?.message?.content ?? "", model: MODEL };
}
