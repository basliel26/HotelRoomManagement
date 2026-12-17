import { ipcMain, shell } from 'electron'
import { join } from 'path'
import { app } from 'electron'
import type { DatabaseListTableName, DatabaseTableName } from '@hrm/domain'
import { listTable, listAll, upsertRow, softDelete, getOutbox, getFailedOutbox, retryOutbox, markOutboxSynced, markOutboxError, applyRemoteRow, getMeta, setMeta, queueIdScan, listPendingIdScans, markIdScanUploaded, markIdScanError } from './db'
import { captureIdScan, idCaptureStatus, readIdScan } from './idCapture'

export function registerIpc() {
  ipcMain.handle('db:list', async (_e, table: DatabaseListTableName, branchId?: string | null) => listTable(table, branchId))
  ipcMain.handle('db:listAll', async (_e, table: DatabaseTableName, branchId?: string | null) => listAll(table, branchId))
  ipcMain.handle('db:upsert', async (_e, table: string, row: unknown) => upsertRow(table, row))
  ipcMain.handle('db:delete', async (_e, table: string, id: string) => softDelete(table, id))
  ipcMain.handle('sync:getOutbox', async (_e, limit?: number) => getOutbox(limit ?? 50))
  ipcMain.handle('sync:getFailed', async (_e, limit?: number) => getFailedOutbox(limit ?? 200))
  ipcMain.handle('sync:retry', async (_e, ids?: number[]) => retryOutbox(ids ?? []))
  ipcMain.handle('sync:markSynced', async (_e, ids: number[]) => markOutboxSynced(ids))
  ipcMain.handle('sync:markError', async (_e, id: number) => markOutboxError(id))
  ipcMain.handle('sync:applyRemote', async (_e, table: string, row: unknown) => applyRemoteRow(table, row))
  ipcMain.handle('meta:get', async (_e, key: string) => getMeta(key))
  ipcMain.handle('meta:set', async (_e, key: string, value: string) => setMeta(key, value))
  ipcMain.handle('idCapture:status', async () => idCaptureStatus())
  ipcMain.handle('idCapture:capture', async (_e, side: 'front' | 'back', rentalId: string) => captureIdScan(side, rentalId))
  ipcMain.handle('idCapture:read', async (_e, path: string) => readIdScan(path))
  ipcMain.handle('idScan:queue', async (_e, branchId: string, rentalId: string, side: 'front' | 'back', localPath: string) => queueIdScan(branchId, rentalId, side, localPath))
  ipcMain.handle('idScan:pending', async (_e, limit?: number) => listPendingIdScans(limit ?? 20))
  ipcMain.handle('idScan:uploaded', async (_e, id: string, remotePath: string) => markIdScanUploaded(id, remotePath))
  ipcMain.handle('idScan:error', async (_e, id: string) => markIdScanError(id))
  ipcMain.handle('settings:openDataFolder', async () => {
    const file = join(app.getPath('userData'), 'data', 'hrm.db')
    await shell.showItemInFolder(file)
    return { ok: true }
  })
}