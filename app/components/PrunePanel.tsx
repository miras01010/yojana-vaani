"use client";

import type { PruneReceipt } from "@/lib/llm";

// Shows what Prune did on each AI call: cache, model routing, tokens saved, masking,
// prompt-injection guard, feature tags and the signed receipt.

export function PrunePanel({ receipts, maskedLocally }: { receipts: PruneReceipt[]; maskedLocally: string[] }) {
  if (receipts.length === 0) return null;

  const calls = receipts.length;
  const cacheHits = receipts.filter((r) => r.cache_hit).length;
  const routed = receipts.filter((r) => r.route_applied).length;
  const saved = receipts.reduce((n, r) => n + (r.tokens_saved ?? 0), 0);
  const before = receipts.reduce((n, r) => n + (r.cost_without_prune_usd ?? 0), 0);
  const after = receipts.reduce((n, r) => n + (r.cost_with_prune_usd ?? 0), 0);
  const pct = before > 0 ? Math.round((1 - after / before) * 100) : null;
  const masked = new Set([...maskedLocally, ...receipts.flatMap((r) => r.pii_shield?.fields_masked ?? [])]);
  const last = receipts[receipts.length - 1];
  const mock = receipts.every((r) => r.mock);
  const guarded = receipts.some((r) => r.injection_guard === "block");
  const canary = receipts.some((r) => r.shield_canary_injected);
  const blocked = receipts.filter((r) => r.shield_blocked).length;
  const features = [...new Set(receipts.map((r) => r.feature).filter(Boolean))];
  const offline = receipts.filter((r) => r.fallback && r.step === "reply").length;
  const evon = receipts.filter((r) => r.backup === "gnani-evon").length;
  const signed = receipts.filter((r) => r.receipt_signature);
  const verified = signed.filter((r) => r.signature_verified === true).length;
  const failed = signed.filter((r) => r.signature_verified === false).length;

  return (
    <section aria-label="AI gateway report" className="rounded-xl border border-line bg-white p-4 text-sm shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">AI calls through Prune</h2>
        {mock && <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">demo mode, no keys</span>}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Calls" value={calls} />
        <Stat label="Cache hits" value={cacheHits} />
        <Stat label="Routed cheaper" value={routed} />
        <Stat label={pct !== null ? "Cost saved" : "Tokens saved"} value={pct !== null ? `${pct}%` : saved} />
      </dl>

      <p className="mt-3 text-xs text-muted">
        Personal data masked: {masked.size ? [...masked].join(", ") : "none found"}
      </p>
      {!mock && (
        <p className="mt-1 text-xs text-muted">
          Prompt-injection guard: {guarded ? "on, blocks" : "off"}
          {canary && " · instruction-leak canary on"}
          {blocked > 0 && <strong className="text-ink"> · {blocked} message{blocked > 1 ? "s" : ""} blocked</strong>}
        </p>
      )}
      {signed.length > 0 && (
        <p className="mt-1 text-xs">
          {failed === 0 && verified === signed.length ? (
            <span className="font-semibold text-good">
              ✓ {verified} of {signed.length} receipts signed by Prune and unchanged
            </span>
          ) : (
            <span className="font-semibold text-bad">
              {verified} of {signed.length} receipt signatures verified{failed > 0 ? `, ${failed} did not match` : ""}
            </span>
          )}
          <span className="text-muted"> (Ed25519, checked on the server against Prune&apos;s published key)</span>
        </p>
      )}
      {evon > 0 && (
        <p className="mt-1 text-xs text-muted">
          Gemini unreachable: Gnani&apos;s Evon model answered {evon === 1 ? "one step" : `${evon} steps`} instead.
        </p>
      )}
      {offline > 0 && (
        <p className="mt-1 text-xs text-muted">
          Prune unreachable {offline === 1 ? "once" : `${offline} times`}: answered with the offline fallback.
        </p>
      )}
      {features.length > 0 && (
        <p className="mt-1 text-xs text-muted">Spend tagged by feature: {features.join(", ")}</p>
      )}

      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-muted">Last signed receipt</summary>
        <dl className="mt-2 space-y-1 font-mono break-all">
          <Row k="step" v={last.step} />
          <Row k="feature" v={last.feature} />
          <Row k="shield" v={last.shield_blocked ? `blocked (${last.shield_blocked})` : undefined} />
          <Row k="model" v={last.served_model ?? last.routed_model ?? last.original_model} />
          <Row k="optimizations" v={last.optimizations_applied?.join(", ")} />
          <Row k="latency" v={`${last.latency_ms} ms`} />
          <Row k="signature" v={last.receipt_signature} />
          <Row k="key id" v={last.receipt_signing_key_id} />
          <Row k="signature check" v={last.signature_verified === true ? "valid" : last.signature_verified === false ? "did not match" : undefined} />
        </dl>
        {last.receipt_signature && (
          <p className="mt-2">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(JSON.stringify(last, null, 2))}
              className="hov rounded-full border border-indigo px-3 py-1 font-semibold text-indigo"
            >
              Copy this receipt
            </button>{" "}
            <span className="text-muted">
              and paste it at{" "}
              <a className="underline" href="https://www.withprune.com/verify" target="_blank" rel="noreferrer">
                withprune.com/verify
              </a>{" "}
              to check it yourself.
            </span>
          </p>
        )}
      </details>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-paper p-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-lg font-semibold">{value}</dd>
    </div>
  );
}

function Row({ k, v }: { k: string; v?: string | number }) {
  if (v === undefined || v === "") return null;
  return (
    <div>
      <dt className="inline text-muted">{k}: </dt>
      <dd className="inline">{v}</dd>
    </div>
  );
}
