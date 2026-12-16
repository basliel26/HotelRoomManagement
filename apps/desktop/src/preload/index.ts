import { contextBridge, ipcRenderer } from 'electron'

const api = {
  version: '0.1.0',
  db: {
    list: (table: string, branchId?: string | null) => ipcRenderer.invoke('db:list', table, branchId),
    listAll: (table: string, branchId?: string | null) => ipcRenderer.invoke('db:listAll', table, branchId),
    upsert: (table: string, row: any) => ipcRenderer.invoke('db:upsert', table, row),
    remove: (table: string, id: string) => ipcRenderer.invoke('db:delete', table, id)
  },
  sync: {
    getOutbox: (limit?: number) => ipcRenderer.invoke('sync:getOutbox', limit),
    markSynced: (ids: number[]) => ipcRenderer.invoke('sync:markSynced', ids),
    markError: (id: number) => ipcRenderer.invoke('sync:markError', id),
    applyRemote: (table: string, row: any) => ipcRenderer.invoke('sync:applyRemote', table, row)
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
    pending: (limit?: number) => ipcRenderer.invoke('idScan:pending', limit),
    uploaded: (id: string, remotePath: string) => ipcRenderer.invoke('idScan:uploaded', id, remotePath),
    error: (id: string) => ipcRenderer.invoke('idScan:error', id)
  },
  settings: {
    openDataFolder: () => ipcRenderer.invoke('settings:openDataFolder')
  }
}

contextBridge.exposeInMainWorld('hrm', api)
export type HrmApi = typeof api