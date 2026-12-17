import { beforeEach, describe, expect, it, vi } from 'vitest'

type ErrorLike = { message: string; code?: string } | null
type RemoteRow = Record<string, unknown> & { id: string; updated_at: string }
type OutboxItem = {
  id: number
  table_name: string
  record_id: string
  op: 'upsert' | 'delete'
  payload: string
  updated_at: string
  synced_at: string | null
  retry_count: number
}
type AwaitableBuilder = PromiseLike<{ error: ErrorLike; data?: unknown }> & {
  maybeSingle: () => Promise<{ data: unknown; error: ErrorLike }>
}
type ChainableAwaitable = AwaitableBuilder & { eq: () => AwaitableBuilder }
type TableBuilder = {
  select: () => TableBuilder
  order: () => TableBuilder
  gte: (column: string, value: string) => TableBuilder
  eq: (column: string, value: string) => AwaitableBuilder
  range: (from: number, to: number) => Promise<{ data: unknown[]; error: ErrorLike }>
  update: (values: Record<string, unknown>) => ChainableAwaitable
  delete: () => ChainableAwaitable
  upsert: (row: Record<string, unknown>, options: unknown) => Promise<{ error: ErrorLike }>
}

const mocks = vi.hoisted(() => ({
  client: { from: vi.fn(), storage: { from: vi.fn() } },
  outbox: [] as OutboxItem[],
  rows: new Map<string, RemoteRow[]>(),
  meta: new Map<string, string>(),
  updateError: null as ErrorLike,
  deleteError: null as ErrorLike,
  upsertError: null as ErrorLike,
  pullError: null as ErrorLike,
  profileError: null as ErrorLike,
  profileRow: null as Record<string, unknown> | null,
  hardDelete: vi.fn(async () => ({ error: null as ErrorLike })),
  storageUpload: vi.fn<(path: string, file: unknown, options: unknown) => Promise<{ error: ErrorLike }>>(),
  pendingScans: vi.fn(async () => [] as {
    id: string; branch_id: string; rental_id: string; side: 'front' | 'back'
    local_path: string; remote_path: string; created_at: string; uploaded_at: string | null; retry_count: number
  }[]),
  readScan: vi.fn(async () => ({ dataUrl: 'data:image/jpeg;base64,AA', mime: 'image/jpeg', bytes: 2 })),
  scanUploaded: vi.fn(async () => {}),
  scanError: vi.fn(async () => {}),
  dbList: vi.fn<(table: string) => Promise<Record<string, unknown>[]>>(),
  dbUpsert: vi.fn(async () => ({}) as Record<string, unknown>),
  metaGet: vi.fn(async (key: string) => mocks.meta.get(key) ?? ''),
  metaSet: vi.fn(async (key: string, value: string) => { mocks.meta.set(key, value) }),
  getOutbox: vi.fn(async () => [] as OutboxItem[]),
  markSynced: vi.fn(async () => {}),
  markError: vi.fn(async () => {}),
  applyRemote: vi.fn(async () => {})
}))

vi.mock('./supabase', () => ({ supabase: mocks.client, supabaseConfigured: true }))
vi.mock('./db', () => ({
  db: { list: mocks.dbList, upsert: mocks.dbUpsert },
  syncApi: { getOutbox: mocks.getOutbox, markSynced: mocks.markSynced, markError: mocks.markError, applyRemote: mocks.applyRemote },
  meta: { get: mocks.metaGet, set: mocks.metaSet }
}))
vi.mock('./idScans', () => ({
  idCaptureApi: { read: mocks.readScan },
  idScanQueueApi: { pending: mocks.pendingScans, uploaded: mocks.scanUploaded, error: mocks.scanError }
}))

const { runSync } = await import('./sync')

function builderFor(table: string): TableBuilder {
  let watermark: string | null = null
  let pendingError: ErrorLike = null
  const pendingData: unknown = null
  const sortedRows = () => [...(mocks.rows.get(table) ?? [])].sort((a, b) =>
    a.updated_at.localeCompare(b.updated_at) || a.id.localeCompare(b.id)
  )
  const awaitable = (): AwaitableBuilder => {
    const promise = Promise.resolve({ error: pendingError, data: pendingData })
    return Object.assign(promise, {
      maybeSingle: async () => ({ data: pendingData, error: pendingError })
    })
  }
  const chainable = (): ChainableAwaitable => Object.assign(awaitable(), { eq: () => awaitable() })
  const builder: TableBuilder = {
    select: () => { pendingError = null; return builder },
    order: () => builder,
    gte: (_column, value) => { watermark = value; return builder },
    eq: () => awaitable(),
    range: async (from, to) => {
      if (mocks.pullError) return { data: [], error: mocks.pullError }
      const rows = sortedRows().filter(row => !watermark || row.updated_at >= watermark)
      return { data: rows.slice(from, to + 1), error: null }
    },
    update: () => { pendingError = mocks.updateError; return chainable() },
    delete: () => {
      pendingError = mocks.deleteError
      void mocks.hardDelete()
      return chainable()
    },
    upsert: async () => ({ error: mocks.upsertError })
  }
  return builder
}

