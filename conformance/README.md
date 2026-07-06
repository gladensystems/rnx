# conformance/ — the client's parity vectors

These are the client's **instrument layer**: behavioral tests that *conform* the SDK to the wire contracts the
RENEX engine has already pinned. Semgrep catches syntactic shapes; these prove the semantic controls that make
the client security-relevant. Each vector ships with a **reproduced fail-closed negative** (revert the control
→ red for the claimed reason → restore → green) — a green vector with no reproduced fail-on-bad is not coverage
(see `../docs/fault-surface/FAULT_SURFACE.md`).

## The vectors owed (from `docs/CLIENT_BUILD.md`)

1. **projection-parity** [FS-EXPOSE-INGEST] — the client's `returnShape` projection must **byte-match** the
   engine's `projectReturn` (from `@gladensystems/renex-contract`) over a shared input corpus. Negative: make
   the projection a passthrough → an over-returned field outside the shape reaches the wire → red.
2. **assertion-verify** [FS-SIGN-VERIFY / FS-AUTH-TOKENEXP] — the engine mints a principal assertion; the
   client verifies signature-before-claims and enforces `exp` fail-closed. Negatives: a forged signature →
   reject; a verified-but-expired assertion → reject.
3. **ingest-dedup** [FS-AUDIT-DELIVERY] — a duplicate delivery (same `idempotencyKey`) is processed exactly
   once, and the durable ack is returned only after the record is durably stored. Negative: drop the dedup →
   double-process.

Vectors run with the unit suite (`npm test`) and in CI. Until the first lands, `passWithNoTests` keeps the
suite green (see `vitest.config.ts`).
