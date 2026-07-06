# Audit Loop — the rulebook

How a fault axis travels from **discovered → detected/verified → Covered**, and how a round proves it
without manufacturing false confidence. This is the **durable process** for the RENEX engine, ported
from the NetSculpt Payload fault-surface apparatus that produced it. The cold critic
([`CRITIC_AUDIT_PROMPT.md`](CRITIC_AUDIT_PROMPT.md)) reads this file to know how its round fits.

> **State lives in the registry, not here.** This file is the *rules*. The current coverage state — and
> therefore whether the loop is at rest or active — is read from [`../FAULT_SURFACE.md`](../FAULT_SURFACE.md).
> Per-round detail and a given effort's convergence clock live in that round's numbered doc in
> [`../history/`](../history/). This file changes only when the *rules* change.

> **RENEX weighting (read once).** In a typical CRUD service the instruments are unit/integration tests.
> In RENEX the load-bearing instruments are the **conformance vectors** (RENEX_SPEC.md §12, under
> [`../../../conformance/`](../../../conformance/)) — because most engine faults are semantic/temporal
> (idempotency, batch crypto-binding, replay, fail-closed, catalogue darkness, native re-check) and are
> **rule-`none` by nature**. "Instrument" below means *a conformance vector or a unit test*; for the
> semantic axes it is specifically a vector with a reproduced fail-closed negative.

---

## When the loop runs (the at-rest test)

The system is **at rest** when every axis in the registry is `✅ Covered` or `🟢 Cleared` and there is no
open finding. The loop **activates** whenever any of these is true:

- a registry axis is a `GAP` (no rule and/or no instrument, status ≠ Cleared) — including a `🟡 vector
  spec'd` axis once its engine code lands and the vector must actually be built;
- an open finding exists against covered code (a regression, or a fix not yet confirmed);
- new high-blast-radius code landed that no cold critic has independently audited (this **resets** the
  finding sub-loop clock — see below).

A round is the unit of progress. Each round updates the registry and produces one immutable numbered record.

> **At rest ≠ idle.** When this loop is at rest, feature development proceeds under
> [`FEATURE_LOOP.md`](FEATURE_LOOP.md) (risk-tiered: T0/T1 run against the standing gate + conformance
> suite; T2 reuses the cold critic in **F-mode**). The two ways feature work re-activates *this* loop:
> (1) a Tier-2 feature introduces a new high-risk axis — registered as a `GAP` row and covered
> (rule/vector) in the same PR (the **bridge rule**), a mini-activation that closes within that PR;
> (2) the periodic whole-tree **drift sweep** finds a regression or a dead rule. Routine feature work does
> **not** run this remediation loop.

---

## Three round types

