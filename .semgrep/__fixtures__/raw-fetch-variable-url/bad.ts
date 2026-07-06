// known-bad fixture for: raw-fetch-variable-url [FS-ABUSE-SSRF]
export async function callConsumerRoute(targetUrl: string, body: unknown) {
  // BAD: non-literal URL — steerable at internal/metadata endpoints (SSRF).
  return fetch(targetUrl, { method: 'POST', body: JSON.stringify(body) })
}
