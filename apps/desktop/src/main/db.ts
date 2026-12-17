import initSqlJs from 'sql.js'
import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'
import type { DatabaseTableMap, DatabaseTableName, DatabaseWriteTableName, IdScanUpload, SyncOutboxItem } from '@hrm/domain'
import { getFailedOutbox as readFailedOutbox, getPendingOutbox, markOutboxError as recordOutboxError, retryOutbox as resetOutboxRetries } from './outbox'

type SqlValue = initSqlJs.SqlValue
type SqlRow = Record<string, SqlValue>

const TABLE_COLUMNS = {
  branches: ['id','name','location','phone','created_at','updated_at','deleted_at'],
  profiles: ['id','username','full_name','role','branch_id','created_at','updated_at','deleted_at'],
  room_types: ['id','name','base_price','branch_id','created_at','updated_at','deleted_at'],
  rooms: ['id','room_number','room_type_id','branch_id','floor','notes','created_at','updated_at','deleted_at'],
  rentals: ['id','room_id','receptionist_id','branch_id','customer_name','customer_phone','customer_id_number','customer_id_scan_front','customer_id_scan_back','check_in','expected_check_out','actual_check_out','daily_rate','total_amount','payment_method','status','notes','created_at','updated_at','deleted_at'],
  breakfast_types: ['id','name','price','branch_id','is_active','created_at','updated_at','deleted_at'],
  meal_services: ['id','rental_id','branch_id','meal_type','room_id','breakfast_type_id','item_name','item_price','service_date','delivery_method','served_by','served_at','notes','created_at','updated_at','deleted_at','is_complimentary','pickup_status','picked_up_by','picked_up_at'],
  rental_payments: ['id','rental_id','branch_id','receptionist_id','payment_type','amount','payment_method','paid_at','note','created_at','updated_at','deleted_at']
} as const satisfies Record<DatabaseWriteTableName, readonly string[]>

const SOFT_DELETE_TABLES = ['branches','room_types','rooms','rentals','breakfast_types','meal_services','rental_payments'] as const

let db: initSqlJs.Database | undefined
let dbPath: string

export function getDb(): initSqlJs.Database {
  if (!db) throw new Error('db not initialized')
  return db
}

export async function initDb() {
  const dir = join(app.getPath('userData'), 'data')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  dbPath = join(dir, 'hrm.db')
  const SQL = await initSqlJs({
    locateFile: (file: string) => join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', file)
  })
  if (existsSync(dbPath) && readFileSync(dbPath).length > 0) {
    db = new SQL.Database(readFileSync(dbPath))
  } else {
    db = new SQL.Database()
  }
  db.exec('pragma journal_mode = WAL')
  db.exec('pragma foreign_keys = ON')
  migrate()
  saveDb()
  return db
}

function saveDb() {
  writeFileSync(dbPath, Buffer.from(getDb().export()))
}

