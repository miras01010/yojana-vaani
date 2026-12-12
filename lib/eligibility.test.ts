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
    // A decimal point is not the end of the greeting sentence, and content after a greeting is kept.
    expect(stripGreeting("ନମସ୍କାର, ଆପଣ ପକାଘର ପାଇଁ ପ୍ରାୟ ₹1.2 ଲକ୍ଷ ପାଇପାରିବେ। ଆଉ କିଛି?")).toBe("ଆପଣ ପକାଘର ପାଇଁ ପ୍ରାୟ ₹1.2 ଲକ୍ଷ ପାଇପାରିବେ। ଆଉ କିଛି?");
    expect(stripGreeting("Hello, I am Yojana Vaani. You can get ₹1.2 lakh.")).toBe("You can get ₹1.2 lakh.");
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

describe("schemes added on 12 Dec 2026", () => {
  const worker: Profile = { occupation: "landless_labourer", age: 30, annual_family_income: 90000, income_tax_payer: false, govt_employee: false };

  it("farmers get Kisan Credit Card and crop insurance; others do not", () => {
    expect(statusOf({ occupation: "farmer" }, "kcc")).toBe("eligible");
    expect(statusOf({ occupation: "farmer" }, "pmfby")).toBe("eligible");
    expect(statusOf({ occupation: "salaried" }, "kcc")).toBe("not_eligible");
  });

  it("a young low-income worker gets e-Shram and the Shram Yogi pension", () => {
    expect(statusOf(worker, "eshram")).toBe("eligible");
    expect(statusOf(worker, "pm-sym")).toBe("eligible");
  });

  it("Shram Yogi pension stops at age 40 and at ₹15,000 a month", () => {
    expect(statusOf({ ...worker, age: 41 }, "pm-sym")).toBe("not_eligible");
    expect(statusOf({ ...worker, annual_family_income: 200000 }, "pm-sym")).toBe("not_eligible");
  });

  it("e-Shram excludes tax payers and salaried staff", () => {
    expect(statusOf({ ...worker, income_tax_payer: true }, "eshram")).toBe("not_eligible");
    expect(statusOf({ ...worker, occupation: "salaried" }, "eshram")).toBe("not_eligible");
  });

  it("Mudra is for adults running a small business", () => {
    expect(statusOf({ occupation: "self_employed", age: 25 }, "mudra")).toBe("eligible");
    expect(statusOf({ occupation: "farmer", age: 25 }, "mudra")).toBe("not_eligible");
  });

  it("Surya Ghar needs a pucca house", () => {
    expect(statusOf({ house_type: "pucca" }, "pm-surya-ghar")).toBe("eligible");
    expect(statusOf({ house_type: "kutcha" }, "pm-surya-ghar")).toBe("not_eligible");
  });

  it("MAMATA-PMMVY: pregnant woman with a ration card or SC/ST, not a better-off family without either", () => {
    const mother: Profile = { gender: "female", is_pregnant: true, govt_employee: false };
    expect(statusOf({ ...mother, has_ration_card: true }, "pmmvy")).toBe("eligible");
    expect(statusOf({ ...mother, caste_category: "st" }, "pmmvy")).toBe("eligible");
    expect(
      statusOf({ ...mother, has_ration_card: false, caste_category: "general", disability_percent: 0, annual_family_income: 1200000 }, "pmmvy"),
    ).toBe("not_eligible");
  });

  it("a well-off urban officer with no bank account matches nothing", () => {
    const officer: Profile = {
      age: 35, gender: "male", odisha_resident: true, area: "urban", occupation: "salaried", land_acres: 0,
      annual_family_income: 1800000, has_ration_card: false, income_tax_payer: true, govt_employee: true,
      has_bank_account: false, has_lpg_connection: true, house_type: "kutcha", is_widow: false, is_pregnant: false,
      disability_percent: 0, caste_category: "general",
    };
    expect(checkAll(officer).filter((r) => r.status !== "not_eligible").map((r) => r.scheme.id)).toEqual([]);
  });
});

describe("facts that follow from other facts", () => {
  it("a widow is not asked whether she is a man or a woman", async () => {
    const { normalize } = await import("./eligibility");
    const widow: Profile = { age: 62, is_widow: true, area: "rural", has_ration_card: true, odisha_resident: true };
    expect(normalize(widow).gender).toBe("female");
    expect(normalize({ is_pregnant: true }).gender).toBe("female");
    expect(nextQuestion(checkAll(widow))).not.toBe("gender");
  });

  it("never overrides a stated gender, and leaves it blank when nothing implies it", async () => {
    const { normalize } = await import("./eligibility");
    expect(normalize({ gender: "male", is_widow: true }).gender).toBe("male");
    expect(normalize({ is_widow: false }).gender).toBeUndefined();
    expect(normalize({ age: 40 }).gender).toBeUndefined();
  });
});
