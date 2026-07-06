// known-bad fixture for: unsafe-any-cast [FS-BUILD-ANY]
export function principalRole(session: unknown): string {
  // BAD: erases the session/principal contract the engine signs over.
  return (session as any).principal.role
}
