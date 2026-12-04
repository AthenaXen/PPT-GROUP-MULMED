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
  onOpen?: () => void
  onClose?: (reason: string) => void
}

interface PendingClaim {
  resolve: (result: { ok: boolean; error?: string }) => void
  timer: ReturnType<typeof setTimeout>
}

export class ControlWsClient {
  private ws: WebSocket | null = null
  private pendingClaims = new Map<string, PendingClaim>()

  connect(baseUrl: string, wsToken: string, handlers: ControlWsHandlers): void {
    this.disconnect()

    const wsUrl = baseUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:') + '/ws'
    const ws = new WebSocket(wsUrl)
    this.ws = ws

    ws.onopen = () => {
      this.send({ type: 'auth', wsToken })
      handlers.onOpen?.()
    }

    ws.onmessage = (event) => {
      let msg: ServerWsMessage
      try {
        msg = JSON.parse(String(event.data)) as ServerWsMessage
      } catch {
        return
      }

      if (msg.type === 'presenter:claim_result') {
        const pending = this.pendingClaims.get(msg.requestId)
        if (pending) {
          clearTimeout(pending.timer)
          this.pendingClaims.delete(msg.requestId)
          pending.resolve({ ok: msg.ok, error: msg.error })
        }
      }

      handlers.onMessage(msg)
    }

    ws.onclose = (ev) => {
      for (const pending of this.pendingClaims.values()) {
        clearTimeout(pending.timer)
        pending.resolve({ ok: false, error: 'Koneksi ke Host terputus.' })
      }
      this.pendingClaims.clear()
      if (this.ws === ws) {
        this.ws = null
        handlers.onClose?.(ev.reason || 'Koneksi terputus')
      }
    }

    ws.onerror = () => {
      // onclose handles cleanup
    }
  }

  send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg))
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

  disconnect(): void {
    const ws = this.ws
    this.ws = null
    for (const pending of this.pendingClaims.values()) {
      clearTimeout(pending.timer)
      pending.resolve({ ok: false, error: 'Disconnected' })
    }
    this.pendingClaims.clear()
    if (ws) {
      try {
        ws.close(1000, 'Client leaving')
      } catch {
        // ignore
      }
    }
  }
}
