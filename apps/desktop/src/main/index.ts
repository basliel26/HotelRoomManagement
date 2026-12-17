import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { initDb } from './db'
import { registerIpc } from './ipc'

app.commandLine.appendSwitch('disable-gpu', '1')

function createWindow(): void {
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
  try {
    await initDb()
  } catch (error) {
    console.error('[ELECTRON] initDb failed', error)
  }
  console.log('[ELECTRON] ELECTRON_RENDERER_URL', process.env.ELECTRON_RENDERER_URL)
  registerIpc()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})