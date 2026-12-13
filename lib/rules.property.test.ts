// Tests that walk through every scheme and every rule, instead of a few hand-picked people.
// The rules are plain data, so the tests can build people who meet them, break them one by one,
// and check thousands of generated profiles against the guarantees the app makes.
import { describe, expect, it } from "vitest";
import { checkAll, nextQuestion, normalize } from "./eligibility";
import { maskPII } from "./privacy";
import { SCHEMES } from "./schemes";
import type { Condition, Profile, ProfileField, Rule, Scheme, SchemeStatus } from "./types";

// ---------- Values to try for each field ----------

const ENUMS: Partial<Record<ProfileField, Array<string | boolean>>> = {
  gender: ["male", "female", "other"],
  area: ["rural", "urban"],
  occupation: ["farmer", "landless_labourer", "artisan", "student", "salaried", "self_employed", "homemaker", "unemployed", "other"],
  house_type: ["pucca", "kutcha", "none"],
  caste_category: ["sc", "st", "obc", "general"],
};
const BOOLEANS: ProfileField[] = [
  "odisha_resident", "has_ration_card", "income_tax_payer", "govt_employee", "has_bank_account",
  "has_lpg_connection", "is_pregnant", "is_widow",
];
const NUMBERS: ProfileField[] = ["age", "land_acres", "annual_family_income", "disability_percent"];
const ALL_FIELDS: ProfileField[] = [...Object.keys(ENUMS), ...BOOLEANS, ...NUMBERS] as ProfileField[];

const conditionsOf = (rule: Rule): Condition[] => ("anyOf" in rule ? rule.anyOf : [rule]);

/** Every number the rules compare against, and the numbers either side of it. */
function pool(field: ProfileField): Array<string | number | boolean> {
  if (ENUMS[field]) return ENUMS[field]!;
  if (BOOLEANS.includes(field)) return [true, false];
  const used = SCHEMES.flatMap((s) => s.rules.flatMap(conditionsOf))
    .filter((c) => c.field === field)
    .flatMap((c) => (Array.isArray(c.value) ? c.value : [c.value])) as number[];
  const near = used.flatMap((v) => [v - 1, v, v + 1, v - 0.5, v + 0.5]);
  return [...new Set([0, 1, 5, 18, 30, 45, 60, 70, 80, 100, 50_000, 150_000, 500_000, ...near])].filter((v) => v >= 0);
}

/** An independent copy of the rule check, written separately from the engine, used as an oracle. */
function holds(c: Condition, value: unknown): boolean {
  switch (c.op) {
    case "eq": return value === c.value;
    case "neq": return value !== c.value;
    case "in": return (c.value as unknown[]).includes(value);
    case "gte": return (value as number) >= (c.value as number);
    case "lte": return (value as number) <= (c.value as number);
    case "gt": return (value as number) > (c.value as number);
    case "lt": return (value as number) < (c.value as number);
  }
}

function oracle(scheme: Scheme, p: Profile): SchemeStatus {
  let unknown = false;
  for (const rule of scheme.rules) {
    const parts = conditionsOf(rule).map((c) => (p[c.field] === undefined ? "unknown" : holds(c, p[c.field]) ? "pass" : "fail"));
    if (parts.includes("pass")) continue;
    if (parts.includes("unknown")) unknown = true;
    else return "not_eligible";
  }
  return unknown ? "maybe" : "eligible";
}

const statusOf = (scheme: Scheme, p: Profile) => checkAll(p, [scheme])[0].status;

/** A person who meets every rule of a scheme, using only the fields the scheme needs. */
function personFor(scheme: Scheme): Profile {
  const needs = new Map<ProfileField, Condition[]>();
  const add = (c: Condition) => needs.set(c.field, [...(needs.get(c.field) ?? []), c]);
  const fits = (field: ProfileField, extra?: Condition) =>
    pool(field).some((v) => [...(needs.get(field) ?? []), ...(extra ? [extra] : [])].every((c) => holds(c, v)));
  for (const rule of scheme.rules) if (!("anyOf" in rule)) add(rule);
  for (const rule of scheme.rules) {
    if (!("anyOf" in rule)) continue;
    const pick = rule.anyOf.find((c) => fits(c.field, c));
    if (!pick) throw new Error(`${scheme.id}: no way to meet "${rule.label}"`);
    add(pick);
  }
  const p: Record<string, unknown> = {};
  for (const [field, cs] of needs) {
    const v = pool(field).find((x) => cs.every((c) => holds(c, x)));
    if (v === undefined) throw new Error(`${scheme.id}: no value of ${field} meets every rule`);
    p[field] = v;
  }
  return p as Profile;
}

// A small seeded random generator, so every run checks the same profiles.
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickFrom = <T,>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
function randomProfile(r: () => number, chance = 0.5): Profile {
  const p: Record<string, unknown> = {};
  for (const f of ALL_FIELDS) if (r() < chance) p[f] = pickFrom(r, pool(f));
  return p as Profile;
}

// ---------- Every scheme, every rule ----------

