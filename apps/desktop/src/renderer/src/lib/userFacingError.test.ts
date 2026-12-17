import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userFacingError } from './userFacingError'

describe('userFacingError', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      localStorage: { getItem: vi.fn(() => null) }
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('maps a branch deletion constraint to an actionable message', () => {
    const result = userFacingError(
      new Error('Cannot delete this branch while it has rooms, room types, or rentals.'),
      'Could not delete the branch.',
      'Delete branch'
    )

    expect(result).toBe('This branch still has rooms, room types, or reservations. Remove or reassign them before deleting the branch.')
  })

  it('maps database uniqueness errors without exposing database details', () => {
    const result = userFacingError(
      { code: '23505', message: 'duplicate key value violates unique constraint' },
      'Could not save this branch.',
      'Save branch'
    )

    expect(result).toBe('A record with these details already exists. Review the information and try again.')
  })

  it('maps network failures and uses the caller fallback for unknown errors', () => {
    expect(userFacingError('Failed to fetch', 'Could not save this branch.', 'Save branch'))
      .toBe('We couldn’t connect to the service. Check your internet connection and try again.')
    expect(userFacingError(new Error('unexpected'), 'Could not save this branch.', 'Save branch'))
      .toBe('Could not save this branch.')
  })
})
