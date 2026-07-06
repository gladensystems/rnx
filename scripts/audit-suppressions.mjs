#!/usr/bin/env node
// audit-suppressions.mjs
// ---------------------------------------------------------------------------
// Surfaces every `nosemgrep` suppression in src/ + conformance/ and flags the
// ones whose justification ASSERTS a security control (signature/signoff, 2FA,
// service credential, fail-closed, rung gating, idempotency). A suppression that
// claims "verified via X" is only as trustworthy as the code behind it — Semgrep
// cannot verify the claim, so this script produces the human-review worklist.
//
// It does NOT decide whether a claim is true. It removes the false confidence of a
// green gate by listing every control-asserting suppression for a human to verify
// against the code. (Born from the Payload Phase-1.5 finding: three OAuth callbacks
// carried `// nosemgrep … authenticated via signed state` over state that was
// base64-encoded, not signed — exactly the FS-SIGN-VERIFY axis.)
//
// Usage:
//   node scripts/audit-suppressions.mjs            # markdown worklist to stdout
//   node scripts/audit-suppressions.mjs --json     # machine-readable
// ---------------------------------------------------------------------------

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const SCAN_DIRS = ['src', 'conformance'].map((d) => join(ROOT, d)).filter(existsSync)
const asJson = process.argv.includes('--json')

// Justification phrases that ASSERT a security control. A suppression matching any
// of these is making a claim that must be verified against the code, not taken on
// faith. Tuned for the CLIENT's trust-boundary controls (verify-before-trust on the
// principal assertion, the returnShape projection, at-least-once dedup, no secret
// leak). Add phrasings as they appear.
const CONTROL_ASSERTIONS = [
  { tag: 'signature',  re: /\b(signature|signed|verif(y|ied)|hmac|timingSafeEqual|jwt\.verify|verifyPrincipalAssertion)\b/i },
  { tag: 'fail-closed',re: /\b(fail[- ]?closed|rejects? when absent|hard reject|expired)\b/i },
  { tag: 'projection', re: /\b(returnShape|project(ion|Return)?|trust[- ]?boundary|drop[- ]?outside)\b/i },
  { tag: 'dedup',      re: /\b(dedup|idempoten|at[- ]?least[- ]?once|record[- ]?id)\b/i },
  { tag: 'secret',     re: /\b(secret|credential|token|redact)\b/i },
  { tag: 'allowlist',  re: /\b(allow[- ]?list|allowlisted|registered (origin|route|base))\b/i },
]

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '__fixtures__') continue
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) walk(full, out)
    else if (/\.(ts|tsx|js|mjs)$/.test(entry)) out.push(full)
  }
  return out
}

const findings = []
for (const dir of SCAN_DIRS) {
  for (const file of walk(dir)) {
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, i) => {
      if (!line.includes('nosemgrep')) return
      const m = line.match(/nosemgrep:\s*(.+)$/i)
      if (!m) return
      // Split "rule-list — justification" on the em-dash (or ` -- `) only — NOT a
      // bare ASCII hyphen, which appears inside rule names (raw-fetch-variable-url).
      const tail = m[1]
      const dash = tail.search(/\s(?:—|--)\s/)
      const rules = (dash === -1 ? tail : tail.slice(0, dash)).trim()
      const justification = dash === -1 ? '' : tail.slice(dash).replace(/^\s*(?:—|--)\s*/, '').trim()

      const assertions = CONTROL_ASSERTIONS.filter((c) => c.re.test(justification)).map((c) => c.tag)
      // A `semgrep.<rule>` token leaking past the em-dash means the multi-rule
      // suppression is non-canonical (em-dash between IDs instead of after both).
      const malformed = /semgrep\.[a-z0-9-]+/i.test(justification)
      // CLAUDE.md requires citing the ENFORCING LINE, not a generic property. A
      // suppression with no justification at all is the worst case.
      const noJustification = justification.length === 0

      findings.push({
        file: relative(ROOT, file).replace(/\\/g, '/'),
        line: i + 1,
        rules: rules.replace(/,?\s*$/, ''),
        justification,
        assertions,
        malformed,
        noJustification,
        priority:
          /unverified-jwt-decode|unsigned-token|fail-open/.test(rules) && assertions.length ? 'HIGH'
          : noJustification ? 'HIGH'
          : assertions.length ? 'MEDIUM'
          : 'LOW',
      })
    })
  }
}

