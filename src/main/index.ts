import crypto from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  crashReporter,
  desktopCapturer,
  ipcMain,
  powerSaveBlocker,
  session,
  shell
} from 'electron'
import QRCode from 'qrcode'
import {
  DEFAULT_CONTROL_PORT,
  DEFAULT_LIVEKIT_PORT,
  type AppSettings,
  type DiagnosticsSnapshot,
  type HostStartOptions,
  type HostStatus,
  type PrepareScreenShareOptions,
  type ScreenSourceItem
} from '@shared/types'
import { listNetworkInterfaces } from './network'
import { LiveKitManager } from './livekitManager'
import { ControlServer } from './controlServer'
import { logger } from './logger'

// --- Settings persistence (read BEFORE app.whenReady so disableHardwareAcceleration works) ---
function getSettingsPath(): string {
  const dir = app.getPath('userData')
  mkdirSync(dir, { recursive: true })
  return join(dir, 'settings.json')
}

function loadSettings(): AppSettings {
  try {
    const file = getSettingsPath()
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, 'utf-8')) as Partial<AppSettings>
      return { safeGpu: Boolean(parsed.safeGpu) }
    }
  } catch {
    // ignore corrupt settings
  }
  return { safeGpu: false }
}

function saveSettings(next: AppSettings): void {
  try {
    writeFileSync(getSettingsPath(), JSON.stringify(next, null, 2), 'utf-8')
  } catch (err) {
    logger.error('settings', 'Failed to save settings', err)
  }
}

app.setName('Nuggas Hub')

// Enable local Crashpad minidumps (never uploaded externally)
try {
  crashReporter.start({
    productName: 'Nuggas Hub',
    submitURL: 'http://127.0.0.1/crash-disabled',
    uploadToServer: false
  })
} catch (err) {
  logger.warn('crashReporter', 'Failed to initialize local crashReporter', err)
}

const initialSettings = loadSettings()
if (initialSettings.safeGpu || process.argv.includes('--safe-gpu')) {
  app.disableHardwareAcceleration()
  logger.info('main', 'Safe GPU mode enabled (hardware acceleration disabled)')
}

// Prevent transient socket / async errors from force-closing the entire Electron app
process.on('uncaughtException', (err) => {
  logger.fatal('main', 'Uncaught exception in main process', err)
})

process.on('unhandledRejection', (reason) => {
  logger.error('main', 'Unhandled promise rejection in main process', reason)
})

app.on('child-process-gone', (_event, details) => {
  logger.error('main', `Child process gone: type=${details.type} reason=${details.reason} exitCode=${details.exitCode}`, details)
})

const livekitManager = new LiveKitManager()
const controlServer = new ControlServer()

let mainWindow: BrowserWindow | null = null
let powerSaveId: number | null = null
let pendingScreenShare: PrepareScreenShareOptions | null = null
let lastRendererReloadAt = 0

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

function loadRendererContent(win: BrowserWindow): void {
  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function createWindow(): void {
  const instanceLabel = process.env.NUGGAS_INSTANCE_LABEL
  const title = instanceLabel ? `Nuggas Hub (${instanceLabel})` : 'Nuggas Hub'

  const iconPath = existsSync(join(app.getAppPath(), 'build', 'icon.ico'))
    ? join(app.getAppPath(), 'build', 'icon.ico')
    : undefined

  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title,
    icon: iconPath,
    backgroundColor: '#090d16',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow = win
  loadRendererContent(win)

  // Recover gracefully if Chromium renderer process crashes instead of leaving a dead white window
  win.webContents.on('render-process-gone', (_event, details) => {
    logger.fatal(
      'renderer',
      `Renderer process gone: reason=${details.reason} exitCode=${details.exitCode}`,
      details
    )
    if (details.reason === 'clean-exit') return
    const now = Date.now()
    if (!win.isDestroyed() && now - lastRendererReloadAt > 5000) {
      lastRendererReloadAt = now
      logger.warn('renderer', 'Auto-reloading renderer after crash...')
      loadRendererContent(win)
    }
  })

  win.webContents.on('unresponsive', () => {
    logger.warn('renderer', 'Window became unresponsive')
  })

  win.webContents.on('responsive', () => {
    logger.info('renderer', 'Window became responsive again')
  })

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null
    }
  })
}

