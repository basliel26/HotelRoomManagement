import { describe, expect, it, vi } from 'vitest'
import { deleteRemoteRecord } from './remoteDelete'

describe('deleteRemoteRecord', () => {
  it('uses a hard delete only when the remote schema lacks deleted_at', async () => {
    const markDeleted = vi.fn().mockResolvedValue({
      error: { code: 'PGRST204', message: "Could not find the 'deleted_at' column in the schema cache" }
    })
    const hardDelete = vi.fn().mockResolvedValue({ error: null })

    await expect(deleteRemoteRecord(markDeleted, hardDelete)).resolves.toBeUndefined()
    expect(hardDelete).toHaveBeenCalledOnce()
  })

  it('does not fall back to hard delete for network or permission errors', async () => {
    const failure = { code: '42501', message: 'permission denied' }
    const markDeleted = vi.fn().mockResolvedValue({ error: failure })
    const hardDelete = vi.fn().mockResolvedValue({ error: null })

    await expect(deleteRemoteRecord(markDeleted, hardDelete)).rejects.toBe(failure)
    expect(hardDelete).not.toHaveBeenCalled()
  })

  it('keeps a failed hard delete as an error', async () => {
    const failure = { code: 'PGRST204', message: "Could not find the 'deleted_at' column" }
    const deleteFailure = { code: '42501', message: 'permission denied' }
    const markDeleted = vi.fn().mockResolvedValue({ error: failure })
    const hardDelete = vi.fn().mockResolvedValue({ error: deleteFailure })

    await expect(deleteRemoteRecord(markDeleted, hardDelete)).rejects.toBe(deleteFailure)
  })
})
