# `@gladensystems/rnx` — client context (how we build the client)

## What this repo is

The **public**, integrator-embedded RENEX client. `npm i @gladensystems/rnx` → `rnx init` → declare
catalogues, map payloads → done. It is **thin by design**: it holds **no gating, no rung logic, no signing
authority, no session, no secrets.** The heavy part (the R/N/X ladder, staging, signing, catalogue darkness,
the audit trail) is hosted in the **engine** (separate private repo). The client is the glue in the
integrator's app. Full build definition: [`docs/CLIENT_BUILD.md`](docs/CLIENT_BUILD.md).

Sibling repos: `renex` (engine, private), `renex-control-plane` (authority tier, private),
`@gladensystems/renex-contract` (the shared wire-contract package — the keystone dependency).

## The keystone rule — mirror, never re-declare

Every wire type the client touches (config schema, principal assertion, projection grammar, delivery record)
is pinned in the engine and published as **`@gladensystems/renex-contract`**. **Never hand-copy a schema.**
This makes "the SDK mirrors the engine field-for-field" true by construction. Any wire change spans **engine +
client + control plane** — coordinate via a `renex-contract` version bump, never ship one side alone.

**The contract is BUNDLED into the published client** (build-time dependency, inlined into `dist/` by the
build — tsup/esbuild — and the needed types re-exported from `@gladensystems/rnx`). Integrators install one
self-contained package; there is no separate `renex-contract` in their tree, and the exact contract version is
frozen into each client release (no install-time version skew). See `docs/CLIENT_BUILD.md` §Distribution.

## The load-bearing controls (the client's trust boundary)

These are the reason the client is security-relevant. They are **semantic** — proved by `conformance/` parity
vectors, each with a reproduced fail-closed negative, not by Semgrep.

- **Projection is the trust boundary [FS-EXPOSE-INGEST].** Project a consumer route's return to the tool's
  `returnShape` **before** it crosses into RENEX. Reimplement the pinned grammar **exactly** (it must byte-
  match the engine's `projectReturn`) — over-include leaks PII the session never created; under-include breaks
  tools. Default-empty ⇒ nothing crosses.
- **Verify before you trust [FS-SIGN-VERIFY / FS-AUTH-TOKENEXP].** Verify the engine's principal assertion
  (signature **before** any claim), enforce `exp` fail-closed, then hand the resolved principal to the
  integrator whose ACL re-check is **authoritative**. Never `decode`/`JSON.parse` a token and act on its
  claims without verifying.
- **Fail closed [FS-AUTH-FAILCLOSED].** A missing/expired/invalid assertion or verifier **rejects** — never
  `if (x && check)` fail-open.
- **Dedup at-least-once ingest [FS-AUDIT-DELIVERY].** Delivery to `/renex/deliver` is at-least-once — dedup on
  `record.idempotencyKey` (X) / `contentHash` (consent); return the durable ack only after durable storage.
- **No secret leak [FS-EXPOSE-SECRET].** The client holds no key/credential; never log a token, credential, or
  connection string.
- **No `any` on the wire [FS-BUILD-ANY].** Use the `renex-contract` types; `as any` erases them and drifts
  from the engine.

## The gate (enforced — do not bypass)

`npm run check` = `semgrep` (`.semgrep/rnx-audit.yml`) + `semgrep:selftest` (dead-rule guard) + `suppressions`
(no unjustified `nosemgrep`) + `nonul` + `lint` (`no-explicit-any`) + `typecheck` (strict) + `test`. Green on
every PR. Before marking any task done: the relevant conformance vector exists and passes **with a reproduced
fail-closed negative**; the gate is clean; any new axis is registered in
[`docs/fault-surface/FAULT_SURFACE.md`](docs/fault-surface/FAULT_SURFACE.md); any `nosemgrep` cites the
enforcing line.

## Process

The `docs/fault-surface/process/` docs (feature loop, audit loop, critic/designer charters) are **ported from
the engine** — the methodology transfers; their engine-specific examples (`I-1…I-8`, R/N/X) are illustrative.
A change touching the trust boundary (projection, verify, ingest) is **Tier 2**: design before code, register
+ cover the axis in the same PR, a conformance vector with a reproduced fail-closed negative.
