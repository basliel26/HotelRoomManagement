import { rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const testRoot = vi.hoisted(() => `${process.env.TEMP ?? process.env.TMPDIR ?? '/tmp'}/hrm-workflow-${Date.now()}`)
const moduleDirectory = fileURLToPath(new URL('.', import.meta.url))

vi.mock('electron', () => ({ app: { getPath: () => testRoot } }))

const {
  initDb,
  upsertRow,
  softDelete,
  listTable,
  getOutbox,
  markOutboxSynced,
  markOutboxError,
  retryOutbox,
  queueIdScan,
  listPendingIdScans,
  markIdScanUploaded
} = await import('./db')

describe('offline workflows (local database to sync queue)', () => {
  beforeAll(async () => {
    vi.stubGlobal('__dirname', moduleDirectory)
    await initDb()
  })

  afterAll(() => {
    rmSync(testRoot, { recursive: true, force: true })
    vi.unstubAllGlobals()
  })

  it('queues an offline check-in, survives a successful sync, then queues checkout', async () => {
    upsertRow('branches', { id: 'branch-1', name: 'Main' })
    upsertRow('room_types', { id: 'type-1', name: 'Standard', base_price: 150, branch_id: 'branch-1' })
    upsertRow('rooms', { id: 'room-1', room_number: '101', room_type_id: 'type-1', branch_id: 'branch-1' })

    const rental = upsertRow('rentals', {
      id: 'rental-1', room_id: 'room-1', receptionist_id: 'user-1', branch_id: 'branch-1',
      customer_name: 'Guest', check_in: '2026-12-10T12:00:00.000Z',
      expected_check_out: '2026-12-12T12:00:00.000Z', daily_rate: 150, status: 'active'
    })

    expect(listTable('rentals', 'branch-1').map(row => row.id)).toEqual(['rental-1'])
    expect(getOutbox(200).some(item => item.table_name === 'rentals' && item.record_id === 'rental-1' && item.op === 'upsert')).toBe(true)

    markOutboxSynced(getOutbox(200).map(item => item.id))
    expect(getOutbox(200)).toHaveLength(0)

    upsertRow('rentals', { ...rental, status: 'checked_out', actual_check_out: '2026-12-12T10:00:00.000Z' })
    const checkout = getOutbox(200).find(item => item.table_name === 'rentals' && item.record_id === 'rental-1')
    expect(checkout).toBeDefined()
    expect(JSON.parse(checkout?.payload ?? '{}')).toMatchObject({ status: 'checked_out', actual_check_out: '2026-12-12T10:00:00.000Z' })
  })

  it('queues room and branch deletions as tombstones', () => {
    markOutboxSynced(getOutbox(200).map(item => item.id))

    softDelete('rooms', 'room-1')
    softDelete('branches', 'branch-1')

    const deletes = getOutbox(200).filter(item => item.op === 'delete')
    expect(deletes.map(item => `${item.table_name}:${item.record_id}`)).toEqual(['rooms:room-1', 'branches:branch-1'])
    for (const item of deletes) expect(JSON.parse(item.payload).deleted_at).toBeTruthy()
    expect(listTable('rooms', 'branch-1')).toHaveLength(0)
  })

  it('defers failed changes until retry and never discards them', () => {
    markOutboxSynced(getOutbox(200).map(item => item.id))
    upsertRow('branches', { id: 'branch-2', name: 'Second' })
    const [item] = getOutbox(200)

    markOutboxError(item.id)
    expect(getOutbox(200)).toHaveLength(0)

    retryOutbox([item.id])
    expect(getOutbox(200).map(row => row.record_id)).toEqual(['branch-2'])
  })

  it('queues an ID scan upload and marks it uploaded after the remote upload', () => {
    const queued = queueIdScan('branch-1', 'rental-1', 'front', '/local/front.jpg')
    expect(listPendingIdScans().map(scan => scan.id)).toContain(queued.id)

    markIdScanUploaded(queued.id, queued.remotePath)

    expect(listPendingIdScans().map(scan => scan.id)).not.toContain(queued.id)
  })
})
