import { contextBridge, ipcRenderer } from 'electron'
import type {
  DatabaseDeleteTableName,
  DatabaseListTableName,
  DatabaseRowInput,
  DatabaseTableMap,
  DatabaseTableName,
  DatabaseWriteTableName,
  IdScanUpload,
  SyncOutboxItem
} from '@hrm/domain'

const api = {
  version: '0.1.0',
  db: {
    list: <K extends DatabaseListTableName>(table: K, branchId?: string | null) =>
      ipcRenderer.invoke('db:list', table, branchId) as Promise<DatabaseTableMap[K][]>,
    listAll: <K extends DatabaseTableName>(table: K, branchId?: string | null) =>
      ipcRenderer.invoke('db:listAll', table, branchId) as Promise<DatabaseTableMap[K][]>,
    upsert: <K extends DatabaseWriteTableName>(table: K, row: DatabaseRowInput<K>) =>
      ipcRenderer.invoke('db:upsert', table, row) as Promise<DatabaseRowInput<K>>,
    remove: <K extends DatabaseDeleteTableName>(table: K, id: string) =>
      ipcRenderer.invoke('db:delete', table, id) as Promise<{ id: string }>
  },
  sync: {
    getOutbox: (limit?: number) => ipcRenderer.invoke('sync:getOutbox', limit) as Promise<SyncOutboxItem[]>,
    getFailed: (limit?: number) => ipcRenderer.invoke('sync:getFailed', limit) as Promise<SyncOutboxItem[]>,
    retry: (ids?: number[]) => ipcRenderer.invoke('sync:retry', ids),
    markSynced: (ids: number[]) => ipcRenderer.invoke('sync:markSynced', ids),
    markError: (id: number) => ipcRenderer.invoke('sync:markError', id),
    applyRemote: (table: DatabaseWriteTableName, row: unknown) =>
      ipcRenderer.invoke('sync:applyRemote', table, row) as Promise<void>
  },
  meta: {
    get: (key: string) => ipcRenderer.invoke('meta:get', key),
    set: (key: string, value: string) => ipcRenderer.invoke('meta:set', key, value)
  },
  idCapture: {
    status: () => ipcRenderer.invoke('idCapture:status'),
    capture: (side: 'front' | 'back', rentalId: string) => ipcRenderer.invoke('idCapture:capture', side, rentalId),
    read: (path: string) => ipcRenderer.invoke('idCapture:read', path)
  },
  idScan: {
    queue: (branchId: string, rentalId: string, side: 'front' | 'back', localPath: string) => ipcRenderer.invoke('idScan:queue', branchId, rentalId, side, localPath),
    pending: (limit?: number) => ipcRenderer.invoke('idScan:pending', limit) as Promise<IdScanUpload[]>,
    uploaded: (id: string, remotePath: string) => ipcRenderer.invoke('idScan:uploaded', id, remotePath),
    error: (id: string) => ipcRenderer.invoke('idScan:error', id)
  },
  settings: {
    openDataFolder: () => ipcRenderer.invoke('settings:openDataFolder')
  }
}

contextBridge.exposeInMainWorld('hrm', api)
export type HrmApi = typeof api