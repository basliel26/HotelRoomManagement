import initSqlJs from 'sql.js'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getFailedOutbox, getPendingOutbox, markOutboxError, retryOutbox } from './outbox'

const now = new Date('2026-12-10T00:00:00.000Z')

function insert(id: number, recordId: string, retryCount: number, nextAttemptAt: string | null, syncedAt: string | null = null) {
  database.run(`insert into sync_outbox
    (id, table_name, record_id, op, payload, updated_at, synced_at, retry_count, next_attempt_at)
    values (?, 'rooms', ?, 'upsert', '{}', '2026-12-01', ?, ?, ?)`,
  [id, recordId, syncedAt, retryCount, nextAttemptAt])
}

function readAttempt(id: number) {
  const result = database.exec(`select retry_count, next_attempt_at from sync_outbox where id=${id}`)[0]
  return { retryCount: Number(result.values[0][0]), nextAttemptAt: String(result.values[0][1]) }
}

let database: initSqlJs.Database
const sqlJsDirectory = join(fileURLToPath(new URL('.', import.meta.url)), '../../node_modules/sql.js/dist')

describe('sync outbox retry policy', () => {
  beforeAll(async () => {
    const SQL = await initSqlJs({ locateFile: file => join(sqlJsDirectory, file) })
    database = new SQL.Database()
    database.run(`
      create table sync_outbox (
        id integer primary key,
        table_name text not null,
        record_id text not null,
        op text not null,
        payload text not null,
        updated_at text not null,
        synced_at text,
        retry_count integer not null default 0,
        next_attempt_at text
      )
    `)
  })

  beforeEach(() => database.run('delete from sync_outbox'))

  afterAll(() => database?.close())

  it('selects untried rows before repeatedly failing older rows', () => {
    insert(1, 'blocked', 2, '2026-12-10T00:01:00.000Z')
    insert(2, 'newer-1', 0, null)
    insert(3, 'newer-2', 0, null)
    insert(4, 'retried', 1, '2026-12-09T23:59:00.000Z')

    expect(getPendingOutbox(database, 2, now).map(row => row.record_id)).toEqual(['newer-1', 'newer-2'])
  })

  it('skips deferred failures until their next attempt time is due', () => {
    insert(1, 'deferred', 3, '2026-12-10T01:00:00.000Z')
    insert(2, 'ready', 3, '2026-12-09T23:00:00.000Z')

    expect(getPendingOutbox(database, 10, now).map(row => row.record_id)).toEqual(['ready'])
    expect(getPendingOutbox(database, 10, new Date('2026-12-10T02:00:00.000Z')).map(row => row.record_id)).toEqual(['deferred', 'ready'])
  })

  it('schedules the next attempt with exponential backoff', () => {
    insert(1, 'failing', 0, null)

    markOutboxError(database, 1, now)

    expect(readAttempt(1)).toEqual({ retryCount: 1, nextAttemptAt: '2026-12-10T00:01:00.000Z' })

    markOutboxError(database, 1, now)
    expect(readAttempt(1)).toEqual({ retryCount: 2, nextAttemptAt: '2026-12-10T00:05:00.000Z' })
  })

  it('lists persistent failures without dropping the queued payload', () => {
    insert(1, 'persistent', 4, '2026-12-11T00:00:00.000Z')
    insert(2, 'recovering', 1, null)
    insert(3, 'synced', 5, null, '2026-12-09T00:00:00.000Z')

    const failed = getFailedOutbox(database)

    expect(failed.map(row => row.record_id)).toEqual(['persistent'])
    expect(failed[0].payload).toBe('{}')
  })

  it('forces an immediate retry without deleting queued rows', () => {
    insert(1, 'persistent', 4, '2026-12-11T00:00:00.000Z')
    insert(2, 'other', 3, '2026-12-11T00:00:00.000Z')
    insert(3, 'synced', 5, '2026-12-11T00:00:00.000Z', '2026-12-09T00:00:00.000Z')

    retryOutbox(database, [1])

    expect(getPendingOutbox(database, 10, now).map(row => row.record_id)).toEqual(['persistent'])
    expect(getFailedOutbox(database).map(row => row.record_id)).toEqual(['persistent', 'other'])

    retryOutbox(database)

    expect(getPendingOutbox(database, 10, now).map(row => row.record_id)).toEqual(['other', 'persistent'])
    expect(getFailedOutbox(database)).toHaveLength(2)
  })
})
