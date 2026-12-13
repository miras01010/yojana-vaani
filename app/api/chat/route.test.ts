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

describe("/api/chat when Prune is down but Gnani's Evon is up", () => {
  it("lets Evon write the English or Hindi reply; Odia keeps the fixed reply", async () => {
    vi.stubEnv("GNANI_API_KEY", "test-gnani");
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).startsWith("https://api.vachana.ai/v1/chat/completions")) {
        return new Response(JSON.stringify({ choices: [{ message: { content: "You can get a Kisan Credit Card: crop loans up to ₹2 lakh without security." } }] }), { status: 200 });
      }
      return realFetch(url, init);
    });
    try {
      const en = await ask("I am a farmer, 45 years old, with 2 acres of land", "en");
      expect(en.body.reply).toBe("You can get a Kisan Credit Card: crop loans up to ₹2 lakh without security.");
      expect(en.body.receipts[1].backup).toBe("gnani-evon");

      const or = await ask("ମୁଁ ଜଣେ ଚାଷୀ, ମୋର ବୟସ ୫୦ ବର୍ଷ", "or");
      expect(or.body.receipts[1].fallback).toBe(true);
    } finally {
      vi.unstubAllGlobals();
      vi.stubEnv("GNANI_API_KEY", "");
    }
  });

  it("replaces a generic Evon reply that names no scheme with the fixed reply that lists them", async () => {
    vi.stubEnv("GNANI_API_KEY", "test-gnani");
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).startsWith("https://api.vachana.ai/v1/chat/completions")) {
        return new Response(JSON.stringify({ choices: [{ message: { content: "Hello, I am Yojana Vaani. How can I help you today?" } }] }), { status: 200 });
      }
      return realFetch(url, init);
    });
    try {
      const en = await ask("I am a farmer, 45 years old, with 2 acres of land", "en");
      expect(en.body.receipts[1].fallback).toBe(true);
      expect(en.body.reply).toContain("Kisan Credit Card");
    } finally {
      vi.unstubAllGlobals();
      vi.stubEnv("GNANI_API_KEY", "");
    }
  });
});
