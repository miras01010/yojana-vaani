// Checks the Ed25519 signature on Prune's receipt (prune_metadata), so the receipt shown on the
// page is proven to come from Prune unchanged, not just displayed.
//
// Follows Prune's published method (withprune.com/docs/receipts and prune-sdk's verify.py):
// the signature covers a fixed allowlist of fields, written as JSON with sorted keys and no
// spaces. Version "v2" receipts write every number as a fixed 8-decimal string.
import { createPublicKey, verify } from "node:crypto";

/** Prune's published receipt key (GET https://api.withprune.com/v1/public-key), key id d4c5e8e9. */
const PRUNE_KEY_ID = "d4c5e8e9";
const PRUNE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAjuWJb0fRFJMHyukMEfblCbjAr8fPZVM2Lwo3/itQbOE=
-----END PUBLIC KEY-----`;

const SIGNED_V1 = [
  "receipt_request_id", "receipt_tenant_id", "receipt_request_sha256", "receipt_response_sha256",
  "receipt_request_canonical", "receipt_model", "receipt_signed_at", "cache_hit", "cache_type",
  "tokens_saved", "cost_saved", "cost_without_prune_usd", "cost_with_prune_usd", "original_tokens",
  "optimized_tokens", "provider", "route_applied", "original_model", "routed_model",
];
const DEFAULTS_V1: Record<string, unknown> = {
  cache_hit: false, cache_type: "miss", tokens_saved: 0, cost_saved: 0.0, cost_without_prune_usd: 0.0,
  cost_with_prune_usd: 0.0, original_tokens: 0, optimized_tokens: 0, receipt_request_canonical: "v1",
};
const SIGNED_V2 = [
  ...SIGNED_V1, "receipt_fields_version", "cost_saved_usd", "total_effective_savings_usd",
  "unique_path_savings_usd", "cache_path_savings_usd", "route_cost_saved_usd",
  "provider_cache_discount_usd", "provider_cached_input_tokens", "upstream_prompt_tokens",
  "completion_tokens", "extra_upstream_cost_usd", "cascade_cost_saved_usd", "optimizations_applied",
];
const DEFAULTS_V2: Record<string, unknown> = {
  ...DEFAULTS_V1, cost_saved_usd: 0.0, total_effective_savings_usd: 0.0, unique_path_savings_usd: 0.0,
  cache_path_savings_usd: 0.0, route_cost_saved_usd: 0.0, provider_cache_discount_usd: 0.0,
  provider_cached_input_tokens: 0, upstream_prompt_tokens: 0, completion_tokens: 0,
  extra_upstream_cost_usd: 0.0, optimizations_applied: [],
};

/** v2: numbers become fixed 8-decimal strings, like Python's f"{float(v):.8f}". */
function canonValue(v: unknown): unknown {
  if (typeof v === "boolean" || v === null) return v;
  if (typeof v === "number") return v.toFixed(8);
  if (Array.isArray(v)) return v.map(canonValue);
  if (typeof v === "object") return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, canonValue(x)]));
  return v;
}

/** JSON like Python's json.dumps(sort_keys=True, separators=(",", ":")), non-ASCII escaped. */
export function pythonJson(v: unknown): string {
  if (v === null || typeof v !== "object") {
    return (JSON.stringify(v) ?? "null").replace(/[\u007f-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  }
  if (Array.isArray(v)) return "[" + v.map(pythonJson).join(",") + "]";
  const keys = Object.keys(v).sort();
  return "{" + keys.map((k) => pythonJson(k) + ":" + pythonJson((v as Record<string, unknown>)[k])).join(",") + "}";
}

/** The exact bytes Prune signed. */
export function signedBytes(receipt: Record<string, unknown>): Buffer {
  const v2 = receipt.receipt_fields_version === "v2";
  const fields = v2 ? SIGNED_V2 : SIGNED_V1;
  const defaults = v2 ? DEFAULTS_V2 : DEFAULTS_V1;
  const out: Record<string, unknown> = {};
  for (const k of fields) {
    const has = receipt[k] !== undefined && receipt[k] !== null;
    if (has) out[k] = v2 ? canonValue(receipt[k]) : receipt[k];
    else if (k in defaults) out[k] = v2 ? canonValue(defaults[k]) : defaults[k];
  }
  return Buffer.from(pythonJson(out), "utf8");
}

/**
 * true: signed by Prune and unchanged. false: a signature is there but doesn't match.
 * undefined: nothing to check (no signature, or a key this app doesn't know yet).
 */
export function verifyReceipt(receipt: Record<string, unknown>, publicKeyPem = PRUNE_PUBLIC_KEY): boolean | undefined {
  const sig = receipt.receipt_signature;
  if (typeof sig !== "string" || !sig) return undefined;
  if (publicKeyPem === PRUNE_PUBLIC_KEY && receipt.receipt_signing_key_id && receipt.receipt_signing_key_id !== PRUNE_KEY_ID) return undefined;
  try {
    return verify(null, signedBytes(receipt), createPublicKey(publicKeyPem), Buffer.from(sig, "base64"));
  } catch {
    return false;
  }
}
