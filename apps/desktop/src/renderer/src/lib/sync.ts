import { supabase } from './supabase'
import { db, syncApi, meta } from './db'

const TABLES = ['branches','room_types','breakfast_types','rooms','profiles','rentals','meal_services'] as const

export async function runSync() {
  if (!supabase) return { pushed: 0, pulled: 0, error: 'Supabase not configured' }
  let pushed = 0
  let pulled = 0
  try {
    const outbox = await syncApi.getOutbox(100)
    for (const item of outbox as any[]) {
      const payload = JSON.parse(item.payload)
      if (item.op === 'delete') {
        // soft-delete represented as update with deleted_at when possible; hard delete only for admin-managed
        const { error } = await supabase.from(item.table_name).delete().eq('id', item.record_id)
        if (error) { await syncApi.markError(item.id); continue }
      } else {
        const { error } = await supabase.from(item.table_name).upsert(payload, { onConflict: 'id' })
        if (error) { await syncApi.markError(item.id); continue }
      }
      await syncApi.markSynced([item.id])
      pushed++
    }

    const last = (await meta.get('last_sync_at')) || '2000-01-01T00:00:00.000Z'
    for (const table of TABLES) {
      const { data, error } = await supabase.from(table).select('*').gt('updated_at', last).order('updated_at', { ascending: true }).limit(500)
      if (error || !data) continue
      for (const row of data) { await syncApi.applyRemote(table, row); pulled++ }
    }
    await meta.set('last_sync_at', new Date().toISOString())
    return { pushed, pulled }
  } catch (e: any) {
    return { pushed, pulled, error: e.message || String(e) }
  }
}