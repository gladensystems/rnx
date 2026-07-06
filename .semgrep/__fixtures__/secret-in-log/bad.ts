// known-bad fixture for: secret-in-log [FS-EXPOSE-SECRET]
export function bootstrap(bootstrapCredential: string) {
  // BAD: writes signing/credential material to a log.
  console.log('bootstrapping engine with credential', bootstrapCredential)
}
