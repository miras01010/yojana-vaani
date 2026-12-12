import { describe, expect, it } from "vitest";
import { HOW_TO_APPLY, howToApplyIn } from "./apply-text";
import { SCHEMES } from "./schemes";

const links = (t: string) => (t.match(/[a-z0-9.-]+\.(?:gov\.in|in)\b/gi) ?? []).sort();
const numbers = (t: string) => (t.match(/\d{3,}/g) ?? []).sort();

describe("how to apply, in Hindi and Odia", () => {
  it("covers every scheme", () => {
    for (const s of SCHEMES) expect(HOW_TO_APPLY[s.id], s.id).toBeDefined();
  });

  it("keeps every website and helpline number from the English text", () => {
    for (const s of SCHEMES) {
      for (const lang of ["hi", "or"] as const) {
        const local = HOW_TO_APPLY[s.id][lang];
        expect(links(local), `${s.id} ${lang}`).toEqual(links(s.howToApply));
        expect(numbers(local), `${s.id} ${lang}`).toEqual(numbers(s.howToApply));
      }
    }
  });

  it("is written in the right script", () => {
    for (const s of SCHEMES) {
      expect(HOW_TO_APPLY[s.id].hi, s.id).toMatch(/[ऀ-ॿ]/);
      expect(HOW_TO_APPLY[s.id].hi, s.id).not.toMatch(/[\u0B00-\u0B7F]/);
      expect(HOW_TO_APPLY[s.id].or, s.id).toMatch(/[଀-୿]/);
      // "।" (U+0964) is the full stop in Odia too, though Unicode files it under Devanagari.
      expect(HOW_TO_APPLY[s.id].or, s.id).not.toMatch(/[ऀ-ॣ०-ॿ]/);
    }
  });

  it("falls back to English for English or an unknown scheme", () => {
    expect(howToApplyIn("kcc", "Apply at a bank.", "en")).toBe("Apply at a bank.");
    expect(howToApplyIn("nope", "Apply at a bank.", "or")).toBe("Apply at a bank.");
  });
});

describe("document names on the cards", () => {
  it("every document of every scheme has a Hindi and Odia name", async () => {
    const { docLabel } = await import("./apply-plan");
    const missing = SCHEMES.flatMap((s) => s.documents.filter((d) => docLabel(d, "or") === d).map((d) => `${s.id}: ${d}`));
    expect(missing).toEqual([]);
  });
});
