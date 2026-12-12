// Rules engine: checks a profile against every scheme. Plain code, no AI,
// so the eligibility answer can't be made up.

import { SCHEMES } from "./schemes";
import type {
  Condition,
  Profile,
  ProfileField,
  Rule,
  RuleResult,
  RuleStatus,
  Scheme,
  SchemeResult,
  SchemeStatus,
} from "./types";

function checkCondition(c: Condition, profile: Profile): RuleStatus {
  const actual = profile[c.field];
  if (actual === undefined || actual === null) return "unknown";
  const v = c.value;
  switch (c.op) {
    case "eq":
      return actual === v ? "pass" : "fail";
    case "neq":
      return actual !== v ? "pass" : "fail";
    case "in":
      return Array.isArray(v) && v.includes(actual as never) ? "pass" : "fail";
    case "gte":
      return (actual as number) >= (v as number) ? "pass" : "fail";
    case "lte":
      return (actual as number) <= (v as number) ? "pass" : "fail";
    case "gt":
      return (actual as number) > (v as number) ? "pass" : "fail";
    case "lt":
      return (actual as number) < (v as number) ? "pass" : "fail";
  }
}

function checkRule(rule: Rule, profile: Profile): RuleResult {
  if ("anyOf" in rule) {
    const parts = rule.anyOf.map((c) => ({ c, s: checkCondition(c, profile) }));
    if (parts.some((p) => p.s === "pass")) return { label: rule.label, status: "pass", missing: [], openConditions: [] };
    const unknown = parts.filter((p) => p.s === "unknown");
    if (unknown.length > 0)
      return {
        label: rule.label,
        status: "unknown",
        missing: unknown.map((p) => p.c.field),
        openConditions: unknown.map((p) => p.c.label),
      };
    return { label: rule.label, status: "fail", missing: [], openConditions: [] };
  }
  const status = checkCondition(rule, profile);
  const open = status === "unknown";
  return { label: rule.label, status, missing: open ? [rule.field] : [], openConditions: open ? [rule.label] : [] };
}

export function checkScheme(scheme: Scheme, profile: Profile): SchemeResult {
  const checks = scheme.rules.map((r) => checkRule(r, profile));
  let status: SchemeStatus = "eligible";
  if (checks.some((c) => c.status === "fail")) status = "not_eligible";
  else if (checks.some((c) => c.status === "unknown")) status = "maybe";
  return { scheme, status, checks };
}

const ORDER: Record<SchemeStatus, number> = { eligible: 0, maybe: 1, not_eligible: 2 };

/** Fill in facts that follow from others, e.g. a man is not a widow or pregnant. */
export function normalize(profile: Profile): Profile {
  const p = { ...profile };
  // A widow or a pregnant woman is a woman: don't ask her "man or woman?". This only fills a blank.
  if (p.gender === undefined && (p.is_widow === true || p.is_pregnant === true)) p.gender = "female";
  if (p.gender === "male") {
    p.is_widow ??= false;
    p.is_pregnant ??= false;
  }
  return p;
}

/** Check all schemes. Eligible first, then "maybe" (fewest unknowns first), then the rest. */
export function checkAll(input: Profile, schemes: Scheme[] = SCHEMES): SchemeResult[] {
  const profile = normalize(input);
  const unknowns = (r: SchemeResult) => r.checks.filter((c) => c.status === "unknown").length;
  return schemes
    .map((s) => checkScheme(s, profile))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || unknowns(a) - unknowns(b));
}

/**
 * The single most useful question to ask next: the missing field that would
 * settle the most "maybe" schemes. Returns undefined when nothing is missing.
 */
export function nextQuestion(results: SchemeResult[]): ProfileField | undefined {
  const counts = new Map<ProfileField, number>();
  for (const r of results) {
    if (r.status !== "maybe") continue;
    // Count each field once per scheme.
    const fields = new Set(r.checks.flatMap((c) => c.missing));
    for (const f of fields) counts.set(f, (counts.get(f) ?? 0) + 1);
  }
  let best: ProfileField | undefined;
  let bestCount = 0;
  for (const [f, n] of counts) {
    if (n > bestCount) {
      best = f;
      bestCount = n;
    }
  }
  return best;
}
