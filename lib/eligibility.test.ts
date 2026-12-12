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

import { fillPairedAnswer } from "./llm";

describe("combined government job / income tax question", () => {
  it("a 'no' answers both", () => {
    expect(fillPairedAnswer({ govt_employee: false }, "govt_employee")).toEqual({ govt_employee: false, income_tax_payer: false });
  });
  it("a 'yes' to one does not change the other", () => {
    expect(fillPairedAnswer({ govt_employee: true }, "govt_employee")).toEqual({ govt_employee: true });
  });
  it("does nothing for other questions", () => {
    expect(fillPairedAnswer({ govt_employee: false }, "age")).toEqual({ govt_employee: false });
  });
});

describe("open conditions", () => {
  it("names only the still-open part of an either/or rule", () => {
    const r = checkAll({ odisha_resident: true, age: 45, has_ration_card: true, govt_employee: false }).find(
      (x) => x.scheme.id === "madhu-babu",
    )!;
    const open = r.checks.find((c) => c.status === "unknown")!.openConditions;
    expect(open).toEqual(["Widow", "Disability of 40% or more"]);
  });
});

import { stripGreeting } from "./llm";

describe("conversation polish", () => {
  it("a man is never asked about being a widow", () => {
    const r = checkAll({ odisha_resident: true, gender: "male", age: 45, has_ration_card: true, govt_employee: false }).find(
      (x) => x.scheme.id === "madhu-babu",
    )!;
    expect(r.checks.flatMap((c) => c.openConditions)).toEqual(["Disability of 40% or more"]);
  });
  it("strips a repeated greeting", () => {
    expect(stripGreeting("नमस्ते। आपको पीएम किसान मिलेगा।")).toBe("आपको पीएम किसान मिलेगा।");
    expect(stripGreeting("Hello there! You can get PM-KISAN.")).toBe("You can get PM-KISAN.");
    expect(stripGreeting("आपको पीएम किसान मिलेगा।")).toBe("आपको पीएम किसान मिलेगा।");
  });
});

import { fixScript } from "./llm";

describe("fixScript", () => {
  it("turns stray Gurmukhi letters in Hindi into Devanagari", () => {
    expect(fixScript("पा ਸਕते हैं", "hi")).toBe("पा सकते हैं");
  });
  it("leaves other languages alone", () => {
    expect(fixScript("ਸਕ", "or")).toBe("ਸਕ");
  });
});

import { inRightScript } from "./llm";

describe("inRightScript", () => {
  it("rejects Odia written in English letters", () => {
    expect(inRightScript("apnanku PM-KISAN yojana re barsaku ₹6,000 miliba", "or")).toBe(false);
  });
  it("rejects Hindi that mixes in English scheme names", () => {
    expect(inRightScript("आप Madhu Babu Pension Yojana पा सकते हैं, अगर आपकी विकलांगता 40% है।", "hi")).toBe(false);
  });
  it("accepts a reply fully in Odia script", () => {
    expect(inRightScript("ଆପଣଙ୍କୁ ପିଏମ କିସାନ ଯୋଜନାରେ ବର୍ଷକୁ ₹6,000 ମିଳିବ", "or")).toBe(true);
  });
  it("always accepts English", () => {
    expect(inRightScript("You can get PM-KISAN", "en")).toBe(true);
  });
});
