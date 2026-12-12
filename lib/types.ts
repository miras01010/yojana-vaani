// Shared types for the profile, schemes and eligibility results.

export type Occupation =
  | "farmer" // owns or cultivates land
  | "landless_labourer" // agricultural / daily-wage worker without land
  | "artisan" // traditional craft worker (carpenter, potter, tailor...)
  | "student"
  | "salaried"
  | "self_employed"
  | "homemaker"
  | "unemployed"
  | "other";

export type Language = "en" | "hi" | "or";

/** What we know about the person. Every field is optional: unknown = not asked yet. */
export interface Profile {
  age?: number;
  gender?: "male" | "female" | "other";
  odisha_resident?: boolean;
  area?: "rural" | "urban";
  occupation?: Occupation;
  land_acres?: number;
  annual_family_income?: number; // rupees per year
  has_ration_card?: boolean; // NFSA or Odisha SFSS card
  income_tax_payer?: boolean;
  govt_employee?: boolean;
  has_bank_account?: boolean;
  has_lpg_connection?: boolean;
  house_type?: "pucca" | "kutcha" | "none";
  is_pregnant?: boolean;
  is_widow?: boolean;
  disability_percent?: number;
  caste_category?: "sc" | "st" | "obc" | "general";
}

export type ProfileField = keyof Profile;

export type Op = "eq" | "neq" | "in" | "gte" | "lte" | "gt" | "lt";

export interface Condition {
  field: ProfileField;
  op: Op;
  value: string | number | boolean | Array<string | number | boolean>;
  /** Plain-English line shown in the checklist, e.g. "Age 21 to 59". */
  label: string;
}

/** A rule is one condition, or a group where any one condition is enough. */
export type Rule = Condition | { anyOf: Condition[]; label: string };

export interface Scheme {
  id: string;
  name: string;
  level: "Odisha" | "Central";
  category: "farmers" | "women" | "health" | "pension" | "housing" | "insurance" | "education" | "livelihood";
  benefit: string;
  /** Cash paid straight to the bank each year, when the scheme pays a fixed yearly amount. */
  yearlyCash?: number;
  rules: Rule[];
  documents: string[];
  howToApply: string;
  sourceUrl: string;
  /** Anything the sources disagree on. Shown to the user so we never over-promise. */
  caveat?: string;
}

export type RuleStatus = "pass" | "fail" | "unknown";

export interface RuleResult {
  label: string;
  status: RuleStatus;
  /** Fields that would settle an unknown rule. */
  missing: ProfileField[];
  /** For an unknown rule: the specific conditions still open (e.g. "Widow", not the whole group). */
  openConditions: string[];
}

export type SchemeStatus = "eligible" | "maybe" | "not_eligible";

export interface SchemeResult {
  scheme: Scheme;
  status: SchemeStatus;
  checks: RuleResult[];
}