function outboxDelete(id: number, table: string, recordId: string): OutboxItem {
  return {
    id, table_name: table, record_id: recordId, op: 'delete',
    payload: JSON.stringify({ id: recordId, deleted_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z' }),
    updated_at: '2026-01-01T00:00:00.000Z', synced_at: null, retry_count: 0
  }
}

describe('runSync full flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.outbox.length = 0
    mocks.rows.clear()
    mocks.meta.clear()
    mocks.updateError = null
    mocks.deleteError = null
    mocks.upsertError = null
    mocks.pullError = null
    mocks.profileError = null
    mocks.profileRow = null
    mocks.client.from.mockImplementation((table: string) => builderFor(table))
    mocks.storageUpload.mockImplementation(async () => ({ error: null }))
    mocks.client.storage.from.mockImplementation(() => ({ upload: mocks.storageUpload }))
    mocks.getOutbox.mockImplementation(async () => mocks.outbox)
    mocks.metaGet.mockImplementation(async (key: string) => mocks.meta.get(key) ?? '')
    mocks.metaSet.mockImplementation(async (key: string, value: string) => { mocks.meta.set(key, value) })
    mocks.pendingScans.mockImplementation(async () => [])
    mocks.dbList.mockImplementation(async () => [])
  })

  it('pulls every page over 1000 rows, including rows with tied timestamps', async () => {
    const rows: RemoteRow[] = Array.from({ length: 2505 }, (_, index) => ({
      id: `row-${String(index).padStart(4, '0')}`,
      updated_at: index < 1500 ? '2026-01-01T00:00:00.000Z' : '2026-01-02T00:00:00.000Z',
      name: `Branch ${index}`
    }))
    mocks.rows.set('branches', rows)

    const result = await runSync()

    expect(result).toMatchObject({ pushed: 0, pulled: 2505, scans: 0, error: undefined })
    expect(mocks.applyRemote).toHaveBeenCalledTimes(2505)
    expect(mocks.applyRemote).toHaveBeenCalledWith('branches', rows[0])
    expect(mocks.applyRemote).toHaveBeenCalledWith('branches', rows[2504])
    expect(mocks.metaSet).toHaveBeenCalledWith('last_sync_at', '2026-01-02T00:00:00.000Z')
  })

  it('applies tied timestamp rows again without advancing past the watermark', async () => {
    const first: RemoteRow = { id: 'a', updated_at: '2026-02-01T00:00:00.000Z', name: 'A' }
    const second: RemoteRow = { id: 'b', updated_at: '2026-02-01T00:00:00.000Z', name: 'B' }
    mocks.meta.set('last_sync_at', first.updated_at)
    mocks.rows.set('branches', [first, second])

    const result = await runSync()

    expect(result.error).toBeUndefined()
    expect(mocks.applyRemote).toHaveBeenCalledWith('branches', first)
    expect(mocks.applyRemote).toHaveBeenCalledWith('branches', second)
  })

  it('never hard-deletes when the remote tombstone fails with a network error', async () => {
    mocks.outbox.push(outboxDelete(1, 'rooms', 'room-1'))
    mocks.updateError = { code: 'FETCH_FAILED', message: 'Failed to fetch' }

    const result = await runSync()

    expect(result.error).toContain('rooms delete')
    expect(mocks.hardDelete).not.toHaveBeenCalled()
    expect(mocks.markError).toHaveBeenCalledWith(1)
    expect(mocks.markSynced).not.toHaveBeenCalled()
  })

  it('never hard-deletes when the remote tombstone fails with a permission error', async () => {
    mocks.outbox.push(outboxDelete(2, 'branches', 'branch-2'))
    mocks.updateError = { code: '42501', message: 'permission denied for table branches' }

    const result = await runSync()

    expect(result.error).toContain('branches delete')
    expect(mocks.hardDelete).not.toHaveBeenCalled()
    expect(mocks.markError).toHaveBeenCalledWith(2)
    expect(mocks.markSynced).not.toHaveBeenCalled()
  })

  it('falls back to hard delete only when the deleted_at column is missing', async () => {
    mocks.outbox.push(outboxDelete(3, 'rentals', 'rental-3'))
    mocks.updateError = { code: 'PGRST204', message: "Could not find the 'deleted_at' column of 'rentals'" }

    const result = await runSync()

    expect(result.error).toBeUndefined()
    expect(result.pushed).toBe(1)
    expect(mocks.hardDelete).toHaveBeenCalledTimes(1)
    expect(mocks.markSynced).toHaveBeenCalledWith([3])
  })

  it('uploads a queued ID scan and records the remote path on its rental', async () => {
    const scan = {
      id: 'scan-1', branch_id: 'branch-1', rental_id: 'rental-1', side: 'front' as const,
      local_path: '/local/front.jpg', remote_path: 'branch-1/rental-1/front.jpg',
      created_at: '2026-12-10T00:00:00.000Z', uploaded_at: null, retry_count: 0
    }
    const rental = { id: 'rental-1', branch_id: 'branch-1', customer_id_scan_front: '' }
    mocks.pendingScans.mockImplementation(async () => [scan])
    mocks.dbList.mockImplementation(async (table: string) => table === 'rentals' ? [rental] : [])

    const result = await runSync()

    expect(result.scans).toBe(1)
    expect(mocks.storageUpload).toHaveBeenCalledTimes(1)
    expect(mocks.storageUpload.mock.calls[0][0]).toBe(scan.remote_path)
    expect(mocks.dbUpsert).toHaveBeenCalledWith('rentals', { ...rental, customer_id_scan_front: scan.remote_path })
    expect(mocks.scanUploaded).toHaveBeenCalledWith(scan.id, scan.remote_path)
    expect(mocks.scanError).not.toHaveBeenCalled()
  })

  it('reports a pull error without marking sync complete', async () => {
    mocks.pullError = { message: 'Row-level security policy violated' }

    const result = await runSync()

    expect(result.error).toContain('branches pull')
    expect(result.pulled).toBe(0)
    expect(mocks.applyRemote).not.toHaveBeenCalled()
    expect(mocks.metaSet).not.toHaveBeenCalled()
  })
})
