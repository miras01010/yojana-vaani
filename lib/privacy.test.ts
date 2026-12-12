import { describe, expect, it } from "vitest";
import { maskPII } from "./privacy";

describe("maskPII", () => {
  it("masks Aadhaar, phone and email", () => {
    const r = maskPII("My aadhaar is 1234 5678 9012, call 9876543210 or mail a.b@x.com");
    expect(r.text).toBe("My aadhaar is [AADHAAR], call [PHONE] or mail [EMAIL]");
    expect(r.masked).toEqual(["aadhaar", "phone", "email"]);
  });

  it("leaves ordinary numbers like age, acres and income alone", () => {
    const r = maskPII("I am 45, I have 2 acres and earn 80000 a year");
    expect(r.text).toBe("I am 45, I have 2 acres and earn 80000 a year");
    expect(r.masked).toEqual([]);
  });
});

import { responseText } from "./llm";

describe("responseText", () => {
  it("reads OpenAI-style responses", () => {
    expect(responseText({ choices: [{ message: { content: "hi" } }] })).toBe("hi");
  });
  it("reads Gemini-style responses and skips thinking parts", () => {
    expect(
      responseText({ candidates: [{ content: { parts: [{ text: "plan", thought: true }, { text: "o" }, { text: "k" }] } }] }),
    ).toBe("ok");
  });
  it("returns empty text for an empty response", () => {
    expect(responseText({})).toBe("");
  });
});
