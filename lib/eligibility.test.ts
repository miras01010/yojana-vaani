import { describe, expect, it } from "vitest";
import { checkAll, nextQuestion } from "./eligibility";
import type { Profile } from "./types";

const statusOf = (profile: Profile, id: string) => checkAll(profile).find((r) => r.scheme.id === id)?.status;

describe("eligibility rules", () => {
  const smallFarmer: Profile = {
    odisha_resident: true,
    occupation: "farmer",
    land_acres: 2,
    income_tax_payer: false,
    govt_employee: false,
  };

  it("small Odisha farmer qualifies for PM-KISAN and CM-KISAN", () => {
    expect(statusOf(smallFarmer, "pm-kisan")).toBe("eligible");
    expect(statusOf(smallFarmer, "cm-kisan")).toBe("eligible");
  });

  it("large landholder is not eligible for CM-KISAN", () => {
    expect(statusOf({ ...smallFarmer, land_acres: 12 }, "cm-kisan")).toBe("not_eligible");
  });

  it("income tax payer is excluded from PM-KISAN", () => {
    expect(statusOf({ ...smallFarmer, income_tax_payer: true }, "pm-kisan")).toBe("not_eligible");
  });

  it("Subhadra accepts a ration card OR low income", () => {
    const woman: Profile = { odisha_resident: true, gender: "female", age: 30, income_tax_payer: false, govt_employee: false };
    expect(statusOf({ ...woman, has_ration_card: true }, "subhadra")).toBe("eligible");
    expect(statusOf({ ...woman, has_ration_card: false, annual_family_income: 200000 }, "subhadra")).toBe("eligible");
    expect(statusOf({ ...woman, has_ration_card: false, annual_family_income: 400000 }, "subhadra")).toBe("not_eligible");
    expect(statusOf(woman, "subhadra")).toBe("maybe");
  });

  it("Subhadra rejects ages 60 and above, and men", () => {
    const base: Profile = { odisha_resident: true, has_ration_card: true, income_tax_payer: false, govt_employee: false };
    expect(statusOf({ ...base, gender: "female", age: 60 }, "subhadra")).toBe("not_eligible");
    expect(statusOf({ ...base, gender: "male", age: 30 }, "subhadra")).toBe("not_eligible");
  });

  it("everyone 70+ gets PM-JAY senior cover regardless of income", () => {
    expect(statusOf({ age: 72, annual_family_income: 2000000 }, "pmjay-70")).toBe("eligible");
    expect(statusOf({ age: 65 }, "pmjay-70")).toBe("not_eligible");
  });

  it("Madhu Babu: widow with ration card qualifies even under 60", () => {
    const widow: Profile = { odisha_resident: true, age: 45, is_widow: true, has_ration_card: true, govt_employee: false };
    expect(statusOf(widow, "madhu-babu")).toBe("eligible");
  });

  it("unknown answers give 'maybe', never 'eligible'", () => {
    expect(statusOf({}, "pm-kisan")).toBe("maybe");
  });

  it("eligible schemes are listed first", () => {
    const results = checkAll(smallFarmer);
    const firstNotEligible = results.findIndex((r) => r.status !== "eligible");
    expect(results.slice(firstNotEligible).every((r) => r.status !== "eligible")).toBe(true);
  });

  it("next question targets the field that settles the most schemes", () => {
    const q = nextQuestion(checkAll({ odisha_resident: true }));
    expect(q).toBeDefined();
    // Age appears in many schemes, so it should be asked early.
    expect(["age", "govt_employee", "income_tax_payer", "gender", "occupation"]).toContain(q);
  });
});
