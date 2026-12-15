import { ipcMain } from 'electron'
import { listTable, upsertRow, softDelete, getOutbox, markOutboxSynced, markOutboxError, applyRemoteRow, getMeta, setMeta } from './db'

export function registerIpc() {
  ipcMain.handle('db:list', (_e, table: string, branchId?: string | null) => listTable(table, branchId))
  ipcMain.handle('db:upsert', (_e, table: string, row: any) => upsertRow(table, row))
  ipcMain.handle('db:delete', (_e, table: string, id: string) => softDelete(table, id))
  ipcMain.handle('sync:getOutbox', (_e, limit?: number) => getOutbox(limit ?? 50))
  ipcMain.handle('sync:markSynced', (_e, ids: number[]) => markOutboxSynced(ids))
  ipcMain.handle('sync:markError', (_e, id: number) => markOutboxError(id))
  ipcMain.handle('sync:applyRemote', (_e, table: string, row: any) => applyRemoteRow(table, row))
  ipcMain.handle('meta:get', (_e, key: string) => getMeta(key))
  ipcMain.handle('meta:set', (_e, key: string, value: string) => setMeta(key, value))
}