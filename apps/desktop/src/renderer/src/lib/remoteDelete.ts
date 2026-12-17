type RemoteResult = { error: unknown | null }
type RemoteOperation = () => PromiseLike<RemoteResult>

function isDeletedAtColumnMissing(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false

  const record = error as Record<string, unknown>
  return (record.code === '42703' || record.code === 'PGRST204')
    && typeof record.message === 'string'
    && /\bdeleted_at\b/i.test(record.message)
}

export async function deleteRemoteRecord(
  markDeleted: RemoteOperation,
  hardDelete: RemoteOperation
): Promise<void> {
  const { error } = await markDeleted()
  if (!error) return
  if (!isDeletedAtColumnMissing(error)) throw error

  const { error: deleteError } = await hardDelete()
  if (deleteError) throw deleteError
}
