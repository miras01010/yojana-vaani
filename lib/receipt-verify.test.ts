import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { pythonJson, signedBytes, verifyReceipt } from "./receipt-verify";

// A key pair made here, so no real receipt or account id is stored in the repo.
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const pem = publicKey.export({ type: "spki", format: "pem" }).toString();
const signed = (r: Record<string, unknown>) => ({ ...r, receipt_signature: sign(null, signedBytes(r), privateKey).toString("base64") });

const v2 = {
  receipt_fields_version: "v2",
  receipt_request_id: "req-1",
  receipt_tenant_id: "tenant-1",
  receipt_request_sha256: "aa",
  receipt_response_sha256: "bb",
  receipt_model: "gemini-3.5-flash-lite",
  receipt_signed_at: "2026-12-13T07:26:41.157053+00:00",
  cache_hit: false,
  cache_type: "miss",
  original_tokens: 387,
  optimized_tokens: 387,
  completion_tokens: 54,
  cost_with_prune_usd: 0.000053,
  cost_without_prune_usd: 0.000053,
  provider: "gemini",
  route_applied: false,
  original_model: "gemini-3.5-flash-lite",
  routed_model: null,
  optimizations_applied: ["token_budget_analyze", "output_cap:json_exempt"],
};

describe("Prune receipt signatures", () => {
  it("accepts a receipt exactly as Prune signed it", () => {
    expect(verifyReceipt(signed(v2), pem)).toBe(true);
  });

  it("ignores fields Prune doesn't sign, like the app's own step and model labels", () => {
    expect(verifyReceipt({ ...signed(v2), step: "extract", served_model: "gemini-3.5-flash-lite", latency_ms: 812 }, pem)).toBe(true);
  });

  it("rejects a receipt whose cost, cache result or model was changed after signing", () => {
    const r = signed(v2);
    expect(verifyReceipt({ ...r, cost_with_prune_usd: 0.00001 }, pem)).toBe(false);
    expect(verifyReceipt({ ...r, cache_hit: true }, pem)).toBe(false);
    // The bug this caught in the app: filling in an empty routed_model breaks the signature.
    expect(verifyReceipt({ ...r, routed_model: "gemini-3.5-flash-lite" }, pem)).toBe(false);
  });

  it("rejects a signature from a different key", () => {
    const other = generateKeyPairSync("ed25519");
    const forged = { ...v2, receipt_signature: sign(null, signedBytes(v2), other.privateKey).toString("base64") };
    expect(verifyReceipt(forged, pem)).toBe(false);
  });

  it("has nothing to say about a receipt without a signature, or signed by an unknown Prune key", () => {
    expect(verifyReceipt(v2, pem)).toBeUndefined();
    expect(verifyReceipt({ ...signed(v2), receipt_signing_key_id: "rotated1" })).toBeUndefined();
  });

  it("also checks older v1 receipts", () => {
    const { receipt_fields_version: _v, ...v1 } = v2;
    void _v;
    expect(verifyReceipt(signed(v1), pem)).toBe(true);
    expect(verifyReceipt({ ...signed(v1), tokens_saved: 5 }, pem)).toBe(false);
  });

  it("writes the signed bytes the way Prune's Python code does", () => {
    // Python: json.dumps(x, sort_keys=True, separators=(",", ":")) escapes non-ASCII.
    expect(pythonJson({ b: 1, a: "ଓ", c: [true, null] })).toBe('{"a":"\\u0b13","b":1,"c":[true,null]}');
    // v2: numbers as fixed 8-decimal strings, missing savings fields filled with defaults.
    const bytes = JSON.parse(signedBytes(v2).toString());
    expect(bytes.completion_tokens).toBe("54.00000000");
    expect(bytes.cost_with_prune_usd).toBe("0.00005300");
    expect(bytes.cost_saved_usd).toBe("0.00000000");
    expect(bytes.routed_model).toBeUndefined();
    expect(Object.keys(bytes)).toEqual([...Object.keys(bytes)].sort());
  });
});
