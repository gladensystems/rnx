#!/usr/bin/env node
/**
 * Semgrep rule self-test — the dead-rule guard.
 *
 * For every committed known-bad fixture under `.semgrep/__fixtures__/<rule-id>/`,
 * assert the gate actually FIRES `<rule-id>` on it. A rule that matches nothing is
 * worse than no rule — it manufactures false confidence (the Payload `payload-create-
 * always-true` lesson: a live ERROR rule that bound nothing for a whole phase).
 *
 * Also reports gate rules that have NO fixture (coverage gaps) — informational, not
 * failing, so coverage can grow without blocking.
 *
 * Exit 1 if any fixtured rule fails to fire. Usage: `node scripts/semgrep-rule-selftest.mjs`
 */
import { execSync } from 'node:child_process'
import { readdirSync, existsSync, readFileSync } from 'node:fs'

const CONFIG = '.semgrep/rnx-audit.yml'
const FIXTURES_DIR = '.semgrep/__fixtures__'

const ruleId = (checkId) => String(checkId).split('.').pop() // 'semgrep.foo' -> 'foo'

// All rule ids declared in the gate (for the coverage report).
const declaredRules = [
  ...readFileSync(CONFIG, 'utf8').matchAll(/^\s*- id:\s*([A-Za-z0-9-]+)/gm),
].map((m) => m[1])

const fixturedRules = existsSync(FIXTURES_DIR)
  ? readdirSync(FIXTURES_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  : []

if (fixturedRules.length === 0) {
  console.error('[selftest] no fixtures found under', FIXTURES_DIR)
  process.exit(1)
}

// One semgrep run over all fixtures; map which rule fired in which fixture dir.
const raw = execSync(`semgrep --config ${CONFIG} ${FIXTURES_DIR} --json --metrics=off`, {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, PYTHONUTF8: '1' },
})
const results = JSON.parse(raw).results ?? []

// rule-id -> Set(fixture-dir it fired in)
const firedIn = new Map()
for (const r of results) {
  const rid = ruleId(r.check_id)
  const m = String(r.path).replace(/\\/g, '/').match(/__fixtures__\/([^/]+)\//)
  if (!m) continue
  if (!firedIn.has(rid)) firedIn.set(rid, new Set())
  firedIn.get(rid).add(m[1])
}

let failed = 0
console.log('Semgrep rule self-test\n')
for (const rid of fixturedRules.sort()) {
  const ok = firedIn.get(rid)?.has(rid)
  console.log(`  ${ok ? '✓' : '✗ DEAD'}  ${rid}`)
  if (!ok) failed++
}

const noFixture = declaredRules.filter((r) => !fixturedRules.includes(r)).sort()
if (noFixture.length) {
  console.log(`\n  (coverage gap — ${noFixture.length} rule(s) without a fixture: ${noFixture.join(', ')})`)
}

if (failed) {
  console.error(`\n[selftest] FAIL — ${failed} fixtured rule(s) did not fire on their known-bad fixture.`)
  process.exit(1)
}
console.log(`\n[selftest] OK — all ${fixturedRules.length} fixtured rule(s) fire on their known-bad fixture.`)
