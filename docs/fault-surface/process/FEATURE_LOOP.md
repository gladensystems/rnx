# Feature Loop — the rulebook for building under the standing immune system

The counterpart to [`AUDIT_LOOP.md`](AUDIT_LOOP.md). Remediation **converges** (drive a known set of
defects to zero and prove each fix; it terminates). Feature work **expands** (add capability without
regressing the invariants the engine must hold — I-1…I-8). This doc defines how an engine feature reaches
**done + safe to merge** given what the apparatus left standing: the gate, the conformance vectors, the
registry, and the standards.

> **You are not re-running the remediation loop.** The apparatus is a **standing immune system** —
> [`checks.yml`](../../../.github/workflows/checks.yml) (semgrep + self-test + suppression audit + tsc +
> lint + conformance suite), the `conformance/` vectors, `CLAUDE.md`, and the
> [`FAULT_SURFACE.md`](../FAULT_SURFACE.md) registry. Feature work runs *against* that system. The heavy
> machinery (cold-critic, numbered MR docs, two convergence clocks) is **reused only at Tier 2** (below),
> not for every change.

---

## The shift: convergence criterion → definition of done

Remediation asks "have both clocks closed?" Feature work asks **"is this done and safe to merge?"** The
answer is a **definition of done**, tiered to the change's risk — not a convergence count.

## The bridge rule (the one invariant that carries the discipline forward)

> **A feature may not introduce an uncovered high-risk axis.** If an engine feature adds one — a new
> session/auth path, a new signing or signoff step, a new metered/billing operation, a new 2FA/intent
> path, a new engine→consumer call site, a new catalogue-resolution path, a new idempotency/lock
> primitive, a new audit writer — it must **register the axis in `FAULT_SURFACE.md` and cover it (a
> Semgrep rule and/or a conformance vector) in the *same* PR.** The registry never goes backwards. This is
> the single non-negotiable carried over from the apparatus.

---

## Risk tiers (the process is sized to the change)

The trigger boundary is the `CLAUDE.md` **"design discussion required before writing"** list. That list
*is* the line between routine and high-risk.

| Tier | What it is | Gate to merge |
|---|---|---|
| **T0 — trivial** | copy, log wording, a config field, docs, a non-risky internal refactor with no behavior change | gate + conformance suite green → PR → merge |
| **T1 — standard feature** | a new analytics read endpoint following an existing pattern, a non-authority helper, a CLI-facing status field — nothing that touches signing, rung gating, or the X path | design proposal (CLAUDE.md format) → build → gate + suite green → self-review vs. standards → PR + **human review** |
| **T2 — high-blast-radius** | anything on the CLAUDE.md "design required" list: session/auth · signing/signoff · 2FA/intent binding · rung gating / catalogue resolution · the X execution / idempotency path · sanitization (paramSchema/outboundPolicy) · native-authority re-check · the audit writer · service/bootstrap credential handling · a change spanning engine + client SDK + control plane | **register the axis in `FAULT_SURFACE.md` first** → build **with the required conformance vector(s)** → gate + suite green → **scoped cold-critic (F-mode)** → PR + **human review** |

When unsure which tier, treat it as the higher one. A T1 that turns out to touch a T2 surface mid-build is
re-classified up — finish it as a T2.

## Definition of done, per tier

**Every tier (the always-on floor):**
- `checks.yml` green: semgrep gate (0 new findings) + the rule self-test (no dead rules) + the suppression
  audit (no unjustified `nosemgrep`), `tsc` 0, lint 0.
- the full conformance + unit suite green.
- **if the engine's persistent state schema changed:** a committed migration whose SQL alters the backing
  store (a green dev run does not prove the prod column exists), once the state store is chosen.
- design-alignment-before-writing honored for anything non-trivial (`CLAUDE.md`).

**T1 adds:** a brief written design proposal (agreed before code), a self-review against the standards
checklist, and human PR review.

**T2 adds, on top of T1:**
1. the **bridge rule** discharged — every new high-risk axis registered in `FAULT_SURFACE.md` and covered
   in the same PR;