| Type | Actor | Produces |
|---|---|---|
| **V** — verification build | fresh Opus | instruments (conformance vectors + their primitives; idempotency/batch-binding/replay/darkness tests) + scope-fenced findings it could not fix |
| **C** — cold critic | fresh Opus (never the round's author) | a **mode-aware** audit (V-audit of instruments, or R-audit of a fix) + a numbered `MR_REMEDIATION_DESIGN#<N>.md`, and a registry Status update |
| **R** — remediation | Sonnet | fixes confirmed findings **and tightens the pre-registered instrument assertions** |

**Implementer ≠ critic, always.** A test/fix author inherits their own blind spots; the C round must be a
*fresh* agent. The inherited Payload campaign's failures — a dead rule, a dead lock, an uncommitted tree —
were all green-but-vacuous to their author and only caught by an independent pass. RENEX's signing and
idempotency code is exactly the kind that reads correct and is subtly wrong; do not self-audit it.

---

## The loop

```
   ┌─────────────────────────────────────────────────────────────────────┐
   │  A new fault axis is found  ──►  register it in FAULT_SURFACE.md     │
   │                                   as a GAP row (immediately)         │
   └─────────────────────────────────────────────────────────────────────┘
                                   │
     V (build instrument + surface findings) ──► C audits V (V-audit)
        │  any instrument VACUOUS / PAPERING / INSUFFICIENT ──► V′ (fix instruments) ──► C …
        │  layer VALID + findings CONFIRMED ──► R
        ▼
     R (fix findings; flip each pre-registered tightening point to STRICT) ──► C audits R (R-audit)
        │  fix BROKEN / INTRODUCED-REGRESSION ──► R′ ──► C …
        │  fix CONFIRMED ──► update registry Status ──► check convergence
        ▼
   EXIT (axis → Covered; loop returns to rest) when BOTH clocks are satisfied (below).
```

A round may be V-only, R-only, or both (audit V first, then R). The critic **self-detects its mode** from
the round's artifacts — vector/test files + a findings doc ⇒ V-audit; `src/` fixes ⇒ R-audit — and states
it in one line at the top of its output. The human may override.

---

## Instruments are the acceptance gate (the anti-vacuity rule)

A green test is not coverage. **An instrument earns trust only when its fail-on-bad is personally
reproduced**: revert the control → the instrument goes **red for the claimed reason** → restore → green.
Same for a Semgrep rule: it must be **watched firing on a known-bad fixture** (the
`scripts/semgrep-rule-selftest.mjs` self-test enforces this mechanically). Status in the registry is
*earned this way, never asserted*.

For RENEX specifically, a conformance vector counts only when its **fail-closed negative** is the part
proven — e.g. for FS-CONC-IDEM, the test must show that *without* the idempotency guard the batch
double-executes, and *with* it fires once; for FS-SIGN-BATCHBIND, that a post-signoff mutation makes
verification go red. A vector that only exercises the happy path is vacuous.

**Pre-registered tightening points.** When a V round cannot fully fix a finding it instead **loosens an
assertion and writes the finding** (an honest loosened-with-finding, never papering). The R round that
fixes that finding **must flip the assertion to strict**, and the strict form must pass on the fix **and**
still fail on the pre-fix code (the critic re-confirms both). A fix whose instrument was not tightened — or
whose tightened instrument no longer fails on the old code — is **not closed.**

---

## Two convergence clocks (the critic reports both each round)

1. **Verification-layer validation — a one-time gate.** Every instrument proven **VALID** (non-vacuous,
   genuine fail-on-bad, exercises real code, no mocked system-under-test, no state leak). Until the layer
   is validated, no production remediation built on it is trusted. Re-opened only if a new instrument is
   added that has not itself been validated.
2. **Finding sub-loop — the recurring exit.** **Two consecutive R-audit rounds with zero new HIGH/security
   findings** (LOW/cosmetic only). New high-blast-radius production code **resets** this counter — it must
   be independently audited before the count resumes.

A remediation effort on an axis is **done** when its layer is validated **and** its finding sub-loop has
converged. The critic states the new-finding count by severity each round, separating
verification-regressions from net-new hunts; **zero new HIGH/security is itself the stabilization signal** —
state it explicitly, never manufacture findings to look thorough.

---

## What each round must update (outputs)

1. **The registry** ([`../FAULT_SURFACE.md`](../FAULT_SURFACE.md)) — flip the Status of any axis touched;
   add a `GAP` row for any net-new axis (with FS-ID, severity, and the rule/vector it still needs). The
   registry must reflect the round before hand-off.
2. **A numbered record** (`../history/MR_REMEDIATION_DESIGN#<N>.md`, **N = highest existing + 1**; round 1
   is the first audit) — the per-round design, fail-on-bad recipes, per-finding/per-block verdicts, human
   decisions, and that effort's convergence-clock position. **Immutable** — never edit a prior round's doc.
3. **Policy/gate** ([`/.semgrep`](../../../.semgrep) + `CLAUDE.md`) — any new rule/standard, each citing the
   `FS-ID` it serves, and any new conformance vector. Gate changes are **proposed and wait for human
   approval** (Phase C of the critic charter); the critic does not edit `.semgrep`/`CLAUDE.md` unprompted.

---

## Naming & roles cross-reference

- `#N` numbering is global across the lineage; the latest numbered doc is the round being audited (V) or
  the prior findings a fix targeted (R). The lineage starts empty — round 1 is the first real audit.
- Source-of-truth split (do not blur): **coverage →** `../FAULT_SURFACE.md`; **rules of the loop →** this
  file; **how to run a critic round →** `CRITIC_AUDIT_PROMPT.md`; **build side →**
  `FEATURE_DESIGNER_PROMPT.md`; **per-round record →** `../history/`; **policy/gate →** `CLAUDE.md` +
  `.semgrep`; **instrument contract →** `RENEX_SPEC.md §12` + `conformance/`.
