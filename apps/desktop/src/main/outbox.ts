import type initSqlJs from 'sql.js'
import type { SyncOutboxItem } from '@hrm/domain'
import { nextAttemptAt, PERSISTENT_FAILURE_THRESHOLD } from './outboxPolicy'

function readRows(database: initSqlJs.Database, sql: string, values: initSqlJs.SqlValue[]): SyncOutboxItem[] {
  const statement = database.prepare(sql)
  try {
    statement.bind(values)
    const rows = []
    while (statement.step()) rows.push(statement.getAsObject())
    return rows as unknown as SyncOutboxItem[]
  } finally {
    statement.free()
  }
}

export function getPendingOutbox(database: initSqlJs.Database, limit: number, now = new Date()): SyncOutboxItem[] {
  return readRows(database, `
    select * from sync_outbox
    where synced_at is null and (next_attempt_at is null or next_attempt_at <= ?)
    order by retry_count asc, id asc
    limit ?
  `, [now.toISOString(), limit])
}

export function getFailedOutbox(database: initSqlJs.Database, limit = 200): SyncOutboxItem[] {
  return readRows(database, `
    select * from sync_outbox
    where synced_at is null and retry_count >= ?
    order by retry_count desc, id asc
    limit ?
  `, [PERSISTENT_FAILURE_THRESHOLD, limit])
}

export function markOutboxError(database: initSqlJs.Database, id: number, now = new Date()) {
  const current = readRows(database, 'select retry_count from sync_outbox where id=?', [id])[0]
  if (!current) return
  const retryCount = Number(current.retry_count) + 1
  database.run('update sync_outbox set retry_count=?, next_attempt_at=? where id=?',
    [retryCount, nextAttemptAt(retryCount, now), id])
}

export function retryOutbox(database: initSqlJs.Database, ids: number[] = []) {
  if (ids.length) {
    const placeholders = ids.map(() => '?').join(',')
    database.run(`update sync_outbox set next_attempt_at=null where synced_at is null and id in (${placeholders})`, ids)
    return
  }
  database.run('update sync_outbox set next_attempt_at=null where synced_at is null')
}