function migrate() {
  const database = getDb()
  database.exec(`
    create table if not exists meta (key text primary key, value text not null);
    create table if not exists sync_outbox (
      id integer primary key autoincrement,
      table_name text not null,
      record_id text not null,
      op text not null,
      payload text not null,
      updated_at text not null,
      synced_at text,
      retry_count integer not null default 0,
      next_attempt_at text
    );
    create table if not exists id_scan_uploads (
      id text primary key,
      branch_id text not null,
      rental_id text not null,
      side text not null,
      local_path text not null,
      remote_path text not null,
      created_at text not null,
      uploaded_at text,
      retry_count integer not null default 0
    );
    create unique index if not exists idx_id_scan_uploads_rental_side on id_scan_uploads(rental_id, side);
    create table if not exists branches (
      id text primary key, name text not null, location text not null default '', phone text not null default '',
      created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists profiles (
      id text primary key, username text not null unique, full_name text not null default '',
      role text not null, branch_id text, created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists room_types (
      id text primary key, name text not null, base_price real not null, branch_id text not null,
      created_at text not null, updated_at text not null, deleted_at text,
      unique(branch_id, name)
    );
    create table if not exists rooms (
      id text primary key, room_number text not null, room_type_id text not null, branch_id text not null,
      floor text not null default '', notes text not null default '',
      created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists rentals (
      id text primary key, room_id text not null, receptionist_id text not null, branch_id text not null,
      customer_name text not null, customer_phone text not null default '', customer_id_number text not null default '',
      customer_id_scan_front text not null default '', customer_id_scan_back text not null default '',
      check_in text not null, expected_check_out text not null, actual_check_out text,
      daily_rate real not null, total_amount real not null default 0, payment_method text not null default 'cash',
      status text not null default 'active', notes text not null default '',
      created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists breakfast_types (
      id text primary key, name text not null, price real not null, branch_id text not null,
      is_active integer not null default 1, created_at text not null, updated_at text not null, deleted_at text,
      unique(branch_id, name)
    );
    create table if not exists meal_services (
      id text primary key, rental_id text not null, branch_id text not null, meal_type text not null default 'breakfast',
      room_id text not null, breakfast_type_id text, item_name text not null default '', item_price real not null default 0,
      service_date text not null, delivery_method text not null default 'restaurant',
      served_by text, served_at text not null, notes text not null default '',
      created_at text not null, updated_at text not null, deleted_at text,
      is_complimentary integer not null default 0,
      pickup_status text not null default 'pending',
      picked_up_by text not null default '',
      picked_up_at text
    );
    create table if not exists rental_payments (
      id text primary key, rental_id text not null, branch_id text not null, receptionist_id text,
      payment_type text not null default 'other', amount real not null, payment_method text not null default 'cash',
      paid_at text not null, note text not null default '',
      created_at text not null, updated_at text not null, deleted_at text
    );
    create index if not exists idx_outbox_pending on sync_outbox(synced_at);
    create index if not exists idx_rooms_branch on rooms(branch_id);
    create index if not exists idx_rentals_branch_status on rentals(branch_id, status);
  `)
  migrateOutbox()
  migrateRooms()
  migrateMealServices()
}

function migrateOutbox() {
  const database = getDb()
  const columns = database.exec('pragma table_info(sync_outbox)')[0]?.values ?? []
  if (!columns.some(column => String(column[1]) === 'next_attempt_at')) {
    database.exec('alter table sync_outbox add column next_attempt_at text')
  }
  database.exec('create index if not exists idx_outbox_retry on sync_outbox(synced_at, next_attempt_at, retry_count)')
}

function migrateRooms() {
  const database = getDb()
  const indexList = database.exec('pragma index_list(rooms)')[0]
  const legacyUnique = (indexList?.values || []).some(index => {
    if (Number(index[2]) !== 1 || Number(index[4]) === 1) return false
    const name = String(index[1]).replaceAll('"', '""')
    const indexInfo = database.exec(`pragma index_info("${name}")`)[0]
    const columns = (indexInfo?.values || []).map(column => String(column[2])).sort()
    return columns.join(',') === ['branch_id', 'room_number'].join(',')
  })

  if (legacyUnique) {
    database.exec('begin transaction')
    try {
      database.exec(`
        create table rooms_new (
          id text primary key, room_number text not null, room_type_id text not null, branch_id text not null,
          floor text not null default '', notes text not null default '',
          created_at text not null, updated_at text not null, deleted_at text
        );
        insert into rooms_new(id, room_number, room_type_id, branch_id, floor, notes, created_at, updated_at, deleted_at)
        select id, room_number, room_type_id, branch_id, floor, notes, created_at, updated_at, deleted_at
        from rooms;
        drop table rooms;
        alter table rooms_new rename to rooms;
      `)
      database.exec('commit')
    } catch (error) {
      database.exec('rollback')
      throw error
    }
  }

  database.exec(`
    create index if not exists idx_rooms_branch on rooms(branch_id);
    create unique index if not exists idx_rooms_branch_room_active
      on rooms(branch_id, room_number)
      where deleted_at is null;
  `)
}

