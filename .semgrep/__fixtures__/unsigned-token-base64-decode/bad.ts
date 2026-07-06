// known-bad fixture for: unsigned-token-base64-decode [FS-SIGN-VERIFY]
export function readSessionClaims(token: string) {
  // BAD: base64 is an encoding, not a signature — claims are attacker-controlled.
  const payload = JSON.parse(atob(token.split('.')[1]))
  return payload
}
