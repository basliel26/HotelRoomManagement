import { describe, expect, it } from 'vitest'
import { isPersistentFailure, nextAttemptAt, OUTBOX_RETRY_DELAYS_MS } from './outboxPolicy'

describe('outbox retry policy', () => {
  it('increases the delay with each failure and caps it at one day', () => {
    const now = new Date('2026-12-10T00:00:00.000Z')
    const expected = OUTBOX_RETRY_DELAYS_MS.map(delay => new Date(now.getTime() + delay).toISOString())

    expect([1, 2, 3, 4, 5].map(count => nextAttemptAt(count, now))).toEqual(expected)
    expect(nextAttemptAt(50, now)).toBe(expected[expected.length - 1])
  })

  it('treats the first attempt as one minute and never schedules in the past', () => {
    const now = new Date('2026-12-10T00:00:00.000Z')
    expect(nextAttemptAt(0, now)).toBe('2026-12-10T00:01:00.000Z')
  })

  it('flags repeated failures as persistent', () => {
    expect(isPersistentFailure(1)).toBe(false)
    expect(isPersistentFailure(3)).toBe(true)
    expect(isPersistentFailure(9)).toBe(true)
  })
})
