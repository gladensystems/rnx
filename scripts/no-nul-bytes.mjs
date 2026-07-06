// Gate ratchet — NO tracked TEXT file may contain a NUL (0x00) byte.
//
// A literal NUL makes git classify the file as BINARY, so its diff stops rendering as text and code
// review goes blind on it — a real hazard on a security codebase whose whole discipline is "diffs are
// reviewable." NULs usually come from a typed unicode escape (backslash-u + four zeros) collapsing to a
// real 0x00 byte in an authoring/shell pipeline. When you need a literal NUL at runtime, build it from a
// char code; never type the escape into a tool argument. Wired into `npm run check`.
//
// (Ported from the RENEX engine's gate; the mechanism is repo-agnostic.)

import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'

// Extensions whose files are legitimately binary — a NUL there is expected, so they are not scanned.
const BINARY_EXT = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'icns',
  'pdf', 'zip', 'gz', 'tar', 'tgz', 'br',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'mp3', 'mp4', 'mov', 'wav', 'ogg', 'webm',
  'wasm', 'node', 'bin', 'exe', 'dll', 'so', 'dylib',
])

const isBinaryPath = (f) => {
  const dot = f.lastIndexOf('.')
  if (dot < 0) return false
  return BINARY_EXT.has(f.slice(dot + 1).toLowerCase())
}

const files = execSync('git ls-files', { encoding: 'utf8' })
  .split('\n')
  .filter((f) => f.length > 0 && !isBinaryPath(f))

const offenders = files.filter((f) => readFileSync(f).includes(0x00))

if (offenders.length > 0) {
  console.error(
    '[no-nul-bytes] FAIL — NUL (0x00) byte(s) in tracked text file(s) (git treats the file as binary, ' +
      'blinding diff review):\n  ' + offenders.join('\n  '),
  )
  process.exit(1)
}

console.log(`[no-nul-bytes] OK — scanned ${files.length} tracked text files; no NUL bytes.`)
