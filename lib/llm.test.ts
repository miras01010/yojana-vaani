import { describe, expect, it } from "vitest";
import { checkAll } from "./eligibility";
import { FEATURE, isTransient, offlineExtract, offlineReply, shieldCode } from "./llm";

describe("Prune Shield detection", () => {
  it("reads the block code from the X-Prune-Shield-Code header on a 403", () => {
    const err = { status: 403, headers: new Headers({ "X-Prune-Shield-Code": "prompt_injection" }) };
    expect(shieldCode(err)).toBe("prompt_injection");
  });

  it("falls back to the code in the error body", () => {
    expect(shieldCode({ status: 403, headers: new Headers(), error: { code: "prompt_injection" } })).toBe("prompt_injection");
  });

  it("treats a bare 403 from in front of the gateway as a refusal", () => {
    expect(shieldCode({ status: 403, headers: new Headers() })).toBe("refused");
  });

  it("does not treat a rate limit or other errors as a Shield block", () => {
    expect(shieldCode({ status: 429, headers: new Headers({ "X-Prune-Shield-Code": "rate_limit" }) })).toBeUndefined();
    expect(shieldCode(new Error("network down"))).toBeUndefined();
    expect(shieldCode(null)).toBeUndefined();
  });

  it("tags each step with its own feature id", () => {
    expect(FEATURE).toEqual({ extract: "extract-facts", reply: "write-reply" });
  });
});

describe("when Prune can't be reached", () => {
  it("tries the next model on rate limits, 5xx errors and timeouts, but not on other errors", () => {
    expect(isTransient({ status: 429 })).toBe(true);
    expect(isTransient({ status: 503 })).toBe(true);
    expect(isTransient(new Error("timed out"))).toBe(true);
    expect(isTransient({ status: 400 })).toBe(false);
    expect(isTransient({ status: 403 })).toBe(false);
  });

  it("still finds schemes offline and answers in the person's language", () => {
    const profile = offlineExtract("I am a farmer, 45 years old, with 2 acres of land");
    const results = checkAll(profile);
    for (const lang of ["en", "hi", "or"] as const) {
      const r = offlineReply(lang, results);
      expect(r.receipt.fallback).toBe(true);
      expect(r.text.length).toBeGreaterThan(20);
    }
    expect(offlineReply("or", results).text).toMatch(/[\u0B00-\u0B7F]/); // Odia script
    expect(offlineReply("hi", results).text).toMatch(/[\u0900-\u097F]/); // Devanagari
  });
});

describe("pruneHeaders", () => {
  it("guards the step that sees the person's words: injection block and canary", async () => {
    const { pruneHeaders } = await import("./llm");
    expect(pruneHeaders("extract")).toEqual({
      "X-Prune-Feature-Id": "extract-facts",
      "X-Prune-Injection": "block",
      "X-Prune-Shield-Canary": "true",
      "X-Prune-Shield-Canary-Block": "true",
    });
    expect(pruneHeaders("reply", true)).toEqual({ "X-Prune-Feature-Id": "write-reply", "X-Prune-Cache": "off" });
  });

  it("a canary leak is treated as a refusal of the message", () => {
    const err = Object.assign(new Error("x"), { status: 403, headers: new Headers({ "x-prune-shield-code": "canary_leak" }) });
    expect(shieldCode(err)).toBe("canary_leak");
  });
});

describe("namesTheFacts (checks a backup reply before it is used)", () => {
  const facts = (benefits: string[]) => ({ newly_eligible: benefits.map((benefit) => ({ benefit })), likely_if_condition_met: [] });
  it("rejects a generic reply that names no scheme amount", async () => {
    const { namesTheFacts } = await import("./llm");
    const f = facts(["₹6,000 a year in three instalments", "Cashless hospital treatment up to ₹5 lakh per family a year"]);
    expect(namesTheFacts("नमस्ते, मैं योजना वाणी हूँ। मैं आपकी मदद करने के लिए यहाँ हूँ।", f)).toBe(false);
  });
  it("accepts a reply that repeats an amount, in any digits or with commas dropped", async () => {
    const { namesTheFacts } = await import("./llm");
    const f = facts(["₹6,000 a year in three instalments", "About ₹1.2 lakh to build a pucca house"]);
    expect(namesTheFacts("पीएम किसान में साल के ₹6,000 मिलते हैं।", f)).toBe(true);
    expect(namesTheFacts("पीएम किसान में साल के ६००० रुपये मिलते हैं।", f)).toBe(true);
    expect(namesTheFacts("You can get about ₹1.2 lakh for a house.", f)).toBe(true);
    expect(namesTheFacts("You can get ₹12 for a house.", f)).toBe(false);
  });
  it("lets through turns with nothing to tell, or schemes without a rupee amount", async () => {
    const { namesTheFacts } = await import("./llm");
    expect(namesTheFacts("What work do you do?", facts([]))).toBe(true);
    expect(namesTheFacts("You can get an e-Shram card.", facts(["Access to welfare schemes for unorganised workers"]))).toBe(true);
  });
});
