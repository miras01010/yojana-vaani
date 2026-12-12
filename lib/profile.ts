import { z } from "zod";
import type { ProfileField } from "./types";

// Validates everything that comes from the browser or from the AI.
// Unknown keys are dropped; numbers are bounded so nothing absurd gets through.
export const ProfileSchema = z
  .object({
    age: z.number().int().min(0).max(120),
    gender: z.enum(["male", "female", "other"]),
    odisha_resident: z.boolean(),
    area: z.enum(["rural", "urban"]),
    occupation: z.enum([
      "farmer",
      "landless_labourer",
      "artisan",
      "student",
      "salaried",
      "self_employed",
      "homemaker",
      "unemployed",
      "other",
    ]),
    land_acres: z.number().min(0).max(10000),
    annual_family_income: z.number().min(0).max(1e9),
    has_ration_card: z.boolean(),
    income_tax_payer: z.boolean(),
    govt_employee: z.boolean(),
    has_bank_account: z.boolean(),
    has_lpg_connection: z.boolean(),
    house_type: z.enum(["pucca", "kutcha", "none"]),
    is_pregnant: z.boolean(),
    is_widow: z.boolean(),
    disability_percent: z.number().min(0).max(100),
    caste_category: z.enum(["sc", "st", "obc", "general"]),
  })
  .partial();

/** Keep only the fields that are valid; drop the bad ones instead of failing the whole profile. */
export function cleanProfile(raw: unknown) {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, unknown> = {};
  const shape = ProfileSchema.shape as Record<string, z.ZodType>;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === null || v === undefined || !(k in shape)) continue;
    const parsed = shape[k].safeParse(v);
    if (parsed.success && parsed.data !== undefined) out[k] = parsed.data;
  }
  return out as z.infer<typeof ProfileSchema>;
}

/** What to ask for each field, in English. The AI turns it into the user's language. */
export const QUESTION_HINTS: Record<ProfileField, string> = {
  age: "How old are you?",
  gender: "Are you asking for a man or a woman?",
  odisha_resident: "Do you live in Odisha?",
  area: "Do you live in a village or a town/city?",
  occupation: "What work do you do? (farming, labour, craft, studies, job...)",
  land_acres: "How much land does your family own, in acres?",
  annual_family_income: "Roughly how much does your whole family earn in a year?",
  has_ration_card: "Does your family have a ration card (NFSA or state food card)?",
  income_tax_payer: "Does anyone in the family have a government job or pay income tax?",
  govt_employee: "Does anyone in the family have a government job or pay income tax?",
  has_bank_account: "Do you have a bank account?",
  has_lpg_connection: "Do you have an LPG gas connection at home?",
  house_type: "Do you live in a pucca house, a kutcha house, or have no house?",
  is_pregnant: "Are you pregnant, or did you give birth recently?",
  is_widow: "Are you a widow?",
  disability_percent: "Do you have a disability? If yes, what percent is on your certificate?",
  caste_category: "Which category are you: SC, ST, OBC or General?",
};

/** Field descriptions given to the AI for extraction. */
export const FIELD_GUIDE = `
age: integer years
gender: "male" | "female" | "other"
odisha_resident: boolean (lives in Odisha; true if they mention an Odisha district or village)
area: "rural" | "urban" (village = rural)
occupation: "farmer" | "landless_labourer" | "artisan" | "student" | "salaried" | "self_employed" | "homemaker" | "unemployed" | "other"
land_acres: number (convert: 1 hectare = 2.47 acres; 1 acre = 100 decimal/guntha-style local units are approximate, only fill if clear)
annual_family_income: number in rupees per YEAR (convert monthly x12; "1 lakh" = 100000)
has_ration_card: boolean (NFSA / BPL / food card)
income_tax_payer: boolean
govt_employee: boolean
has_bank_account: boolean
has_lpg_connection: boolean
house_type: "pucca" | "kutcha" | "none"
is_pregnant: boolean
is_widow: boolean
disability_percent: number 0-100
caste_category: "sc" | "st" | "obc" | "general"
`.trim();
