// known-bad fixture for: unverified-jwt-decode [FS-SIGN-VERIFY]
import jwt from 'jsonwebtoken'

export function principalFromToken(token: string) {
  // BAD: reads claims without verifying the signature — forged tokens trusted.
  const claims = jwt.decode(token)
  return claims
}
