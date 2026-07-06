# FAULT_SURFACE — `@gladensystems/rnx` coverage registry

The client's fault-axis registry (forked from the RENEX engine's). Each axis (`FS-*`) maps to its **Semgrep
rule** (syntactic, commit-time) and/or its **conformance vector** (behavioral, test-time). Read
[`README.md`](README.md) for the apparatus overview.

## Discipline (do not weaken)

- **Status is earned, never asserted.** A rule is `🛡 rule-live` only once it fires on a committed known-bad
  fixture (`scripts/semgrep-rule-selftest.mjs` proves it). A vector is `✅ Covered` only once its **fail-closed
  negative is personally reproduced** (revert the control → the vector goes red for the claimed reason →
  restore → green). A green suite with no reproduced fail-on-bad is **not** coverage.
- **Every rule/vector registers against an FS-ID here.** A new axis enters as a `🟠/🔴 GAP` row immediately.
- **Every `nosemgrep` cites the enforcing line**, not a generic claim (`scripts/audit-suppressions.mjs`
  surfaces the worklist and fails CI on any unjustified suppression).
- **The client's load-bearing controls are SEMANTIC** (projection parity, verify-before-trust, dedup) — those
  are `none (semantic)` for Semgrep and proved by `conformance/` vectors.

Status legend: `✅ Covered` · `🟡 vector spec'd` · `🟠 GAP(med)` · `🔴 GAP(high)` · `🛡 rule-live`.

## Coverage matrix

### Syntactic — Semgrep-mechanizable (rule-backed)

| FS-ID | Fault axis | Semgrep rule | Vector | CLAUDE.md | Status |
|---|---|---|---|---|---|
| FS-SIGN-VERIFY | Reading claims from an unverified token/artifact | `unverified-jwt-decode`, `unsigned-token-base64-decode` | assertion-verify vector | Verify before you trust | 🛡 rule-live |
| FS-AUTH-FAILCLOSED | A missing verifier/assertion allows instead of rejecting | `fail-open-secret-guard` | — | Fail closed | 🛡 rule-live |
| FS-AUTH-CORS | CORS `*` on the ingest surface | `cors-wildcard` | — | No CORS `*` | 🛡 rule-live |
| FS-EXPOSE-SECRET | Logging a token/credential | `secret-in-log` | — | No secret leak | 🛡 rule-live |
| FS-ABUSE-SSRF | Outbound fetch to a caller-controlled URL | `raw-fetch-variable-url` | — | Allowlist outbound | 🛡 rule-live |
| FS-BUILD-ANY | `as any` erasing a mirrored contract type | `unsafe-any-cast` (+ ESLint) | — | No `any` on the wire | 🛡 rule-live |

### Semantic — the client's crown jewels (vector-backed, `none` for Semgrep)

| FS-ID | Fault axis | Semgrep rule | Vector (owed) | CLAUDE.md | Status |
|---|---|---|---|---|---|
| FS-EXPOSE-INGEST | Client-side `returnShape` projection must match the engine backstop field-for-field — over-include leaks PII outside the shape into RENEX | none (semantic) | **projection-parity** (byte-match engine `projectReturn` over a shared corpus; negative: passthrough → leak) | Projection is the trust boundary | 🟠 GAP(med) — owed |
| FS-AUTH-TOKENEXP | A verified-but-expired principal assertion is trusted | none (semantic) | **assertion-verify** (forged → reject; expired → reject; negative reproduced) | Verify before you trust | 🟠 GAP(med) — owed |
| FS-AUDIT-DELIVERY | At-least-once delivery not deduped → double-processed X record | none (semantic) | **ingest-dedup** (duplicate `idempotencyKey` processed once; ack only after durable store) | Dedup on the record id | 🟠 GAP(med) — owed |

## Notes

- The three semantic axes are the reason the client is security-relevant at all; they are **owed vectors**,
  not gaps to leave open — they land with the SDK runtime (see `docs/CLIENT_BUILD.md`).
- The syntactic rules are inherited from the engine (PORTABLE-ALL); the two tenant-isolation rules
  (`unscoped-*`) and the DB migration gate are **not** in this repo — the thin client has no store.
