import { describe, expect, it } from "vitest";
import { FEATURE, shieldCode } from "./llm";

describe("Prune Shield detection", () => {
  it("reads the block code from the X-Prune-Shield-Code header on a 403", () => {
    const err = { status: 403, headers: new Headers({ "X-Prune-Shield-Code": "prompt_injection" }) };
    expect(shieldCode(err)).toBe("prompt_injection");
  });

  it("falls back to the code in the error body", () => {
    expect(shieldCode({ status: 403, headers: new Headers(), error: { code: "prompt_injection" } })).toBe("prompt_injection");
  });

  it("treats a bare 403 from in front of the gateway as a refusal", () => {
    expect(shieldCode({ status: 403, headers: new Headers() })).toBe("refused");
  });

  it("does not treat a rate limit or other errors as a Shield block", () => {
    expect(shieldCode({ status: 429, headers: new Headers({ "X-Prune-Shield-Code": "rate_limit" }) })).toBeUndefined();
    expect(shieldCode(new Error("network down"))).toBeUndefined();
    expect(shieldCode(null)).toBeUndefined();
  });

  it("tags each step with its own feature id", () => {
    expect(FEATURE).toEqual({ extract: "extract-facts", reply: "write-reply" });
  });
});
