export const OUTBOX_RETRY_DELAYS_MS = [60_000, 5 * 60_000, 25 * 60_000, 2 * 60 * 60_000, 24 * 60 * 60_000]
export const PERSISTENT_FAILURE_THRESHOLD = 3

export function nextAttemptAt(retryCount: number, now = new Date()): string {
  const index = Math.min(Math.max(retryCount, 1) - 1, OUTBOX_RETRY_DELAYS_MS.length - 1)
  return new Date(now.getTime() + OUTBOX_RETRY_DELAYS_MS[index]).toISOString()
}

export function isPersistentFailure(retryCount: number): boolean {
  return retryCount >= PERSISTENT_FAILURE_THRESHOLD
}