describe.each(SCHEMES.map((s) => [s.id, s] as const))("scheme %s", (_id, scheme) => {
  const person = personFor(scheme);

  it("says eligible for someone who meets every rule", () => {
    expect(statusOf(scheme, person)).toBe("eligible");
  });

  it.each(scheme.rules.map((r) => [r.label, r] as const))("says not eligible when \"%s\" is broken", (_label, rule) => {
    const broken: Record<string, unknown> = { ...person };
    for (const c of conditionsOf(rule)) {
      const bad = pool(c.field).find((v) => !holds(c, v));
      if (bad === undefined) return; // a field every value satisfies can't be broken
      broken[c.field] = bad;
    }
    expect(statusOf(scheme, broken as Profile)).toBe("not_eligible");
  });

  it.each(scheme.rules.map((r) => [r.label, r] as const))("never says eligible while \"%s\" is unknown", (_label, rule) => {
    const missing: Record<string, unknown> = { ...person };
    const fields = conditionsOf(rule).map((c) => c.field);
    for (const f of fields) delete missing[f];
    const filled = normalize(missing as Profile);
    // normalize() may fill a blank from other facts (a widow is a woman); then a "yes" is earned.
    if (fields.some((f) => filled[f] !== undefined)) return;
    expect(statusOf(scheme, missing as Profile)).toBe("maybe");
  });

  it("has an official link, documents and how-to-apply text", () => {
    expect(scheme.sourceUrl).toMatch(/^https:\/\//);
    expect(scheme.documents.length).toBeGreaterThan(0);
    expect(scheme.howToApply.trim().length).toBeGreaterThan(20);
    expect(scheme.rules.length).toBeGreaterThan(0);
    for (const c of scheme.rules.flatMap(conditionsOf)) {
      expect(c.label.trim()).not.toBe("");
      if (["gte", "lte", "gt", "lt"].includes(c.op)) expect(typeof c.value).toBe("number");
      if (c.op === "in") expect(Array.isArray(c.value)).toBe(true);
    }
  });
});

describe("the scheme list", () => {
  it("has 21 schemes with unique ids", () => {
    expect(SCHEMES).toHaveLength(21);
    expect(new Set(SCHEMES.map((s) => s.id)).size).toBe(21);
  });
});

// ---------- Guarantees, over 2,000 generated people ----------

describe("guarantees over 2,000 generated people", () => {
  const r = rng(13_12_2026);
  const people = Array.from({ length: 2000 }, () => randomProfile(r));

  it("decides exactly as an independent copy of the rules does", () => {
    for (const p of people) {
      const n = normalize(p);
      for (const s of SCHEMES) expect(statusOf(s, p), `${s.id} ${JSON.stringify(p)}`).toBe(oracle(s, n));
    }
  });

  it("a missing fact never becomes a yes: nobody is eligible with no facts at all", () => {
    expect(checkAll({}).filter((x) => x.status === "eligible")).toEqual([]);
  });

  it("learning more never turns a yes into a no, or a no into a yes", () => {
    for (const p of people) {
      // Facts the app fills in (a man is not a widow) count as known, as the app stores them.
      const more = { ...randomProfile(r, 0.4), ...normalize(p) };
      const before = checkAll(p), after = new Map(checkAll(more).map((x) => [x.scheme.id, x.status]));
      for (const b of before) {
        if (b.status !== "maybe") expect(after.get(b.scheme.id), `${b.scheme.id} ${JSON.stringify(p)} → ${JSON.stringify(more)}`).toBe(b.status);
      }
    }
  });

  it("gives the same answer whatever order the facts arrive in", () => {
    for (const p of people.slice(0, 300)) {
      const reversed = Object.fromEntries(Object.entries(p).reverse()) as Profile;
      expect(checkAll(reversed).map((x) => [x.scheme.id, x.status])).toEqual(checkAll(p).map((x) => [x.scheme.id, x.status]));
    }
  });

  it("never asks about something it already knows", () => {
    for (const p of people) {
      const q = nextQuestion(checkAll(p));
      if (q) expect(normalize(p)[q], `${q} ${JSON.stringify(p)}`).toBeUndefined();
    }
  });

  it("always runs out of questions, never asking the same thing twice", () => {
    for (const start of people.slice(0, 300)) {
      let p: Profile = { ...start };
      const asked: ProfileField[] = [];
      for (let q = nextQuestion(checkAll(p)); q; q = nextQuestion(checkAll(p))) {
        expect(asked).not.toContain(q);
        asked.push(q);
        p = { ...p, [q]: pickFrom(r, pool(q)) };
        expect(asked.length).toBeLessThanOrEqual(ALL_FIELDS.length);
      }
    }
  });
});

// ---------- Privacy, over generated numbers ----------

describe("personal numbers are masked in any format, in any language", () => {
  const r = rng(42);
  const d = (n: number) => Array.from({ length: n }, () => Math.floor(r() * 10)).join("");
  const sentences = ["My number is X.", "मेरा आधार X है।", "ମୋ ନମ୍ବର X।", "X call karo"];

  it("masks 300 generated Aadhaar and phone numbers", () => {
    for (let i = 0; i < 150; i++) {
      const a = `${2 + Math.floor(r() * 8)}${d(11)}`;
      const aadhaar = pickFrom(r, [a, `${a.slice(0, 4)} ${a.slice(4, 8)} ${a.slice(8)}`, `${a.slice(0, 4)}-${a.slice(4, 8)}-${a.slice(8)}`]);
      const m = `${6 + Math.floor(r() * 4)}${d(9)}`;
      const phone = pickFrom(r, [m, `+91 ${m}`, `+91-${m}`, `0${m}`]);
      for (const secret of [aadhaar, phone]) {
        const out = maskPII(pickFrom(r, sentences).replace("X", secret)).text;
        expect(out.replace(/\D/g, ""), `${secret} → ${out}`).not.toContain(secret.replace(/\D/g, "").slice(-8));
      }
    }
  });

  it("leaves ages, acres and rupee amounts alone", () => {
    for (const t of ["उम्र 45 साल, 2 एकड़ ज़मीन", "I earn ₹6,000 a month", "ମୋ ବୟସ 62 ବର୍ଷ", "income 1,20,000 a year"]) {
      expect(maskPII(t).text).toBe(t);
    }
  });
});
