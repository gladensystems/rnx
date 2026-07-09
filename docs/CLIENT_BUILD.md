# CLIENT_BUILD — `@gladensystems/rnx`: the thin, integrator-embedded client that maps the integrator's app onto a RENEX catalogue, **owns the client-side trust boundary** (returnShape projection + verify-before-trust), and exposes the ingest the engine fires into — **against wire contracts the engine has already frozen**

> Build brief for the **public** client repo (`github.com/gladensystems/rnx`). The sibling docs govern:
> the engine (`renex`, private) pins every contract here; the control plane (`renex-control-plane`, private)
> mints/signs the artifacts the client verifies. This client is **thin by design** — it holds **no gating,
> no rung logic, no signing authority, no session**. It maps payloads, projects returns at the trust
> boundary, verifies what the engine sends, and dedups what it ingests. Everything consequential lives in
> the engine. See the engine's [`SEAM_CLOSING.md`](../../renex/docs/fault-surface/briefs/SEAM_CLOSING.md)
> Track C, which this brief is the full expansion of.

## What the client is (and is not)

The integrator's **entire** touchpoint: `npm i @gladensystems/rnx` → `rnx init` → declare catalogues, map
payloads → done in minutes. The heavy part (signing, staging, the R/N/X ladder, catalogue darkness, the audit
trail) is **hosted in the engine**. The client is the glue in the integrator's process.

**It is NOT** the agent, and it is NOT in the agent's path — the agent talks only to the engine (I-2). The
client runs **inside the integrator's app**, where it does four things and nothing more:

1. **Author config** — `rnx init` scaffolds + validates the catalogue/config file.
2. **Map payloads** — bind catalogue tools to the integrator's own routes and data.
3. **Guard the trust boundary** — project returns to `returnShape` **before** consequential data ever leaves
   the integrator's process into RENEX; verify the engine's principal assertion on inbound calls.
4. **Ingest** — receive fired X records (and consent events), verify + dedup, hand to the integrator's system
   of record.

## The keystone dependency — `@gladensystems/renex-contract` (BUNDLED)

**Do not re-declare the wire types by hand.** All four contracts below are pinned in the engine and published
as the shared package **`@gladensystems/renex-contract`** (schemas + the versioned artifact types + the
reference verifier/projector + the verify-before-read token codec). The client **mirrors it** — this is what
makes "the SDK must mirror the engine field-for-field" *true by construction* instead of by discipline.
Standing up `renex-contract` (extraction from the engine) is this repo's **first task**; no client runtime code
lands before it.

### Distribution — BUNDLE the contract into the published client (decided)

The client ships **self-contained**: `renex-contract` is **inlined into the client's published artifact at
build time**, not resolved by integrators as a separate package. `npm i @gladensystems/rnx` installs **one**
package; there is no second `@gladensystems/renex-contract` in the integrator's tree.

- **Why bundle, not a transitive dep:** (1) **DX** — the thin client's whole promise is "install one thing,
  done"; (2) **version-lock** — bundling freezes the *exact* contract version into each client release, so the
  client and the contract it mirrors can never version-skew inside an integrator's `node_modules`. The drift
  the contract exists to prevent cannot reappear at the install boundary.
- **Mechanism:** `renex-contract` is a **build-time dependency**; the client's build (tsup/esbuild) tree-shakes
  and inlines its source (and `zod`) into `dist/`. The client **re-exports** the contract types integrators
  need on their own routes (the principal-assertion verifier, the ingest record types) from its own public API
  — integrators import from `@gladensystems/rnx`, never a second package. Ship only `dist/` + `.d.ts` in
  `files`; the contract never appears as a nested package. *(Fallback if no bundler is wired yet:
  `bundledDependencies` — packs the installed copy into the tarball; simpler, larger, keeps a nested module.)*
- **Version coordination:** the published client pins an **exact** contract version (bundled = frozen). A wire
  change = publish a new `renex-contract` → rebuild + republish the client. The **engine and control plane
  (private) consume the contract from the registry normally** — only the public client bundles.
- **Dev:** workspace / `file:` link to the local contract while iterating; the release build inlines the
  versioned copy.

## The trust boundary the client OWNS (the load-bearing part)

Everything else is plumbing; this is the reason the client is security-relevant at all.

### 1. Client-side returnShape projection — the guarantee [FS-EXPOSE-INGEST / B1]
The engine ships a **backstop** (`projectReturn`, engine `call/project.ts`) that drops anything outside a
tool's declared `returnShape`. But the *guarantee* that consequential data outside the shape **never enters
RENEX at all** can only live **here**, at the integrator's boundary — the engine brokers the call, so it cannot
be the guarantee. The client projects the consumer route's return **to the declared paths before returning it
across the wire.** Reimplement the pinned grammar **exactly** (dotted object paths; arrays map the remaining
path over each element; declaring a path allows that subtree; no wildcards, no array indexing; **default-empty
⇒ nothing crosses**). A projection that over-includes leaks PII the session never created (§2 custody); one
that under-includes silently breaks tools. **Conformance:** a fixture whose projection must byte-match the
engine's `projectReturn` over the same input — drift fails the build.

