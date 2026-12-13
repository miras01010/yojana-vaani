// "Save my result": the person's understood facts are packed into the link itself
// (after the #, which browsers never send to a server). Nothing is stored anywhere;
// scanning the QR later rebuilds the same results from the same rules.

import { cleanProfile } from "./profile";
import type { Language, Profile, ProfileField } from "./types";

const VERSION = 1;
const HASH_KEY = "r";

// Short keys keep the link, and so the QR code, small enough to scan easily.
const SHORT: Record<ProfileField, string> = {
  age: "a",
  gender: "g",
  odisha_resident: "o",
  area: "ar",
  occupation: "oc",
  land_acres: "l",
  annual_family_income: "i",
  has_ration_card: "rc",
  income_tax_payer: "t",
  govt_employee: "ge",
  has_bank_account: "b",
  has_lpg_connection: "lp",
  house_type: "h",
  is_pregnant: "p",
  is_widow: "w",
  disability_percent: "d",
  caste_category: "c",
};
const LONG = Object.fromEntries(Object.entries(SHORT).map(([k, v]) => [v, k])) as Record<string, ProfileField>;
const LANGS: Language[] = ["en", "hi", "or"];

function toBase64Url(s: string) {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** The part after "#" that carries a saved result, e.g. "r=eyJ2Ijox...". */
export function encodeSave(profile: Profile, lang: Language): string {
  const p: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(cleanProfile(profile))) p[SHORT[k as ProfileField]] = v;
  return `${HASH_KEY}=${toBase64Url(JSON.stringify({ v: VERSION, l: lang, p }))}`;
}

/** Reads a saved result back. Anything damaged, unknown or out of range is dropped; garbage gives null. */
export function decodeSave(hash: string): { lang: Language; profile: Profile } | null {
  const m = /(?:^|[#&])r=([A-Za-z0-9_-]{1,2000})(?:&|$)/.exec(hash);
  if (!m) return null;
  try {
    const data = JSON.parse(fromBase64Url(m[1]));
    if (!data || typeof data !== "object" || data.v !== VERSION || !data.p || typeof data.p !== "object") return null;
    const lang: Language = LANGS.includes(data.l) ? data.l : "en";
    const long: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data.p as Record<string, unknown>)) if (LONG[k]) long[LONG[k]] = v;
    const profile = cleanProfile(long);
    return Object.keys(profile).length ? { lang, profile } : null;
  } catch {
    return null;
  }
}
