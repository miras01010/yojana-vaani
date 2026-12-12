import { beforeAll, describe, expect, it, vi } from "vitest";

// Point the app at a gateway address where nothing is listening, to simulate Prune being down.
beforeAll(() => {
  vi.stubEnv("PRUNE_API_KEY", "test-key");
  vi.stubEnv("PRUNE_BASE_URL", "http://127.0.0.1:9/v1");
  vi.stubEnv("MOCK_LLM", "0");
});

async function ask(text: string, language: "en" | "hi" | "or") {
  const { POST } = await import("./route");
  const req = new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `test-${language}` },
    body: JSON.stringify({ text, language }),
  });
  const res = await POST(req);
  return { status: res.status, body: await res.json() };
}

describe("/api/chat when Prune is unreachable", () => {
  it("answers offline instead of failing, with schemes from the rules engine", async () => {
    const { status, body } = await ask("I am a farmer, 45 years old, with 2 acres of land", "en");
    expect(status).toBe(200);
    expect(body.fallback).toBe(true);
    expect(body.results.some((r: { status: string }) => r.status === "eligible")).toBe(true);
    expect(body.reply).toMatch(/quick check/);
  });

  it("answers offline in Odia too", async () => {
    const { status, body } = await ask("ମୁଁ ଜଣେ ଚାଷୀ, ମୋର ବୟସ ୫୦ ବର୍ଷ", "or");
    expect(status).toBe(200);
    expect(body.reply).toMatch(/[଀-୿]/);
  });
});
