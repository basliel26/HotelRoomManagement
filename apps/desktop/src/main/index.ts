import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { initDb } from './db'
import { registerIpc } from './ipc'

app.commandLine.appendSwitch('disable-gpu', '1')

function createWindow(dbInitError: Error | null): void {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  win.on('ready-to-show', () => win.show())
  if (process.env.NODE_ENV === 'development') {
    win.webContents.openDevTools()
    win.webContents.on('console-message', (_e, level, message) => console.log('[RENDERER]', level, message))
  }
  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error('[ELECTRON] load failed', errorCode, errorDescription, validatedURL)
    win.loadFile(join(__dirname, '../renderer/index.html')).catch(() => {})
  })
  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  let dbInitError: Error | null = null
  try {
    await initDb()
  } catch (e: any) {
    dbInitError = e
    console.error('[ELECTRON] initDb failed', e.message, e.stack)
  }
  console.log('[ELECTRON] ELECTRON_RENDERER_URL', process.env.ELECTRON_RENDERER_URL)
  registerIpc()
  createWindow(dbInitError)
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(null)
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})