2. the **required conformance vector** — if the feature adds a control (signing/verify, batch-binding,
   idempotency guard, rung gate, fail-closed check, native re-check, 2FA/intent binding), it ships with a
   vector whose **fail-closed negative is personally reproduced** (revert → red for the claimed reason →
   restore → green), per `AUDIT_LOOP.md`'s anti-vacuity rule;
3. a **scoped cold-critic pass** (F-mode, below) that comes back clean;
4. human review.

---

## The T2 cold-critic (F-mode)

Reuses [`CRITIC_AUDIT_PROMPT.md`](CRITIC_AUDIT_PROMPT.md) — the same charter, in its **F-mode**.

- **Fresh session, implementer ≠ critic** — exactly as in remediation. The feature's author does not audit it.
- **Scoped to the feature diff** and the axis it claims to cover — *not* a whole-tree sweep.
- **Convergence is one clean scoped pass + human review** — *not* the two-consecutive-clean-rounds clock. A
  finding sends it back to the author; a clean pass + human review closes it.
- The F-auditor verifies: the implementation is correct (not just present); it introduced no regression and
  no new uncovered high-risk axis (bridge rule); any new control's vector is non-vacuous with a reproduced
  fail-closed negative; the gate/standards/invariants hold.

## Drift control (remediation at rest, not gone)

The remediation loop is **at rest**, not deleted. Two mechanisms keep drift from accumulating:
1. **Triggered T2 audits** — every high-blast-radius feature gets its scoped F-mode cold-critic as above.
2. **An occasional whole-tree sweep** — periodically (e.g. every ~N features or on a calendar tick) run a
   full cold-critic sweep over the tree to catch drift the per-PR gate misses (copy-pasted suppressions, a
   rule gone dead, an invariant re-violated). This re-enters the `AUDIT_LOOP.md` machinery for that sweep.

A feature that surfaces a real defect in *existing* code hands it back to the remediation loop (register
the axis/finding in `FAULT_SURFACE.md`); it does not get silently fixed inside an unrelated feature PR.

---

## Deployment cadence

Trunk-based, **PR-per-feature**. `checks.yml` is the **merge gate** (must be green). Human review, then
merge to `main`. The engine is a **self-hosted data-plane service** — its release artifact and deploy path
are the engine's own, distinct from the client package (`@gladensystems/rnx`, separate public npm repo)
and the hosted control plane (separate repo). A change that spans engine + client + control plane is a T2
by definition and coordinates the contract across all three; it never ships a wire-contract change to one
without the others.

## Feature records

A feature's record is its **PR** (design proposal + what shipped + the gate/vector evidence). A **T2
feature additionally gets a numbered cold-critic round** in the shared `history/MR_REMEDIATION_DESIGN#<N>.md`
lineage: the F-mode critic **always** returns a numbered doc (clean pass *or* findings), the designer
remediates against it on the same branch, and the round repeats until clean. The numbered lineage is
therefore **shared by remediation rounds and T2 feature-critic rounds**. T0/T1 features do **not** consume
the numbering; their record is the PR alone.

The **build side** of this loop — how the designer agent plans, delegates to a Sonnet subagent and reviews
the return, owns the vectors, and hands off to the critic — is the standing
[`FEATURE_DESIGNER_PROMPT.md`](FEATURE_DESIGNER_PROMPT.md) charter (the counterpart to
[`CRITIC_AUDIT_PROMPT.md`](CRITIC_AUDIT_PROMPT.md)).

---

## Naming & roles cross-reference

- **Rules of feature work →** this file. **Rules of remediation →** [`AUDIT_LOOP.md`](AUDIT_LOOP.md).
- **How to run a critic round (V / R / F) →** [`CRITIC_AUDIT_PROMPT.md`](CRITIC_AUDIT_PROMPT.md).
- **Coverage source of truth →** [`../FAULT_SURFACE.md`](../FAULT_SURFACE.md) — read by T2 to know what's
  covered, written by T2 when a feature adds an axis.
- **Policy/standards →** `CLAUDE.md` (its "design required" list defines the T2 boundary).
- **The instrument contract →** `RENEX_SPEC.md §12` + [`../../../conformance/`](../../../conformance/).
- **The merge gate →** [`checks.yml`](../../../.github/workflows/checks.yml).
- This is a **first-pass** model — revisit the tier boundaries and the sweep cadence once a few features
  have run through it.