function registerDisplayMediaHandler(): void {
  session.defaultSession.setDisplayMediaRequestHandler(
    async (request, callback) => {
      try {
        const selection = pendingScreenShare
        pendingScreenShare = null

        // Avoid enumerating all Windows DWM app windows when user chose a full screen
        const types: Array<'screen' | 'window'> =
          selection && selection.sourceId.startsWith('screen:') ? ['screen'] : ['screen', 'window']

        const sources = await desktopCapturer.getSources({
          types,
          thumbnailSize: { width: 1, height: 1 },
          fetchWindowIcons: false
        })

        const chosen =
          (selection ? sources.find((s) => s.id === selection.sourceId) : undefined) ??
          sources[0]

        if (!chosen) {
          logger.warn('screen', 'No capture source matched in setDisplayMediaRequestHandler')
          callback({})
          return
        }

        const wantAudio = Boolean(request.audioRequested && selection?.includeSystemAudio)
        logger.info('screen', `Granting display media: id=${chosen.id} name="${chosen.name}" audio=${wantAudio}`)

        if (wantAudio) {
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
        logger.error('screen', 'setDisplayMediaRequestHandler failed', err)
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
    instanceLabel: process.env.NUGGAS_INSTANCE_LABEL || null,
    safeGpu: loadSettings().safeGpu
  }))

  ipcMain.handle('network:list', () => listNetworkInterfaces())

  ipcMain.handle('host:status', () => getHostStatus())

  ipcMain.handle('host:logs', () => livekitManager.getLogs())

  ipcMain.handle('diagnostics:get', (): DiagnosticsSnapshot => ({
    logFile: logger.getLogFile(),
    crashDumpsDir: app.getPath('crashDumps'),
    safeGpu: loadSettings().safeGpu,
    lines: logger.readTail(120),
    livekitLogs: livekitManager.getLogs().slice(-60)
  }))

  ipcMain.handle('diagnostics:openLogsFolder', async () => {
    const dir = logger.getLogDir()
    await shell.openPath(dir)
    return dir
  })

  ipcMain.handle(
    'diagnostics:logRendererError',
    (_event, payload: { scope: string; message: string; stack?: string }) => {
      logger.error(payload.scope || 'renderer', payload.message, payload.stack)
      return true
    }
  )

  ipcMain.handle('settings:get', (): AppSettings => loadSettings())

  ipcMain.handle('settings:setSafeGpu', (_event, enabled: boolean): AppSettings => {
    const next: AppSettings = { safeGpu: Boolean(enabled) }
    saveSettings(next)
    logger.info('settings', `Safe GPU mode set to ${next.safeGpu} (takes effect on relaunch)`)
    return next
  })

  ipcMain.handle('app:relaunch', () => {
    logger.info('main', 'Relaunching Nuggas Hub by user request')
    app.relaunch()
    app.exit(0)
  })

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
        port: livekitPort,
        onUnexpectedExit: (code, signal) => {
          controlServer.notifyErrorAll(
            `LiveKit server berhenti tak terduga (code=${code}, signal=${signal}). Cek log diagnostik di Host.`
          )
        }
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
      logger.info('host', `Host started: "${options.serverName}" @ ${options.bindIp}:${controlPort}`)
      return getHostStatus()
    } catch (err) {
      logger.error('host', 'Failed to start Host', err)
      await controlServer.stop()
      await livekitManager.stop()
      disablePowerSaveBlocker()
      const message = err instanceof Error ? err.message : 'Gagal menjalankan server Host.'
      return getHostStatus(message)
    }
  })

  ipcMain.handle('host:stop', async (): Promise<HostStatus> => {
    logger.info('host', 'Stopping Host by user request')
    await controlServer.stop()
    await livekitManager.stop()
    disablePowerSaveBlocker()
    return getHostStatus()
  })

  ipcMain.handle('screen:sources', async (): Promise<ScreenSourceItem[]> => {
    try {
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
    } catch (err) {
      logger.error('screen', 'desktopCapturer.getSources failed', err)
      return []
    }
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

app.whenReady().then(() => {
  logger.info('main', `Nuggas Hub v${app.getVersion()} started (Electron ${process.versions.electron}, Chrome ${process.versions.chrome})`)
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
    logger.info('main', 'Clean shutdown: stopping ControlServer and LiveKitManager...')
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
