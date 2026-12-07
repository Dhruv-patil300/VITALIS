/**
 * A client-owned id for meals, workouts and any future records.
 * `crypto.randomUUID` only exists in a secure context, and a phone on the LAN
 * loads the app over plain HTTP, so fall back instead of crashing.
 */
export function newId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined
  if (cryptoApi?.randomUUID) {
    try {
      return cryptoApi.randomUUID()
    } catch {
      // fall through
    }
  }
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