function migrateMealServices() {
  const database = getDb()
  const tableInfo = database.exec('pragma table_info(meal_services)')[0]
  const existingColumns = new Set((tableInfo?.values || []).map(column => String(column[1])))
  const newColumns: Array<[string, string]> = [
    ['room_id', "text not null default ''"],
    ['is_complimentary', 'integer not null default 0'],
    ['pickup_status', "text not null default 'picked_up'"],
    ['picked_up_by', "text not null default ''"],
    ['picked_up_at', 'text']
  ]
  for (const [name, definition] of newColumns) {
    if (!existingColumns.has(name)) database.exec(`alter table meal_services add column ${name} ${definition}`)
  }
  database.exec(`
    update meal_services
    set room_id = coalesce((select room_id from rentals where rentals.id=meal_services.rental_id), '')
    where room_id is null or room_id=''
  `)

  const indexList = database.exec('pragma index_list(meal_services)')[0]
  const legacyUnique = (indexList?.values || []).some(index => {
    if (Number(index[2]) !== 1) return false
    const name = String(index[1]).replaceAll('"', '""')
    const indexInfo = database.exec(`pragma index_info("${name}")`)[0]
    const columns = (indexInfo?.values || []).map(column => String(column[2])).sort()
    return columns.join(',') === ['meal_type', 'rental_id', 'service_date'].sort().join(',')
  })

  if (legacyUnique) {
    database.exec('begin transaction')
    try {
      database.exec(`
        create table meal_services_new (
          id text primary key, rental_id text not null, branch_id text not null, meal_type text not null default 'breakfast',
          room_id text not null, breakfast_type_id text, item_name text not null default '', item_price real not null default 0,
          service_date text not null, delivery_method text not null default 'restaurant',
          served_by text, served_at text not null, notes text not null default '',
          created_at text not null, updated_at text not null, deleted_at text,
          is_complimentary integer not null default 0,
          pickup_status text not null default 'pending',
          picked_up_by text not null default '',
          picked_up_at text
        );
        insert into meal_services_new(
          id, rental_id, branch_id, meal_type, room_id, breakfast_type_id, item_name, item_price,
          service_date, delivery_method, served_by, served_at, notes, created_at, updated_at,
          deleted_at, is_complimentary, pickup_status, picked_up_by, picked_up_at
        )
        select
          id, rental_id, branch_id, meal_type, room_id, breakfast_type_id, item_name, item_price,
          service_date, delivery_method, served_by, served_at, notes, created_at, updated_at,
          deleted_at, is_complimentary, pickup_status, picked_up_by, picked_up_at
        from meal_services;
        drop table meal_services;
        alter table meal_services_new rename to meal_services;
      `)
      database.exec('commit')
    } catch (error) {
      database.exec('rollback')
      throw error
    }
  }

  database.exec(`
    create unique index if not exists idx_meal_services_one_complimentary_per_day
    on meal_services(room_id, service_date)
    where is_complimentary = 1 and deleted_at is null and room_id <> ''
  `)
}

export function nowIso() { return new Date().toISOString() }
export function newId() { return randomUUID() }

function queryAll(sql: string, params?: SqlValue[]): SqlRow[] {
  const stmt = getDb().prepare(sql)
  if (params && params.length) stmt.bind(params)
  const rows: SqlRow[] = []
  try {
    while (stmt.step()) rows.push(stmt.getAsObject() as SqlRow)
  } finally {
    stmt.free()
  }
  return rows
}
function queryGet(sql: string, params?: SqlValue[]): SqlRow | null {
  const stmt = getDb().prepare(sql)
  if (params && params.length) stmt.bind(params)
  let row: SqlRow | null
  try {
    row = stmt.step() ? stmt.getAsObject() as SqlRow : null
  } finally {
    stmt.free()
  }
  return row
}
function exec(sql: string, params: SqlValue[] = []) {
  getDb().run(sql, params)
}

