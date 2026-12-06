import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'

const MAX_LOG_BYTES = 2 * 1024 * 1024 // 2 MB

class AppLogger {
  private logDir: string | null = null
  private logFile: string | null = null

  private ensureInit(): string {
    if (this.logFile) return this.logFile
    const dir = join(app.getPath('userData'), 'logs')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'nuggas-hub.log')
    this.logDir = dir
    this.logFile = file

    // Rotate if log file grows too large
    try {
      if (existsSync(file) && statSync(file).size > MAX_LOG_BYTES) {
        renameSync(file, join(dir, 'nuggas-hub.prev.log'))
      }
    } catch {
      // ignore rotation errors
    }
    return file
  }

  getLogDir(): string {
    this.ensureInit()
    return this.logDir!
  }

  getLogFile(): string {
    return this.ensureInit()
  }

  write(level: 'INFO' | 'WARN' | 'ERROR' | 'FATAL', scope: string, message: string, extra?: unknown): void {
    const ts = new Date().toISOString()
    let detail = ''
    if (extra !== undefined) {
      if (extra instanceof Error) {
        detail = ` | ${extra.stack || extra.message}`
      } else {
        try {
          detail = ` | ${JSON.stringify(extra)}`
        } catch {
          detail = ` | ${String(extra)}`
        }
      }
    }
    const line = `[${ts}] [${level}] [${scope}] ${message}${detail}\n`

    if (level === 'ERROR' || level === 'FATAL') {
      console.error(line.trimEnd())
    } else if (level === 'WARN') {
      console.warn(line.trimEnd())
    } else {
      console.log(line.trimEnd())
    }

    try {
      const file = this.ensureInit()
      appendFileSync(file, line, 'utf-8')
    } catch {
      // Never crash the app because logging failed
    }
  }

  info(scope: string, message: string, extra?: unknown): void {
    this.write('INFO', scope, message, extra)
  }

  warn(scope: string, message: string, extra?: unknown): void {
    this.write('WARN', scope, message, extra)
  }

  error(scope: string, message: string, extra?: unknown): void {
    this.write('ERROR', scope, message, extra)
  }

  fatal(scope: string, message: string, extra?: unknown): void {
    this.write('FATAL', scope, message, extra)
  }

  readTail(maxLines = 120): string[] {
    try {
      const file = this.ensureInit()
      if (!existsSync(file)) return []
      const content = readFileSync(file, 'utf-8')
      const lines = content.split(/\r?\n/).filter(Boolean)
      return lines.slice(-maxLines)
    } catch {
      return []
    }
  }
}

export const logger = new AppLogger()