### 2. Verify-before-trust on the principal assertion [FS-SIGN-VERIFY / FS-AC-NATIVE]
Every engine→consumer call carries a signed **principal assertion** (`renex/principal-assertion@1`). On the
integrator's routes the client MUST, in order: (a) verify the signature against the engine's published public
key **before reading any claim** (the reference verifier is `verifyPrincipalAssertion`); (b) enforce `exp`
against the clock — a verified-but-expired assertion **fails closed**; (c) hand the resolved `(principalType,
principalRef)` to the integrator so **their** ACL re-check runs — that decision is **authoritative** (I-1,
§10). The client authenticates the conveyance; it never widens scope. The assertion rides the
`X-RNX-Principal-Assertion` header (or the body field per the tool's `principalConveyance`).

### 3. At-least-once ingest with dedup [FS-AUDIT-DELIVERY / B2]
The engine POSTs fired X records to the integrator's ingest at **`/renex/deliver`** and reconcile queries to
**`/renex/reconcile/{idempotencyKey}`** — the client **exposes both endpoints**. Delivery is **at-least-once**:
the client MUST **dedup on `record.idempotencyKey`** (X) / `contentHash` (consent) and return the durable ack
only once the record is **durably** stored (drives the engine's delete-on-ack; a non-durable receipt must NOT
ack). Verify the record's Transit signature + its principal assertion before storing (native re-check). The
record shape is `DeliveredXRecord` / `DeliveredConsentEvent` from the contract package.

### 4. Never hold or leak a secret [FS-EXPOSE-SECRET]
The client holds **no** bootstrap/service credential and **no** signing key. It never logs a connection string,
token, or assertion. The agent holds no credentials and no session inside the app — the client must not create
one.

## Surfaces to build

| Module | Mirrors (engine contract via `renex-contract`) | Job |
|---|---|---|
| `rnx init` CLI + config authoring | `engineConfigSchema` (`.strict()`) | Scaffold the config; validate locally; default `paramSchema` `additionalProperties:false`; reject reserved `renex_` tool names |
| Payload mapping | `toolSchema` — `routeBinding`, `commitRouteBinding`, `principalConveyance`, `returnShape`, `consequenceWeight` | Bind catalogue tools to the integrator's routes/data |
| Projection guard | `projectReturn` grammar | §Trust-boundary #1 — the client-side guarantee |
| Principal-assertion middleware | `verifyPrincipalAssertion` + `principalAssertionClaimsSchema@1` | §Trust-boundary #2 — verify inbound engine calls |
| Ingest endpoints (`/renex/deliver`, `/renex/reconcile/{id}`) | `DeliveredXRecord` / `DeliveredConsentEvent`, `LandedResult` | §Trust-boundary #3 — dedup + native re-check |
| Session-token carrier | `renex/session@1` | Present the RENEX session token on the agent surface (minted by the CP AS, never the client) |
| Connection-string + standalone connect UX | `RNX <org> <handle> <disc?>` grammar; `renex/blessing@1` | Format/parse the public connection string; the standalone connect flow |
| Analytics reads | `capacity` / `health` / `subscription` view schemas | Read the app-handle-scoped Analytics pulls |

## The cross-repo rule (T2 — non-negotiable)

Any wire change spans **engine + client + control plane**. **Never ship one side alone.** A change here that
needs a new/required field is coordinated across all three via a `renex-contract` version bump; the artifact
`typ`s are versioned (`@1`) precisely so a shape change is a new version, never a silent reinterpretation.

## Definition of done

- `renex-contract` extracted, published (or workspace-linked), and the sole source of wire types — **zero
  hand-copied schemas.**
- The four trust-boundary controls implemented, each with a test: projection **byte-matches** the engine
  backstop; a forged/expired assertion **fails closed**; a duplicate delivery is **deduped** and acked once.
- A round-trip conformance test against the engine's reference: engine mints a principal assertion → client
  verifies it; engine `projectReturn` and client projection agree over a shared corpus.
- `rnx init` produces a config the engine's loader accepts (run it against the engine's `config/load.ts`).
- No secret is ever logged; the client depends on no engine-private module.

## Explicitly out of scope

- Any gating, rung, signing, staging, or session logic — that is the engine's, always (I-1/I-2).
- Minting access tokens, blessings, or signoffs — that is the **control plane's** (`renex-control-plane`).
- The §15 client extensions (richer projection grammar, per-tool consumer bases) — parked with the engine's
  Tier C until grounded in real R-mode usage.
