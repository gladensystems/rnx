import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // The conformance/ parity vectors are the client's instrument layer: they conform the SDK to the
    // engine's pinned wire contracts (projection byte-match, principal-assertion verify, dedup ingest).
    // They run with the unit suite. See docs/fault-surface/FAULT_SURFACE.md.
    include: ['src/**/*.test.ts', 'conformance/**/*.test.ts'],
    environment: 'node',
    // Pre-code skeleton: no vectors yet. An empty suite is a pass, not a CI failure — remove once the
    // first parity vector lands.
    passWithNoTests: true,
  },
})
