# Fault-surface apparatus — `@gladensystems/rnx`

This is the client's **standing immune system**, forked from the RENEX engine's fault-surface apparatus (the
engine is where it was built up; this repo inherits the PORTABLE-ALL subset and adds the client's own axes).

## What's here

- **[`FAULT_SURFACE.md`](FAULT_SURFACE.md)** — the coverage registry: every fault axis (`FS-*`) mapped to its
  Semgrep rule (syntactic, commit-time) and/or its conformance vector (behavioral, test-time). The source of
  truth for what's covered. Status is **earned** (a rule proven firing on a fixture, or a fail-closed negative
  personally reproduced), never asserted.
- **[`process/`](process/)** — the method, **ported verbatim from the engine**: `FEATURE_LOOP.md` (risk tiers +
  the bridge rule), `AUDIT_LOOP.md` (remediation), `CRITIC_AUDIT_PROMPT.md` + `FEATURE_DESIGNER_PROMPT.md` (the
  cold-critic / designer charters). **These docs carry engine-specific examples** (the `I-1…I-8` invariants,
  R/N/X, catalogue darkness) — treat those as *illustrative*. The **methodology transfers**; the examples do
  not. When this repo's process diverges, fork the doc; until then they are the shared discipline.

## The gate

`npm run check` = `semgrep` (`.semgrep/rnx-audit.yml`) + `semgrep:selftest` (dead-rule guard) + `suppressions`
(no unjustified `nosemgrep`) + `nonul` + `lint` + `typecheck` + `test`. Green on every PR (see
`.github/workflows/checks.yml`).

## The client's load-bearing controls are mostly SEMANTIC

The client's crown jewels — the `returnShape` projection matching the engine field-for-field, verify-before-
trust on the principal assertion, at-least-once dedup on ingest — are **not** Semgrep-mechanizable. They are
proved by the **conformance/ parity vectors** (round-trip against the engine's reference), each with a
reproduced fail-closed negative. Semgrep here catches only the syntactic shapes (unverified decode, fail-open,
`as any`, raw fetch, CORS `*`, secret-in-log).
