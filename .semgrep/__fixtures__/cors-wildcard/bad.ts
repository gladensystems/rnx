// known-bad fixture for: cors-wildcard [FS-AUTH-CORS]
interface Res {
  setHeader(name: string, value: string): void
}

export function applyCors(res: Res) {
  // BAD: wildcard origin on a credentialed surface.
  res.setHeader('Access-Control-Allow-Origin', '*')
}