function isWriteTable(table: string): table is DatabaseWriteTableName {
  return Object.prototype.hasOwnProperty.call(TABLE_COLUMNS, table)
}

function isDatabaseTable(table: string): table is DatabaseTableName {
  return table === 'id_scan_uploads' || isWriteTable(table)
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Database row must be an object')
  }
  return value as Record<string, unknown>
}

function toSqlValue(value: unknown): SqlValue {
  if (value === null || typeof value === 'string' || typeof value === 'number' || value instanceof Uint8Array) return value
  if (typeof value === 'boolean') return value ? 1 : 0
  throw new Error('Database row contains an unsupported value')
}

export function getMeta(key: string): string | null {
  const value = queryGet('select value from meta where key=?', [key])?.value
  return value == null ? null : String(value)
}
export function setMeta(key: string, value: string | null) {
  exec('insert into meta(key,value) values(?,?) on conflict(key) do update set value=excluded.value', [key, value ?? ''])
  saveDb()
}

export function enqueue(table: string, record_id: string, op: 'upsert' | 'delete', payload: object) {
  exec(`insert into sync_outbox(table_name, record_id, op, payload, updated_at) values(?,?,?,?,?)`,
    [table, record_id, op, JSON.stringify(payload), nowIso()])
  saveDb()
}

function tableRows<K extends DatabaseTableName>(rows: SqlRow[]): DatabaseTableMap[K][] {
  return rows as unknown as DatabaseTableMap[K][]
}

export function listTable<K extends DatabaseWriteTableName>(table: K, branchId?: string | null): DatabaseTableMap[K][] {
  if (!isWriteTable(table)) throw new Error('invalid table')
  if (branchId && table !== 'branches' && table !== 'profiles') {
    return tableRows<K>(queryAll(`select * from ${table} where deleted_at is null and branch_id=? order by updated_at desc`, [branchId]))
  }
  if (branchId && table === 'profiles') {
    return tableRows<K>(queryAll(`select * from ${table} where deleted_at is null and (branch_id=? or role='admin') order by updated_at desc`, [branchId]))
  }
  return tableRows<K>(queryAll(`select * from ${table} where deleted_at is null order by updated_at desc`))
}

export function listAll<K extends DatabaseTableName>(table: K, branchId?: string | null): DatabaseTableMap[K][] {
  if (!isDatabaseTable(table)) throw new Error('invalid table')
  const orderColumn = table === 'id_scan_uploads' ? 'created_at' : 'updated_at'
  if (branchId && table !== 'branches' && table !== 'profiles') {
    return tableRows<K>(queryAll(`select * from ${table} where branch_id=? order by ${orderColumn} desc`, [branchId]))
  }
  if (branchId && table === 'profiles') {
    return tableRows<K>(queryAll(`select * from ${table} where (branch_id=? or role='admin') order by updated_at desc`, [branchId]))
  }
  return tableRows<K>(queryAll(`select * from ${table} order by ${orderColumn} desc`))
}

export function upsertRow(table: string, row: unknown) {
  if (!isWriteTable(table)) throw new Error('invalid table')
  const input = asRecord(row)
  const data: Record<string, SqlValue> = {}
  for (const column of TABLE_COLUMNS[table]) {
    if (input[column] !== undefined) data[column] = toSqlValue(input[column])
  }
  if (data.id !== undefined && typeof data.id !== 'string') throw new Error('Database row id must be a string')
  const id = typeof data.id === 'string' && data.id ? data.id : newId()
  data.id = id
  const t = nowIso()
  if (!data.created_at) data.created_at = t
  data.updated_at = data.updated_at || t
  if (table === 'branches' && !String(data.name ?? '').trim()) throw new Error('Branch name is required')
  const keys = Object.keys(data)
  const placeholders = keys.map(() => '?').join(',')
  const updates = keys.filter(k => k !== 'id').map(k => `${k}=excluded.${k}`).join(',')
  const conflictAction = updates ? `do update set ${updates}` : 'do nothing'
  exec(`insert into ${table}(${keys.join(',')}) values(${placeholders}) on conflict(id) ${conflictAction}`, keys.map(k => data[k] ?? null))
  saveDb()
  enqueue(table, id, 'upsert', data)
  return data
}

