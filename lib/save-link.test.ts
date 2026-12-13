import { describe, expect, it } from "vitest";
import { checkAll } from "./eligibility";
import { decodeSave, encodeSave } from "./save-link";
import type { Profile } from "./types";

const widow: Profile = { age: 62, gender: "female", is_widow: true, area: "rural", odisha_resident: true, has_ration_card: true, occupation: "homemaker", govt_employee: false, income_tax_payer: false };

describe("save my result link", () => {
  it("gives back exactly the same facts and language", () => {
    const back = decodeSave("#" + encodeSave(widow, "or"));
    expect(back).toEqual({ lang: "or", profile: widow });
  });

  it("rebuilds the same eligibility result from the saved link", () => {
    const back = decodeSave(encodeSave(widow, "hi"))!;
    const ids = (p: Profile) => checkAll(p).map((r) => `${r.scheme.id}:${r.status}`);
    expect(ids(back.profile)).toEqual(ids(widow));
  });

  it("stays short enough for an easy QR code", () => {
    const full: Profile = { ...widow, land_acres: 2.5, annual_family_income: 150000, has_bank_account: true, has_lpg_connection: false, house_type: "kutcha", is_pregnant: false, disability_percent: 0, caste_category: "obc" };
    expect(encodeSave(full, "en").length).toBeLessThan(400);
  });

  it("returns null for missing, damaged or empty links", () => {
    expect(decodeSave("")).toBeNull();
    expect(decodeSave("#talk")).toBeNull();
    expect(decodeSave("#r=not-base64!!")).toBeNull();
    expect(decodeSave("#r=" + btoa("{broken json"))).toBeNull();
    expect(decodeSave("#" + encodeSave({}, "en"))).toBeNull();
  });

  it("drops unknown fields and out-of-range values instead of trusting the link", () => {
    const evil = btoa(JSON.stringify({ v: 1, l: "xx", p: { a: 500, w: true, zz: "inject", g: "robot" } })).replace(/=+$/, "");
    expect(decodeSave("#r=" + evil)).toEqual({ lang: "en", profile: { is_widow: true } });
  });

  it("refuses links from another version of the format", () => {
    const other = btoa(JSON.stringify({ v: 9, l: "en", p: { a: 40 } })).replace(/=+$/, "");
    expect(decodeSave("#r=" + other)).toBeNull();
  });
});
