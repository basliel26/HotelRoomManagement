import Database from 'better-sqlite3'
import { app } from 'electron'
import { existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'

let db: Database.Database

export function getDb() {
  if (!db) throw new Error('db not initialized')
  return db
}

export function initDb() {
  const dir = join(app.getPath('userData'), 'data')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  db = new Database(join(dir, 'hrm.db'))
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate()
  return db
}

function migrate() {
  db.exec(`
    create table if not exists meta (key text primary key, value text not null);
    create table if not exists sync_outbox (
      id integer primary key autoincrement,
      table_name text not null,
      record_id text not null,
      op text not null,
      payload text not null,
      updated_at text not null,
      synced_at text,
      retry_count integer not null default 0
    );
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
      created_at text not null, updated_at text not null, deleted_at text,
      unique(branch_id, room_number)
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
      breakfast_type_id text, item_name text not null default '', item_price real not null default 0,
      service_date text not null, delivery_method text not null default 'restaurant',
      served_by text, served_at text not null, notes text not null default '',
      created_at text not null, updated_at text not null, deleted_at text,
      unique(rental_id, meal_type, service_date)
    );
    create index if not exists idx_outbox_pending on sync_outbox(synced_at);
    create index if not exists idx_rooms_branch on rooms(branch_id);
    create index if not exists idx_rentals_branch_status on rentals(branch_id, status);
  `)
}

export function nowIso() { return new Date().toISOString() }
export function newId() { return randomUUID() }

export function getMeta(key: string): string | null {
  const row = getDb().prepare('select value from meta where key=?').get(key) as { value: string } | undefined
  return row?.value ?? null
}
export function setMeta(key: string, value: string) {
  getDb().prepare('insert into meta(key,value) values(?,?) on conflict(key) do update set value=excluded.value').run(key, value)
}

export function enqueue(table: string, record_id: string, op: 'upsert' | 'delete', payload: any) {
  getDb().prepare(`insert into sync_outbox(table_name, record_id, op, payload, updated_at) values(?,?,?,?,?)`)
    .run(table, record_id, op, JSON.stringify(payload), nowIso())
}

export function listTable(table: string, branchId?: string | null) {
  const allowed = ['branches','profiles','room_types','rooms','rentals','breakfast_types','meal_services']
  if (!allowed.includes(table)) throw new Error('invalid table')
  if (branchId && table !== 'branches' && table !== 'profiles') {
    return getDb().prepare(`select * from ${table} where deleted_at is null and branch_id=? order by updated_at desc`).all(branchId)
  }
  return getDb().prepare(`select * from ${table} where deleted_at is null order by updated_at desc`).all()
}

export function upsertRow(table: string, row: any) {
  const allowed: Record<string, string[]> = {
    branches: ['id','name','location','phone','created_at','updated_at','deleted_at'],
    profiles: ['id','username','full_name','role','branch_id','created_at','updated_at','deleted_at'],
    room_types: ['id','name','base_price','branch_id','created_at','updated_at','deleted_at'],
    rooms: ['id','room_number','room_type_id','branch_id','floor','notes','created_at','updated_at','deleted_at'],
    rentals: ['id','room_id','receptionist_id','branch_id','customer_name','customer_phone','customer_id_number','customer_id_scan_front','customer_id_scan_back','check_in','expected_check_out','actual_check_out','daily_rate','total_amount','payment_method','status','notes','created_at','updated_at','deleted_at'],
    breakfast_types: ['id','name','price','branch_id','is_active','created_at','updated_at','deleted_at'],
    meal_services: ['id','rental_id','branch_id','meal_type','breakfast_type_id','item_name','item_price','service_date','delivery_method','served_by','served_at','notes','created_at','updated_at','deleted_at']
  }
  const cols = allowed[table]
  if (!cols) throw new Error('invalid table')
  const data: any = {}
  for (const c of cols) if (c in row) data[c] = row[c]
  if (!data.id) data.id = newId()
  const t = nowIso()
  if (!data.created_at) data.created_at = t
  data.updated_at = data.updated_at || t
  const keys = Object.keys(data)
  const placeholders = keys.map(() => '?').join(',')
  const updates = keys.filter(k => k !== 'id').map(k => `${k}=excluded.${k}`).join(',')
  getDb().prepare(`insert into ${table}(${keys.join(',')}) values(${placeholders}) on conflict(id) do update set ${updates}`).run(...keys.map(k => data[k]))
  enqueue(table, data.id, 'upsert', data)
  return data
}

export function softDelete(table: string, id: string) {
  const allowed = ['branches','room_types','rooms','rentals','breakfast_types','meal_services']
  if (!allowed.includes(table)) throw new Error('invalid table')
  const t = nowIso()
  getDb().prepare(`update ${table} set deleted_at=?, updated_at=? where id=?`).run(t, t, id)
  enqueue(table, id, 'delete', { id, deleted_at: t, updated_at: t })
  return { id }
}

export function getOutbox(limit = 50) {
  return getDb().prepare(`select * from sync_outbox where synced_at is null order by id asc limit ?`).all(limit)
}
export function markOutboxSynced(ids: number[]) {
  if (!ids.length) return
  const t = nowIso()
  const stmt = getDb().prepare(`update sync_outbox set synced_at=?, retry_count=retry_count where id=?`)
  const tx = getDb().transaction((arr: number[]) => { for (const id of arr) stmt.run(t, id) })
  tx(ids)
}
export function markOutboxError(id: number) {
  getDb().prepare(`update sync_outbox set retry_count=retry_count+1 where id=?`).run(id)
}

export function applyRemoteRow(table: string, row: any) {
  const allowed: Record<string, string[]> = {
    branches: ['id','name','location','phone','created_at','updated_at'],
    profiles: ['id','username','full_name','role','branch_id','created_at','updated_at'],
    room_types: ['id','name','base_price','branch_id','created_at','updated_at'],
    rooms: ['id','room_number','room_type_id','branch_id','floor','notes','created_at','updated_at'],
    rentals: ['id','room_id','receptionist_id','branch_id','customer_name','customer_phone','customer_id_number','customer_id_scan_front','customer_id_scan_back','check_in','expected_check_out','actual_check_out','daily_rate','total_amount','payment_method','status','notes','created_at','updated_at'],
    breakfast_types: ['id','name','price','branch_id','is_active','created_at','updated_at'],
    meal_services: ['id','rental_id','branch_id','meal_type','breakfast_type_id','item_name','item_price','service_date','delivery_method','served_by','served_at','notes','created_at','updated_at']
  }
  const cols = allowed[table]
  if (!cols) return
  const local = getDb().prepare(`select id, updated_at from ${table} where id=?`).get(row.id) as any
  if (local && String(local.updated_at) >= String(row.updated_at)) return
  const data: any = {}
  for (const c of cols) if (c in row) data[c] = row[c]
  if (!data.id) return
  const keys = Object.keys(data)
  const placeholders = keys.map(() => '?').join(',')
  const updates = keys.filter(k => k !== 'id').map(k => `${k}=excluded.${k}`).join(',')
  getDb().prepare(`insert into ${table}(${keys.join(',')}) values(${placeholders}) on conflict(id) do update set ${updates}`).run(...keys.map(k => data[k]))
}