export function softDelete(table: string, id: string) {
  if (!SOFT_DELETE_TABLES.some(allowedTable => allowedTable === table)) throw new Error('invalid table')
  const t = nowIso()
  const existing = queryGet(`select * from ${table} where id=?`, [id])
  exec(`update ${table} set deleted_at=?, updated_at=? where id=?`, [t, t, id])
  const payload = { ...(existing || { id }), id, deleted_at: t, updated_at: t }
  enqueue(table, id, 'delete', payload)
  saveDb()
  return { id }
}

export function getOutbox(limit = 50): SyncOutboxItem[] {
  return getPendingOutbox(getDb(), limit)
}
export function markOutboxSynced(ids: number[]) {
  if (!ids.length) return
  const t = nowIso()
  for (const id of ids) exec(`update sync_outbox set synced_at=? where id=?`, [t, id])
  saveDb()
}
export function markOutboxError(id: number) {
  recordOutboxError(getDb(), id)
  saveDb()
}
export function getFailedOutbox(limit = 200): SyncOutboxItem[] {
  return readFailedOutbox(getDb(), limit)
}
export function retryOutbox(ids: number[] = []) {
  resetOutboxRetries(getDb(), ids)
  saveDb()
}

export function queueIdScan(branchId: string, rentalId: string, side: 'front' | 'back', localPath: string) {
  const id = newId()
  const remotePath = `${branchId}/${rentalId}/${side}-${Date.now()}.jpg`
  exec(`insert into id_scan_uploads(id, branch_id, rental_id, side, local_path, remote_path, created_at) values(?,?,?,?,?,?,?)`,
    [id, branchId, rentalId, side, localPath, remotePath, nowIso()])
  saveDb()
  return { id, remotePath }
}
export function listPendingIdScans(limit = 20): IdScanUpload[] {
  return queryAll(`select * from id_scan_uploads where uploaded_at is null order by created_at asc limit ?`, [limit]) as unknown as IdScanUpload[]
}
export function markIdScanUploaded(id: string, remotePath: string) {
  exec(`update id_scan_uploads set uploaded_at=?, remote_path=? where id=?`, [nowIso(), remotePath, id])
  saveDb()
}
export function markIdScanError(id: string) {
  exec(`update id_scan_uploads set retry_count=retry_count+1 where id=?`, [id])
  saveDb()
}

export function applyRemoteRow(table: string, row: unknown) {
  if (!isWriteTable(table)) return
  const incoming = asRecord(row)
  if (typeof incoming.id !== 'string' || !incoming.id) throw new Error('Remote database row has no valid id')
  const local = queryGet(`select id, updated_at, deleted_at from ${table} where id=?`, [incoming.id])
  const incomingProfileDeletion = table === 'profiles' && incoming.deleted_at && !local?.deleted_at
  if (local && String(local.updated_at) >= String(incoming.updated_at) && !incomingProfileDeletion) return
  const data: Record<string, SqlValue> = {}
  for (const column of TABLE_COLUMNS[table]) {
    if (incoming[column] !== undefined) data[column] = toSqlValue(incoming[column])
  }
  if (typeof data.id !== 'string' || !data.id) return
  const keys = Object.keys(data)
  const placeholders = keys.map(() => '?').join(',')
  const updates = keys.filter(k => k !== 'id').map(k => `${k}=excluded.${k}`).join(',')
  const conflictAction = updates ? `do update set ${updates}` : 'do nothing'
  exec(`insert into ${table}(${keys.join(',')}) values(${placeholders}) on conflict(id) ${conflictAction}`, keys.map(k => data[k] ?? null))
  saveDb()
}
