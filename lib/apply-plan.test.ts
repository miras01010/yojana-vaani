import { describe, expect, it } from "vitest";
import { buildPlan, planSpeech, planText } from "./apply-plan";
import { SCHEMES } from "./schemes";

const pick = (...ids: string[]) => SCHEMES.filter((s) => ids.includes(s.id));

describe("application plan", () => {
  const farmer = pick("pm-kisan", "cm-kisan", "kcc", "pmfby", "gjay");

  it("merges documents across schemes and sorts the most needed first", () => {
    const plan = buildPlan(farmer, "en");
    expect(plan.docs[0].key).toBe("aadhaar");
    expect(plan.docs[0].schemes).toHaveLength(5);
    expect(plan.docs.filter((d) => d.key === "land")).toHaveLength(1);
  });

  it("every document of every scheme maps to a known kind", () => {
    const plan = buildPlan(SCHEMES, "en");
    const unknown = plan.docs.filter((d) => d.label === d.key || /[A-Z]/.test(d.key));
    expect(unknown.map((d) => d.label)).toEqual([]);
  });

  it("groups schemes by place in a fixed order", () => {
    const plan = buildPlan(farmer, "en");
    expect(plan.places.map((p) => p.key)).toEqual(["csc", "block", "bank"]);
    expect(plan.places[0].schemes.map((s) => s.id)).toEqual(["pm-kisan", "gjay", "pmfby"]);
  });

  it("is written in the chosen language", () => {
    const plan = buildPlan(farmer, "or");
    expect(plan.docs[0].label).toBe("ଆଧାର କାର୍ଡ");
    expect(planText(plan, "or")).toContain("ଆପଣଙ୍କ ଆବେଦନ ଯୋଜନା");
  });

  it("keeps the spoken version under the voice limit", () => {
    for (const lang of ["en", "hi", "or"] as const) {
      const text = planSpeech(buildPlan(SCHEMES, lang), lang);
      expect(text.length).toBeGreaterThan(50);
      expect(text.length).toBeLessThanOrEqual(800);
    }
  });
});
