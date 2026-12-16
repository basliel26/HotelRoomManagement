import { supabase } from './supabase'
import { db, syncApi, meta } from './db'
import { idCaptureApi, idScanQueueApi } from './idScans'

const TABLES = ['branches','profiles','room_types','rooms','breakfast_types','rentals','rental_payments','meal_services'] as const
const TABLE_ORDER = new Map(TABLES.map((t, i) => [t, i]))

export async function runSync() {
  if (!supabase) return { pushed: 0, pulled: 0, scans: 0, error: 'Supabase not configured' }
  let pushed = 0
  let pulled = 0
  let scans = 0
  const errors: string[] = []
  try {
    const pendingScans = await idScanQueueApi.pending(20) as any[]
    for (const scan of pendingScans) {
      try {
        const fileData = await idCaptureApi.read(scan.local_path)
        const res = await fetch(fileData.dataUrl)
        const blob = await res.blob()
        const file = new File([blob], `${scan.side}.jpg`, { type: blob.type || 'image/jpeg' })
        const { error } = await supabase.storage.from('id-scans').upload(scan.remote_path, file, { upsert: true, contentType: file.type })
        if (error) throw error
        const rentals = await db.list('rentals', scan.branch_id) as any[]
        const rental = rentals.find(r => r.id === scan.rental_id)
        if (!rental) throw new Error(`Rental ${scan.rental_id} not found`)
        await db.upsert('rentals', { ...rental, [scan.side === 'front' ? 'customer_id_scan_front' : 'customer_id_scan_back']: scan.remote_path })
        await idScanQueueApi.uploaded(scan.id, scan.remote_path)
        scans++
      } catch (e: any) {
        await idScanQueueApi.error(scan.id)
        errors.push(`id scan upload: ${e?.message || String(e)}`)
      }
    }

    const outbox = (await syncApi.getOutbox(200) as any[]).sort((a, b) => {
      const ta = TABLE_ORDER.get(a.table_name) ?? 99
      const tb = TABLE_ORDER.get(b.table_name) ?? 99
      return ta !== tb ? ta - tb : a.id - b.id
    })
    for (const item of outbox) {
      const payload = JSON.parse(item.payload)
      const clean: any = { ...payload }
      if (clean.deleted_at === undefined) clean.deleted_at = null
      if (item.table_name === 'profiles') {
        const { data: remoteProfile, error: profileError } = await supabase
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
        const { error } = await supabase.from(item.table_name).upsert({ id: item.record_id, deleted_at: payload.deleted_at || new Date().toISOString(), updated_at: payload.updated_at || new Date().toISOString() }, { onConflict: 'id' })
        if (error) {
          const { error: delErr } = await supabase.from(item.table_name).delete().eq('id', item.record_id)
          if (delErr) { await syncApi.markError(item.id); errors.push(`${item.table_name} delete: ${delErr.message}`); continue }
        }
      } else {
        const { error } = await supabase.from(item.table_name).upsert(clean, { onConflict: 'id' })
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
      let q = supabase.from(table).select('*').order('updated_at', { ascending: true }).limit(1000)
      if (last) q = q.gt('updated_at', last)
      const { data, error } = await q
      if (error) { errors.push(`${table} pull: ${error.message}`); continue }
      if (!data) continue
      for (const row of data) {
        await syncApi.applyRemote(table, row); pulled++
        const u = String((row as any).updated_at || '')
        if (u > maxSeen) maxSeen = u
      }
    }
    if (maxSeen && maxSeen !== (await meta.get('last_sync_at') || '')) await meta.set('last_sync_at', maxSeen)
    return { pushed, pulled, scans, error: errors[0] }
  } catch (e: any) {
    return { pushed, pulled, scans, error: errors[0] || e.message || String(e) }
  }
}