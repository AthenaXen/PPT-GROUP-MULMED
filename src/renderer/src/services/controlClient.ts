import type {
  ClientWsMessage,
  JoinRequestPayload,
  JoinResponsePayload,
  ServerInfoResponse,
  ServerWsMessage
} from '@shared/types'

export function normalizeBaseUrl(rawInput: string, defaultPort = 7890): string {
  const trimmed = rawInput.trim()
  if (!trimmed) return `http://127.0.0.1:${defaultPort}`
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/\/+$/, '')
  }
  const hasPort = /:\d+$/.test(trimmed)
  return `http://${hasPort ? trimmed : `${trimmed}:${defaultPort}`}`
}

export async function fetchServerInfo(baseUrl: string): Promise<ServerInfoResponse> {
  const res = await fetch(`${baseUrl}/api/info`, {
    signal: AbortSignal.timeout(4000)
  })
  if (!res.ok) {
    throw new Error(`Server tidak merespons (HTTP ${res.status})`)
  }
  return (await res.json()) as ServerInfoResponse
}

export async function joinControlServer(
  baseUrl: string,
  payload: JoinRequestPayload
): Promise<JoinResponsePayload> {
  const res = await fetch(`${baseUrl}/api/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(6000)
  })
  const data = (await res.json()) as JoinResponsePayload & { error?: string }
  if (!res.ok) {
    throw new Error(data.error || `Gagal bergabung (HTTP ${res.status})`)
  }
  return data
}

export interface ControlWsHandlers {
  onMessage: (msg: ServerWsMessage) => void
  onOpen?: (isReconnect: boolean) => void
  onReconnecting?: (attempt: number) => void
  onClose?: (reason: string, willRetry: boolean) => void
}

interface PendingClaim {
  resolve: (result: { ok: boolean; error?: string }) => void
  timer: ReturnType<typeof setTimeout>
}

const CLIENT_PING_INTERVAL_MS = 12_000
const MAX_RECONNECT_ATTEMPTS = 12

export class ControlWsClient {
  private ws: WebSocket | null = null
  private pendingClaims = new Map<string, PendingClaim>()
  private pingTimer: ReturnType<typeof setInterval> | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private lastActivityAt = 0

  private baseUrl = ''
  private wsToken = ''
  private handlers: ControlWsHandlers | null = null
  private intentionalClose = false
  private hasConnectedOnce = false
  private reconnectAttempts = 0

  connect(baseUrl: string, wsToken: string, handlers: ControlWsHandlers): void {
    this.disconnect(false)
    this.baseUrl = baseUrl
    this.wsToken = wsToken
    this.handlers = handlers
    this.intentionalClose = false
    this.hasConnectedOnce = false
    this.reconnectAttempts = 0
    this.openSocket()
  }

  private openSocket(): void {
    this.clearTimers()
    if (this.intentionalClose || !this.baseUrl || !this.wsToken) return

    const wsUrl = this.baseUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:') + '/ws'
    let ws: WebSocket
    try {
      ws = new WebSocket(wsUrl)
    } catch {
      this.scheduleReconnect('Gagal membuat koneksi WebSocket')
      return
    }
    this.ws = ws

    ws.onopen = () => {
      if (this.ws !== ws) return
      const isReconnect = this.hasConnectedOnce
      this.hasConnectedOnce = true
      this.reconnectAttempts = 0
      this.lastActivityAt = Date.now()
      this.send({ type: 'auth', wsToken: this.wsToken })
      this.startPingLoop()
      this.handlers?.onOpen?.(isReconnect)
    }

    ws.onmessage = (event) => {
      if (this.ws !== ws) return
      this.lastActivityAt = Date.now()
      let msg: ServerWsMessage
      try {
        msg = JSON.parse(String(event.data)) as ServerWsMessage
      } catch {
        return
      }

      if (msg.type === 'pong') return

      if (msg.type === 'server:shutdown') {
        this.intentionalClose = true
      }

      if (msg.type === 'presenter:claim_result') {
        const pending = this.pendingClaims.get(msg.requestId)
        if (pending) {
          clearTimeout(pending.timer)
          this.pendingClaims.delete(msg.requestId)
          pending.resolve({ ok: msg.ok, error: msg.error })
        }
      }

      this.handlers?.onMessage(msg)
    }

    ws.onclose = (ev) => {
      if (this.ws !== ws) return
      this.ws = null
      this.stopPingLoop()

      for (const pending of this.pendingClaims.values()) {
        clearTimeout(pending.timer)
        pending.resolve({ ok: false, error: 'Koneksi ke Host terputus sementara.' })
      }
      this.pendingClaims.clear()

      const fatalCode = ev.code === 4002 || ev.code === 1001
      const shouldRetry =
        !this.intentionalClose && !fatalCode && this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS

      this.handlers?.onClose?.(ev.reason || 'Koneksi terputus', shouldRetry)

      if (shouldRetry) {
        this.scheduleReconnect(ev.reason || 'Koneksi terputus')
      }
    }

    ws.onerror = () => {
      // onclose handles cleanup & reconnect
    }
  }

  private startPingLoop(): void {
    this.stopPingLoop()
    this.pingTimer = setInterval(() => {
      const ws = this.ws
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      if (Date.now() - this.lastActivityAt > CLIENT_PING_INTERVAL_MS * 3) {
        try {
          ws.close(4000, 'Heartbeat timeout')
        } catch {
          // ignore
        }
        return
      }
      this.send({ type: 'ping', ts: Date.now() })
    }, CLIENT_PING_INTERVAL_MS)
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
  }

  private scheduleReconnect(_reason: string): void {
    if (this.intentionalClose) return
    this.reconnectAttempts += 1
    const delayMs = Math.min(1000 * Math.pow(1.6, this.reconnectAttempts - 1), 6000)
    this.handlers?.onReconnecting?.(this.reconnectAttempts)
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.openSocket()
    }, delayMs)
  }

  private clearTimers(): void {
    this.stopPingLoop()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(msg))
      } catch {
        // ignore send errors on closing socket
      }
    }
  }

  claimPresenter(
    hasSystemAudio: boolean,
    presetLabel: string
  ): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        resolve({ ok: false, error: 'Tidak terhubung ke Control Server.' })
        return
      }
      const requestId = `claim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      const timer = setTimeout(() => {
        this.pendingClaims.delete(requestId)
        resolve({ ok: false, error: 'Timeout meminta izin layar ke Host.' })
      }, 5000)

      this.pendingClaims.set(requestId, { resolve, timer })
      this.send({
        type: 'presenter:claim',
        requestId,
        hasSystemAudio,
        presetLabel
      })
    })
  }

  releasePresenter(): void {
    this.send({ type: 'presenter:release' })
  }

  requestPresenter(note?: string): void {
    this.send({ type: 'presenter:request', note })
  }

  cancelPresenterRequest(): void {
    this.send({ type: 'presenter:cancel_request' })
  }

  skipPresenterTurn(): void {
    this.send({ type: 'presenter:skip_turn' })
  }

  forceStopPresenter(): void {
    this.send({ type: 'presenter:force_stop' })
  }

  sendChat(channelId: string, text: string): void {
    this.send({ type: 'chat:send', channelId, text })
  }

  disconnect(sendLeave = true): void {
    this.intentionalClose = true
    this.clearTimers()

    const ws = this.ws
    this.ws = null
    for (const pending of this.pendingClaims.values()) {
      clearTimeout(pending.timer)
      pending.resolve({ ok: false, error: 'Disconnected' })
    }
    this.pendingClaims.clear()

    if (ws) {
      try {
        if (sendLeave && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'leave' }))
        }
        ws.close(1000, 'Client leaving')
      } catch {
        // ignore
      }
    }
  }
}