if (asJson) {
  console.log(JSON.stringify(findings, null, 2))
  process.exit(0)
}

const control = findings.filter((f) => f.assertions.length)
const malformed = findings.filter((f) => f.malformed)
const noJust = findings.filter((f) => f.noJustification)
const byPriority = (p) => findings.filter((f) => f.priority === p)

console.log(`# Suppression-integrity audit\n`)
console.log(
  `Scanned \`src/\` + \`conformance/\` — **${findings.length}** \`nosemgrep\` suppression(s), ` +
    `**${control.length}** assert a security control and need human verification.\n`,
)
console.log(
  `> A green Semgrep run says nothing about whether these claims are true. Verify each against the code. ` +
    `Born from the Payload Phase-1.5 OAuth-state finding — the FS-SIGN-VERIFY axis.\n`,
)

if (noJust.length) {
  console.log(`## ⚠ NO JUSTIFICATION — ${noJust.length}\n`)
  console.log(`A \`nosemgrep\` with no \`— reason\` is unreviewable. CLAUDE.md requires citing the enforcing line.\n`)
  console.log(`| Fixed? | Location | Rules |`)
  console.log(`|---|---|---|`)
  for (const f of noJust) console.log(`| ☐ | \`${f.file}:${f.line}\` | ${f.rules} |`)
  console.log('')
}

if (malformed.length) {
  console.log(`## ⚠ NON-CANONICAL FORMAT — ${malformed.length}\n`)
  console.log(`A \`semgrep.<rule>\` token sits past the em-dash. Reformat to \`nosemgrep: semgrep.a, semgrep.b — reason\`.\n`)
  console.log(`| Fixed? | Location | Parsed rule |`)
  console.log(`|---|---|---|`)
  for (const f of malformed) console.log(`| ☐ | \`${f.file}:${f.line}\` | ${f.rules} |`)
  console.log('')
}

for (const p of ['HIGH', 'MEDIUM']) {
  const rows = byPriority(p).filter((f) => f.assertions.length)
  if (!rows.length) continue
  console.log(`## ${p} — ${rows.length}\n`)
  console.log(`| Verified? | Location | Asserts | Justification |`)
  console.log(`|---|---|---|---|`)
  for (const f of rows) {
    console.log(`| ☐ | \`${f.file}:${f.line}\` | ${f.assertions.join(', ')} | ${f.justification.replace(/\|/g, '\\|')} |`)
  }
  console.log('')
}

console.log(`## Verification protocol\n`)
console.log(`For each ☐ row, open the code and confirm the asserted control is (a) present, (b) unconditional`)
console.log(`(no fail-open \`if (secret && …)\`), and (c) accurately described. Then:`)
console.log(`- **Claim true & accurate** → tick ☐, leave the suppression.`)
console.log(`- **Claim true but imprecise** → correct the wording, tick ☐.`)
console.log(`- **Claim false / control absent** → remove the \`nosemgrep\`, let Semgrep re-flag it, implement the real control before re-suppressing.`)

// Gate: a suppression with NO justification is unreviewable and unambiguously bad —
// fail CI on it. Control-asserting suppressions are a human worklist, not a hard
// fail (a real control may back them); they print above but do not exit non-zero.
if (noJust.length) {
  console.error(`\n[suppressions] FAIL — ${noJust.length} nosemgrep suppression(s) with no justification.`)
  process.exit(1)
}
