import { supabase } from './supabase'
import { db, syncApi, meta } from './db'
import { idCaptureApi, idScanQueueApi } from './idScans'
import type { MealService, Rental } from '@hrm/domain'
import { fetchAllPages } from './syncPagination'
import { deleteRemoteRecord } from './remoteDelete'

const TABLES = ['branches','profiles','room_types','rooms','breakfast_types','rentals','rental_payments','meal_services'] as const
type SyncTable = typeof TABLES[number]
const TABLE_ORDER = new Map<string, number>(TABLES.map((table, index) => [table, index]))

function isSyncTable(table: string): table is SyncTable {
  return (TABLES as readonly string[]).includes(table)
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Sync payload must be an object')
  }
  return value as Record<string, unknown>
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  return String(error)
}

export async function runSync() {
  const client = supabase
  if (!client) return { pushed: 0, pulled: 0, scans: 0, error: 'Supabase not configured' }
  let pushed = 0
  let pulled = 0
  let scans = 0
  const errors: string[] = []
  try {
    const pendingScans = await idScanQueueApi.pending(20)
    for (const scan of pendingScans) {
      try {
        const fileData = await idCaptureApi.read(scan.local_path)
        const res = await fetch(fileData.dataUrl)
        const blob = await res.blob()
        const file = new File([blob], `${scan.side}.jpg`, { type: blob.type || 'image/jpeg' })
        const { error } = await client.storage.from('id-scans').upload(scan.remote_path, file, { upsert: true, contentType: file.type })
        if (error) throw error
        const rentals = await db.list('rentals', scan.branch_id)
        const rental = rentals.find(r => r.id === scan.rental_id)
        if (!rental) throw new Error(`Rental ${scan.rental_id} not found`)
        await db.upsert('rentals', { ...rental, [scan.side === 'front' ? 'customer_id_scan_front' : 'customer_id_scan_back']: scan.remote_path })
        await idScanQueueApi.uploaded(scan.id, scan.remote_path)
        scans++
      } catch (error) {
        await idScanQueueApi.error(scan.id)
        errors.push(`id scan upload: ${errorMessage(error)}`)
      }
    }

    const outbox = (await syncApi.getOutbox(200)).sort((a, b) => {
      const ta = TABLE_ORDER.get(a.table_name) ?? 99
      const tb = TABLE_ORDER.get(b.table_name) ?? 99
      return ta !== tb ? ta - tb : a.id - b.id
    })
    let localMeals: MealService[] | null = null
    let localRentals: Rental[] | null = null
    for (const item of outbox) {
      const payload = asRecord(JSON.parse(item.payload))
      if (!isSyncTable(item.table_name)) {
        await syncApi.markError(item.id)
        errors.push(`Unsupported sync table: ${item.table_name}`)
        continue
      }
      const clean = { ...payload }
      if (clean.deleted_at === undefined) clean.deleted_at = null
      if (item.table_name === 'meal_services' && item.op !== 'delete' && !clean.room_id) {
        if (!localMeals || !localRentals) {
          const [meals, rentals] = await Promise.all([db.list('meal_services'), db.list('rentals')])
          localMeals = meals
          localRentals = rentals
        }
        const localMeal = localMeals.find(meal => meal.id === item.record_id)
        const rentalId = typeof clean.rental_id === 'string' ? clean.rental_id : localMeal?.rental_id
        const rental = localRentals.find(row => row.id === rentalId)
        const roomId = localMeal?.room_id || rental?.room_id
        if (!roomId) {
          await syncApi.markError(item.id)
          errors.push(`meal_services upsert: cannot determine room_id for meal ${item.record_id} from its linked rental.`)
          continue
        }
        clean.room_id = roomId
      }
      if (item.table_name === 'profiles') {
        const { data: remoteProfile, error: profileError } = await client
          .from('profiles')
          .select('deleted_at')
          .eq('id', item.record_id)
          .maybeSingle()
        if (profileError) {
          await syncApi.markError(item.id)
          errors.push(`profiles status: ${profileError.message}`)
          continue
        }
        if (remoteProfile?.deleted_at) {
          await syncApi.markSynced([item.id])
          pushed++
          continue
        }
      }
      if (item.op === 'delete') {
        // soft-delete remotely by tombstone when supported; fall back to hard delete
        const now = new Date().toISOString()
        const deletedAt = typeof payload.deleted_at === 'string' ? payload.deleted_at : now
        const updatedAt = typeof payload.updated_at === 'string' ? payload.updated_at : now
        try {
          await deleteRemoteRecord(
            () => client.from(item.table_name).update({ deleted_at: deletedAt, updated_at: updatedAt }).eq('id', item.record_id),
            () => client.from(item.table_name).delete().eq('id', item.record_id)
          )
        } catch (error) {
          await syncApi.markError(item.id)
          errors.push(`${item.table_name} delete: ${errorMessage(error)}`)
          continue
        }
      } else {
        const { error } = await client.from(item.table_name).upsert(clean, { onConflict: 'id' })
        if (error) { await syncApi.markError(item.id); errors.push(`${item.table_name} upsert: ${error.message}`); continue }
      }
      await syncApi.markSynced([item.id])
      pushed++
    }

    let last = (await meta.get('last_sync_at')) || ''
    // recover from bad client-clock watermark
    if (last && last > new Date(Date.now() + 5 * 60 * 1000).toISOString()) last = ''
    let maxSeen = last
    for (const table of TABLES) {
      let rows: unknown[]
      try {
        rows = await fetchAllPages(async (from, to) => {
          let q = client.from(table).select('*')
            .order('updated_at', { ascending: true })
            .order('id', { ascending: true })
          if (last) q = q.gte('updated_at', last)
          const { data, error } = await q.range(from, to)
          if (error) throw new Error(error.message)
          return data ?? []
        }, 1000)
      } catch (error) {
        errors.push(`${table} pull: ${errorMessage(error)}`)
        continue
      }
      for (const value of rows) {
        const row = asRecord(value)
        await syncApi.applyRemote(table, row); pulled++
        const u = String(row.updated_at || '')
        if (u > maxSeen) maxSeen = u
      }
    }
    if (maxSeen && maxSeen !== (await meta.get('last_sync_at') || '')) await meta.set('last_sync_at', maxSeen)
    return { pushed, pulled, scans, error: errors[0] }
  } catch (error) {
    return { pushed, pulled, scans, error: errors[0] || errorMessage(error) }
  }
}