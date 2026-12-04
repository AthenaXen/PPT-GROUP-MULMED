import crypto from 'node:crypto'
import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  desktopCapturer,
  ipcMain,
  powerSaveBlocker,
  session
} from 'electron'
import QRCode from 'qrcode'
import {
  DEFAULT_CONTROL_PORT,
  DEFAULT_LIVEKIT_PORT,
  type HostStartOptions,
  type HostStatus,
  type PrepareScreenShareOptions,
  type ScreenSourceItem
} from '@shared/types'
import { listNetworkInterfaces } from './network'
import { LiveKitManager } from './livekitManager'
import { ControlServer } from './controlServer'

const livekitManager = new LiveKitManager()
const controlServer = new ControlServer()

let mainWindow: BrowserWindow | null = null
let powerSaveId: number | null = null
let pendingScreenShare: PrepareScreenShareOptions | null = null

function getHostStatus(error?: string): HostStatus {
  const meta = controlServer.getMeta()
  const running = controlServer.isRunning() && livekitManager.isRunning()
  return {
    running,
    serverName: meta.serverName,
    bindIp: meta.bindIp,
    controlPort: meta.controlPort,
    livekitPort: meta.livekitPort,
    livekitUrl: `ws://${meta.bindIp}:${meta.livekitPort}`,
    controlUrl: `http://${meta.bindIp}:${meta.controlPort}`,
    hasPassword: meta.hasPassword,
    hostSecret: meta.hostSecret,
    livekitBinaryReady: livekitManager.isBinaryReady(),
    livekitBinaryPath: livekitManager.getBinaryPath(),
    error
  }
}

function enablePowerSaveBlocker(): void {
  if (powerSaveId === null || !powerSaveBlocker.isStarted(powerSaveId)) {
    powerSaveId = powerSaveBlocker.start('prevent-app-suspension')
  }
}

function disablePowerSaveBlocker(): void {
  if (powerSaveId !== null && powerSaveBlocker.isStarted(powerSaveId)) {
    powerSaveBlocker.stop(powerSaveId)
  }
  powerSaveId = null
}

function createWindow(): void {
  const instanceLabel = process.env.NUGGAS_INSTANCE_LABEL
  const title = instanceLabel ? `Nuggas Hub (${instanceLabel})` : 'Nuggas Hub'

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title,
    backgroundColor: '#111214',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function registerDisplayMediaHandler(): void {
  session.defaultSession.setDisplayMediaRequestHandler(
    async (_request, callback) => {
      try {
        const selection = pendingScreenShare
        pendingScreenShare = null

        const sources = await desktopCapturer.getSources({
          types: ['screen', 'window']
        })

        const chosen =
          (selection ? sources.find((s) => s.id === selection.sourceId) : undefined) ??
          sources[0]

        if (!chosen) {
          callback({})
          return
        }

        if (selection?.includeSystemAudio) {
          callback({
            video: chosen,
            audio: 'loopback'
          })
        } else {
          callback({
            video: chosen
          })
        }
      } catch (err) {
        console.error('[main] setDisplayMediaRequestHandler error:', err)
        try {
          callback({})
        } catch {
          // ignore if request already expired
        }
      }
    },
    { useSystemPicker: false }
  )
}

function registerIpcHandlers(): void {
  ipcMain.handle('app:info', () => ({
    name: 'Nuggas Hub',
    version: app.getVersion(),
    instanceLabel: process.env.NUGGAS_INSTANCE_LABEL || null
  }))

  ipcMain.handle('network:list', () => listNetworkInterfaces())

  ipcMain.handle('host:status', () => getHostStatus())

  ipcMain.handle('host:logs', () => livekitManager.getLogs())

  ipcMain.handle('host:start', async (_event, options: HostStartOptions): Promise<HostStatus> => {
    const apiKey = `NH${crypto.randomBytes(6).toString('hex')}`
    const apiSecret = crypto.randomBytes(24).toString('hex')
    const controlPort = options.controlPort ?? DEFAULT_CONTROL_PORT
    const livekitPort = DEFAULT_LIVEKIT_PORT

    try {
      await livekitManager.start({
        bindIp: options.bindIp,
        apiKey,
        apiSecret,
        port: livekitPort
      })

      await controlServer.start({
        serverName: options.serverName,
        bindIp: options.bindIp,
        controlPort,
        livekitPort,
        apiKey,
        apiSecret,
        password: options.password
      })

      enablePowerSaveBlocker()
      return getHostStatus()
    } catch (err) {
      await controlServer.stop()
      await livekitManager.stop()
      disablePowerSaveBlocker()
      const message = err instanceof Error ? err.message : 'Gagal menjalankan server Host.'
      return getHostStatus(message)
    }
  })

  ipcMain.handle('host:stop', async (): Promise<HostStatus> => {
    await controlServer.stop()
    await livekitManager.stop()
    disablePowerSaveBlocker()
    return getHostStatus()
  })

  ipcMain.handle('screen:sources', async (): Promise<ScreenSourceItem[]> => {
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: true
    })

    return sources.map((source) => ({
      id: source.id,
      name: source.name,
      kind: source.id.startsWith('screen:') ? 'screen' : 'window',
      thumbnailDataUrl: source.thumbnail.toDataURL(),
      appIconDataUrl:
        source.appIcon && !source.appIcon.isEmpty() ? source.appIcon.toDataURL() : undefined
    }))
  })

  ipcMain.handle('screen:prepare', (_event, options: PrepareScreenShareOptions) => {
    pendingScreenShare = options
    return true
  })

  ipcMain.handle('qr:generate', async (_event, text: string): Promise<string> => {
    return QRCode.toDataURL(text, {
      width: 200,
      margin: 1,
      color: { dark: '#111214', light: '#ffffff' }
    })
  })
}

app.setName('Nuggas Hub')

app.whenReady().then(() => {
  registerDisplayMediaHandler()
  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

let isShuttingDown = false
app.on('before-quit', (event) => {
  if (isShuttingDown) return
  if (controlServer.isRunning() || livekitManager.isRunning()) {
    event.preventDefault()
    isShuttingDown = true
    Promise.allSettled([controlServer.stop(), livekitManager.stop()]).finally(() => {
      disablePowerSaveBlocker()
      app.quit()
    })
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
