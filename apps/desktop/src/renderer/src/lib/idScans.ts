import { supabase } from './supabase'

export type IdScanSide = 'front' | 'back'
export type CapturedIdScan = { localPath:string; dataUrl:string; mime:string; bytes:number }
export const idCaptureApi = window.hrm.idCapture
export const idScanQueueApi = window.hrm.idScan

function ext(file: File) {
  const name = file.name || 'scan'
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? name.slice(dot).toLowerCase().replace(/[^.a-z0-9]/g, '') : ''
}

async function publicUrl(path: string) {
  if (!supabase) return null
  const { data } = await supabase.storage.from('id-scans').createSignedUrl(path, 60 * 10)
  return data?.signedUrl || null
}

export async function uploadIdScan(branchId: string, rentalId: string, side: IdScanSide, file: File) {
  if (!supabase) throw new Error('Supabase not configured')
  if (!branchId || !rentalId) throw new Error('Branch and rental required')
  const path = `${branchId}/${rentalId}/${side}-${Date.now()}${ext(file)}`
  const { error } = await supabase.storage.from('id-scans').upload(path, file, { upsert: false, contentType: file.type })
  if (error) throw error
  return path
}

export async function getIdScanUrl(path: string | null | undefined) {
  if (!path || !supabase) return null
  return publicUrl(path)
}

export async function removeIdScan(path: string | null | undefined) {
  if (!path || !supabase) return
  await supabase.storage.from('id-scans').remove([path])
}
