// known-bad fixture for: fail-open-secret-guard [FS-AUTH-FAILCLOSED]
export function verifyServiceCredential(secret: string | undefined): boolean {
  // BAD: missing secret takes the ALLOW branch — I-7 requires fail-closed.
  if (!secret) {
    return true
  }
  return secret === process.env.RENEX_SERVICE_CREDENTIAL
}
