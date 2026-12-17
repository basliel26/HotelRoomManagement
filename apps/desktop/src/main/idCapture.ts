import { execFile } from 'child_process'
import { promisify } from 'util'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { basename, join, resolve, sep } from 'path'
import { Socket } from 'net'
import { app } from 'electron'

const execFileAsync = promisify(execFile)
const PORT = 17431

export type IdScanSide = 'front' | 'back'

type CompanionResponse = {
  ok?: boolean
  data?: string
  mime?: string
  error?: string
}

function adbPath() {
  return process.env.HRM_ADB_PATH || 'adb'
}

function capturesDir() {
  const dir = join(app.getPath('userData'), 'data', 'id-scans')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

function safePart(value: string) {
  return String(value || 'scan').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80)
}

async function listAdbDevices() {
  const { stdout } = await execFileAsync(adbPath(), ['devices', '-l'])
  return stdout.split('\n').slice(1)
    .map(line => line.trim())
    .filter(line => line.length > 0 && !line.startsWith('List of devices'))
    .filter(line => /\sdevice(\s|$)/.test(line))
    .map(line => line.split(/\s+/)[0])
}

export async function idCaptureStatus() {
  try {
    const { stdout } = await execFileAsync(adbPath(), ['version'])
    const devices = await listAdbDevices()
    let companion = false
    try {
      await execFileAsync(adbPath(), ['forward', `tcp:${PORT}`, `tcp:${PORT}`])
      companion = await pingCompanion()
    } catch {}
    return {
      adb: true,
      version: stdout.split('\n')[0] || 'adb',
      devices,
      companion,
      error: devices.length ? null : 'No ADB device connected.'
    }
  } catch (error) {
    return { adb: false, version: '', devices: [] as string[], companion: false, error: error instanceof Error ? error.message : String(error) }
  }
}

async function pingCompanion() {
  return new Promise<boolean>((resolvePromise) => {
    const socket = new Socket()
    let done = false
    const finish = (ok: boolean) => {
      if (done) return
      done = true
      socket.destroy()
      resolvePromise(ok)
    }
    socket.setTimeout(3000)
    socket.on('connect', () => {
      socket.write(JSON.stringify({ type: 'ping' }) + '\n')
    })
    socket.on('data', chunk => {
      try {
        const line = chunk.toString('utf8').split('\n')[0]
        const parsed = JSON.parse(line)
        finish(Boolean(parsed?.ok))
      } catch {
        finish(false)
      }
    })
    socket.on('timeout', () => finish(false))
    socket.on('error', () => finish(false))
    socket.connect(PORT, '127.0.0.1')
  })
}

async function requestCompanionCapture(side: IdScanSide, rentalId: string) {
  const devices = await listAdbDevices()
  if (!devices.length) throw new Error('No ADB device connected. Connect the phone and enable USB debugging.')
  await execFileAsync(adbPath(), ['forward', `tcp:${PORT}`, `tcp:${PORT}`])

  return new Promise<CompanionResponse>((resolvePromise, reject) => {
    const socket = new Socket()
    let buffer = ''
    let settled = false
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      socket.destroy()
      fn()
    }
    socket.setTimeout(180000)
    socket.on('connect', () => {
      socket.write(JSON.stringify({ type: 'capture', side, rentalId }) + '\n')
    })
    socket.on('data', chunk => {
      buffer += chunk.toString('utf8')
      const idx = buffer.indexOf('\n')
      if (idx < 0) return
      const line = buffer.slice(0, idx)
      try {
        const parsed = JSON.parse(line) as CompanionResponse
        finish(() => resolvePromise(parsed))
      } catch (error) {
        finish(() => reject(new Error('Invalid companion response: ' + (error instanceof Error ? error.message : String(error)))))
      }
    })
    socket.on('timeout', () => finish(() => reject(new Error('Companion camera timed out.'))))
    socket.on('error', err => finish(() => reject(new Error('Companion connection failed: ' + err.message))))
    socket.connect(PORT, '127.0.0.1')
  })
}

export async function captureIdScan(side: IdScanSide, rentalId: string) {
  if (side !== 'front' && side !== 'back') throw new Error('Invalid ID scan side')
  if (!rentalId) throw new Error('Draft rental id required')

  const response = await requestCompanionCapture(side, rentalId)
  if (!response.ok) throw new Error(response.error || 'Companion capture failed')
  if (!response.data) throw new Error('Companion returned no image data')

  const mime = response.mime || 'image/jpeg'
  const ext = mime.includes('png') ? '.png' : '.jpg'
  const bytes = Buffer.from(response.data, 'base64')
  if (!bytes.length) throw new Error('Companion returned an empty image')

  const filePath = join(capturesDir(), `${safePart(rentalId)}-${side}-${Date.now()}${ext}`)
  writeFileSync(filePath, bytes)
  return { localPath: filePath, dataUrl: `data:${mime};base64,${response.data}`, mime, bytes: bytes.length }
}

export function readIdScan(path: string) {
  if (!path) throw new Error('Path required')
  const root = resolve(capturesDir())
  const target = resolve(path)
  if (target !== root && !target.startsWith(root + sep)) throw new Error('Invalid scan path')
  if (!existsSync(target)) throw new Error('Scan file not found')
  const bytes = readFileSync(target)
  const mime = target.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'
  return { dataUrl: `data:${mime};base64,${bytes.toString('base64')}`, path: basename(target), mime, bytes: bytes.length }
}
