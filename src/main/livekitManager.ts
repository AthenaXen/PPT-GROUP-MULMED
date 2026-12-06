import { ChildProcess, execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import {
  DEFAULT_LIVEKIT_PORT,
  DEFAULT_LIVEKIT_TCP_PORT,
  DEFAULT_LIVEKIT_UDP_PORT
} from '@shared/types'
import { logger } from './logger'

export interface LiveKitStartConfig {
  bindIp: string
  apiKey: string
  apiSecret: string
  port?: number
  tcpPort?: number
  udpPort?: number
  onUnexpectedExit?: (code: number | null, signal: NodeJS.Signals | null) => void
}

export class LiveKitManager {
  private proc: ChildProcess | null = null
  private logs: string[] = []
  private currentPort = DEFAULT_LIVEKIT_PORT
  private stopping = false

  getBinaryPath(): string {
    const devPath = join(app.getAppPath(), 'resources', 'bin', 'livekit-server.exe')
    if (existsSync(devPath)) return devPath
    const packagedPath = join(process.resourcesPath, 'bin', 'livekit-server.exe')
    if (existsSync(packagedPath)) return packagedPath
    return devPath
  }

  isBinaryReady(): boolean {
    return existsSync(this.getBinaryPath())
  }

  isRunning(): boolean {
    return this.proc !== null && this.proc.exitCode === null
  }

  getLogs(): string[] {
    return [...this.logs]
  }

  private pushLog(line: string): void {
    const trimmed = line.trim()
    if (!trimmed) return
    this.logs.push(trimmed)
    if (this.logs.length > 200) {
      this.logs.splice(0, this.logs.length - 200)
    }
  }

  async start(config: LiveKitStartConfig): Promise<void> {
    await this.stop()

    const binaryPath = this.getBinaryPath()
    if (!existsSync(binaryPath)) {
      throw new Error(
        `Binary livekit-server.exe tidak ditemukan di ${binaryPath}. Jalankan "npm run setup:livekit" terlebih dahulu.`
      )
    }

    const port = config.port ?? DEFAULT_LIVEKIT_PORT
    const tcpPort = config.tcpPort ?? DEFAULT_LIVEKIT_TCP_PORT
    const udpPort = config.udpPort ?? DEFAULT_LIVEKIT_UDP_PORT
    this.currentPort = port
    this.logs = []
    this.stopping = false

    const userDataDir = app.getPath('userData')
    mkdirSync(userDataDir, { recursive: true })
    const configPath = join(userDataDir, 'livekit.lan.yaml')

    const yamlContent = [
      `port: ${port}`,
      `bind_addresses:`,
      `  - "0.0.0.0"`,
      `keys:`,
      `  ${config.apiKey}: ${config.apiSecret}`,
      `rtc:`,
      `  tcp_port: ${tcpPort}`,
      `  udp_port: ${udpPort}`,
      `  use_external_ip: false`,
      `  node_ip: "${config.bindIp}"`,
      `logging:`,
      `  level: info`,
      ``
    ].join('\n')

    writeFileSync(configPath, yamlContent, 'utf-8')
    logger.info('livekit', `Starting livekit-server.exe on ${config.bindIp}:${port} (TCP ${tcpPort}, UDP ${udpPort})`)

    let earlyExitError: string | null = null
    let started = false

    const child = spawn(binaryPath, ['--config', configPath], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    })
    this.proc = child

    child.on('error', (err) => {
      const msg = `LiveKit process error: ${err.message}`
      this.pushLog(`[error] ${msg}`)
      logger.error('livekit', msg, err)
      if (!started) {
        earlyExitError = msg
      }
    })

    child.stdout?.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString('utf-8').split(/\r?\n/)) {
        this.pushLog(line)
      }
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString('utf-8').split(/\r?\n/)) {
        this.pushLog(line)
      }
    })
    child.on('exit', (code, signal) => {
      this.pushLog(`[livekit] exited (code=${code}, signal=${signal})`)
      if (this.proc === child) {
        this.proc = null
      }
      if (!started && !this.stopping) {
        earlyExitError = `LiveKit keluar dengan kode ${code}. Log terakhir: ${this.logs.slice(-4).join(' | ')}`
      } else if (started && !this.stopping) {
        logger.error('livekit', `LiveKit berhenti tak terduga (code=${code}, signal=${signal})`, this.logs.slice(-6))
        config.onUnexpectedExit?.(code, signal)
      }
    })

    // Poll local LiveKit HTTP health endpoint
    const deadline = Date.now() + 12_000
    while (Date.now() < deadline) {
      if (earlyExitError) {
        throw new Error(earlyExitError)
      }
      try {
        const res = await fetch(`http://127.0.0.1:${port}/`, {
          signal: AbortSignal.timeout(800)
        })
        if (res.ok) {
          started = true
          logger.info('livekit', `LiveKit healthcheck OK on port ${port}`)
          return
        }
      } catch {
        // Still starting
      }
      await new Promise((resolve) => setTimeout(resolve, 250))
    }

    await this.stop()
    throw new Error(
      `Timeout menunggu LiveKit Server di port ${port}. Log: ${this.logs.slice(-5).join(' | ')}`
    )
  }

  async stop(): Promise<void> {
    this.stopping = true
    const child = this.proc
    this.proc = null
    if (!child || child.exitCode !== null) return

    const pid = child.pid
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        if (pid && process.platform === 'win32') {
          execFile('taskkill', ['/PID', String(pid), '/T', '/F'], () => resolve())
        } else {
          try {
            child.kill('SIGKILL')
          } catch {
            // ignore
          }
          resolve()
        }
      }, 2000)

      child.once('exit', () => {
        clearTimeout(timer)
        resolve()
      })

      try {
        child.kill()
      } catch {
        clearTimeout(timer)
        resolve()
      }
    })
  }

  getPort(): number {
    return this.currentPort
  }
}
