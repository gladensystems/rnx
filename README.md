# @gladensystems/rnx

> **RENEX — the execution layer for agentic products.** Ship an agent that takes real, consequential
> actions — send, charge, sign, delete, dispatch — **staged, human-approved, and fired exactly once.** Not
> freestyled.

**Status: coming soon.** `rnx` is the client for RENEX. This repo is public so you can see where it's going;
the package publishes when v0.1 lands. → **[renex.dev](https://renex.dev)**

---

## What RENEX is

Stripe let products move money without becoming a bank. Auth0 let them add login without becoming an identity
provider. **RENEX lets a product ship an agent that *acts* — without building the dangerous part itself.**

It's an embeddable execution-safety primitive for the people *building* agentic products. You embed RENEX,
and every consequential action your agent takes is safe by construction: staged, human-approved, and
cryptographically fired exactly once. The agent holds no credentials, has no session inside your app, and can
only invoke what your catalogue chooses to expose. RENEX sits **on top of** your app's own authority — it
never replaces it.

## What makes it different

- **It governs what the agent can *perceive*, not only what it can *do*.** A capability outside the session's
  rung is *dark* — not denied, *absent*. The agent can't enumerate it, probe it, or reason about it. Most
  tools control the agent's actions; RENEX also shapes what it ever sees.
- **It's a primitive you embed, not a platform you operate.** Built for the developer shipping the product,
  so the capability can *exist* — not for a team standing up a console to administer agents it already runs.
- **Execution is an *event*, not a mode.** Your agent's session is only ever reading or staging. The moment
  of consequence — the send, the charge — is a single, human-authorized, cryptographically bound event it
  passes *through* and falls back out of. Never a state it sits in.

## How it'll feel

```bash
npm i @gladensystems/rnx
rnx init
```

Declare your catalogues, map your payloads, and your product's agent can safely do real things — in minutes,
from the `rnx` CLI. The heavy part — the signing, the staging, the execution — is hosted; you embed the thin
client and configure it.

*(This is the shape of the developer experience, not the final API — it's settling as v0.1 lands.)*

## Status

`rnx` is **pre-release**. This repo is conceptual on purpose: it's here so you can see the model and follow
along. **Watch / star** to get the release, and see the full picture at **[renex.dev](https://renex.dev)**.

Built by **Gladen Systems**.
