import crypto from 'node:crypto'
import http from 'node:http'
import { WebSocketServer, WebSocket } from 'ws'
import { AccessToken, RoomServiceClient, TrackType } from 'livekit-server-sdk'
import {
  DEFAULT_CONTROL_PORT,
  DEFAULT_LIVEKIT_PORT,
  type ChannelInfo,
  type ChatMessage,
  type ClientWsMessage,
  type HubUser,
  type JoinRequestPayload,
  type JoinResponsePayload,
  type PresenterChannelState,
  type ServerInfoResponse,
  type ServerWsMessage
} from '@shared/types'

interface SessionRecord {
  wsToken: string
  userId: string
  username: string
  isHost: boolean
  createdAt: number
}

interface ConnectedClient {
  ws: WebSocket
  wsToken: string
  user: HubUser
  isAlive: boolean
  explicitLeave: boolean
}

export interface ControlServerStartConfig {
  serverName: string
  bindIp: string
  controlPort?: number
  livekitPort?: number
  apiKey: string
  apiSecret: string
  password?: string
  disconnectGraceMs?: number
}

const DEFAULT_CHANNELS: ChannelInfo[] = [
  { id: 'text-general', name: 'general', kind: 'text' },
  {
    id: 'voice-main-stage',
    name: 'Main Stage',
    kind: 'voice',
    livekitRoom: 'nuggas-main-stage'
  }
]

const HEARTBEAT_INTERVAL_MS = 15_000
const DEFAULT_DISCONNECT_GRACE_MS = 10_000

export class ControlServer {
  private httpServer: http.Server | null = null
  private wss: WebSocketServer | null = null
  private roomService: RoomServiceClient | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null

  private serverName = 'Nuggas Hub'
  private bindIp = '127.0.0.1'
  private controlPort = DEFAULT_CONTROL_PORT
  private livekitPort = DEFAULT_LIVEKIT_PORT
  private apiKey = ''
  private apiSecret = ''
  private password = ''
  private hostSecret = ''
  private disconnectGraceMs = DEFAULT_DISCONNECT_GRACE_MS

  private channels: ChannelInfo[] = [...DEFAULT_CHANNELS]
  private sessions = new Map<string, SessionRecord>()
  private clients = new Map<WebSocket, ConnectedClient>()
  private usersById = new Map<string, HubUser>()
  private disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>()
  private messages: ChatMessage[] = []
  private presenter: PresenterChannelState = {
    activePresenter: null,
    queue: [],
    nextUp: null
  }

  isRunning(): boolean {
    return this.httpServer !== null
  }

  getHostSecret(): string {
    return this.hostSecret
  }

  getMeta(): {
    serverName: string
    bindIp: string
    controlPort: number
    livekitPort: number
    hasPassword: boolean
    hostSecret: string
  } {
    return {
      serverName: this.serverName,
      bindIp: this.bindIp,
      controlPort: this.controlPort,
      livekitPort: this.livekitPort,
      hasPassword: this.password.length > 0,
      hostSecret: this.hostSecret
    }
  }

  notifyErrorAll(message: string): void {
    this.broadcast({ type: 'error', message })
  }

  async start(config: ControlServerStartConfig): Promise<void> {
    await this.stop()

    this.serverName = config.serverName.trim() || 'Nuggas Hub'
    this.bindIp = config.bindIp
    this.controlPort = config.controlPort ?? DEFAULT_CONTROL_PORT
    this.livekitPort = config.livekitPort ?? DEFAULT_LIVEKIT_PORT
    this.apiKey = config.apiKey
    this.apiSecret = config.apiSecret
    this.password = (config.password ?? '').trim()
    this.hostSecret = crypto.randomBytes(16).toString('hex')
    this.disconnectGraceMs = config.disconnectGraceMs ?? DEFAULT_DISCONNECT_GRACE_MS

    this.channels = [...DEFAULT_CHANNELS]
    this.sessions.clear()
    this.clients.clear()
    this.usersById.clear()
    this.clearAllDisconnectTimers()
    this.messages = [
      this.createSystemMessage(
        `Server "${this.serverName}" aktif di LAN (${this.bindIp}:${this.controlPort}). Aturan panggung: maksimal 1 layar presentasi aktif sekaligus.`
      )
    ]
    this.presenter = {
      activePresenter: null,
      queue: [],
      nextUp: null
    }

    this.roomService = new RoomServiceClient(
      `http://127.0.0.1:${this.livekitPort}`,
      this.apiKey,
      this.apiSecret
    )

    const httpServer = http.createServer((req, res) => {
      void this.handleHttpRequest(req, res).catch((err) => {
        console.error('[controlServer] Unhandled HTTP handler error:', err)
        if (!res.headersSent) {
          this.sendJson(res, 500, { error: 'Internal server error' })
        }
      })
    })

    const wss = new WebSocketServer({ server: httpServer, path: '/ws' })
    wss.on('connection', (ws) => this.handleWsConnection(ws))
    wss.on('error', (err) => {
      console.error('[controlServer] WebSocketServer error:', err)
    })

    await new Promise<void>((resolve, reject) => {
      httpServer.once('error', reject)
      httpServer.listen(this.controlPort, '0.0.0.0', () => {
        httpServer.off('error', reject)
        // Keep listening for runtime socket errors so Node never crashes with unhandled 'error'
        httpServer.on('error', (err) => {
          console.error('[controlServer] HTTP server runtime error:', err)
        })
        resolve()
      })
    })

    this.httpServer = httpServer
    this.wss = wss
    this.startHeartbeat()
  }

  async stop(): Promise<void> {
    this.stopHeartbeat()
    this.clearAllDisconnectTimers()

    if (!this.httpServer) return

    this.broadcast({
      type: 'server:shutdown',
      reason: 'Host telah menutup server Nuggas Hub.'
    })

    for (const client of this.clients.values()) {
      client.explicitLeave = true
      try {
        client.ws.close(1001, 'Server shutting down')
      } catch {
        // ignore
      }
    }
    this.clients.clear()
    this.usersById.clear()
    this.sessions.clear()

    const wss = this.wss
    const httpServer = this.httpServer
    this.wss = null
    this.httpServer = null
    this.roomService = null

    await new Promise<void>((resolve) => {
      const fallback = setTimeout(resolve, 1500)
      const done = (): void => {
        clearTimeout(fallback)
        resolve()
      }
      if (wss) {
        wss.close(() => httpServer.close(done))
      } else {
        httpServer.close(done)
      }
    })
  }

  private startHeartbeat(): void {
    this.stopHeartbeat()
    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients.values()) {
        if (!client.isAlive) {
          try {
            client.ws.terminate()
          } catch {
            // ignore
          }
          continue
        }
        client.isAlive = false
        try {
          if (client.ws.readyState === WebSocket.OPEN) {
            client.ws.ping()
          }
        } catch {
          // ignore
        }
      }
    }, HEARTBEAT_INTERVAL_MS)
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  private clearAllDisconnectTimers(): void {
    for (const timer of this.disconnectTimers.values()) {
      clearTimeout(timer)
    }
    this.disconnectTimers.clear()
  }

  private getVoiceChannel(): ChannelInfo {
    return this.channels.find((c) => c.kind === 'voice') ?? DEFAULT_CHANNELS[1]
  }

  private getTextChannel(): ChannelInfo {
    return this.channels.find((c) => c.kind === 'text') ?? DEFAULT_CHANNELS[0]
  }

  private createSystemMessage(text: string): ChatMessage {
    return {
      id: crypto.randomUUID(),
      channelId: this.getTextChannel().id,
      userId: 'system',
      username: 'Nuggas Hub',
      isHost: false,
      text,
      createdAt: Date.now(),
      system: true
    }
  }

  private pushMessage(msg: ChatMessage): void {
    this.messages.push(msg)
    if (this.messages.length > 200) {
      this.messages.splice(0, this.messages.length - 200)
    }
    this.broadcast({ type: 'chat:new', message: msg })
  }

  private getUserList(): HubUser[] {
    return Array.from(this.usersById.values())
  }

  private send(ws: WebSocket, payload: ServerWsMessage): void {
    if (ws.readyState !== WebSocket.OPEN) return
    try {
      ws.send(JSON.stringify(payload), (err) => {
        if (err) {
          console.warn('[controlServer] ws.send callback error:', err.message)
        }
      })
    } catch (err) {
      console.warn('[controlServer] ws.send threw:', err)
    }
  }

  private broadcast(payload: ServerWsMessage): void {
    const raw = JSON.stringify(payload)
    for (const client of this.clients.values()) {
      if (client.ws.readyState !== WebSocket.OPEN) continue
      try {
        client.ws.send(raw, (err) => {
          if (err) {
            console.warn('[controlServer] broadcast send error:', err.message)
          }
        })
      } catch (err) {
        console.warn('[controlServer] broadcast threw:', err)
      }
    }
  }

  private setCors(res: http.ServerResponse): void {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  }

  private sendJson(res: http.ServerResponse, status: number, body: unknown): void {
    if (res.writableEnded) return
    this.setCors(res)
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(body))
  }

  private async readJsonBody<T>(req: http.IncomingMessage): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      let data = ''
      req.on('data', (chunk: Buffer) => {
        data += chunk.toString('utf-8')
        if (data.length > 64 * 1024) {
          reject(new Error('Body terlalu besar'))
          req.destroy()
        }
      })
      req.on('end', () => {
        try {
          resolve((data ? JSON.parse(data) : {}) as T)
        } catch {
          reject(new Error('JSON tidak valid'))
        }
      })
      req.on('error', reject)
    })
  }

  private async handleHttpRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): Promise<void> {
    this.setCors(res)
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }

    const urlPath = (req.url || '/').split('?')[0]

    if (req.method === 'GET' && urlPath === '/api/info') {
      const info: ServerInfoResponse = {
        serverName: this.serverName,
        hasPassword: this.password.length > 0,
        userCount: this.usersById.size,
        channels: this.channels,
        activePresenter: this.presenter.activePresenter
      }
      this.sendJson(res, 200, info)
      return
    }

    if (req.method === 'POST' && urlPath === '/api/join') {
      try {
        const body = await this.readJsonBody<JoinRequestPayload>(req)
        const username = (body.username || '').trim().slice(0, 32)
        if (!username) {
          this.sendJson(res, 400, { error: 'Nama pengguna wajib diisi.' })
          return
        }

        const isHost = Boolean(body.hostSecret && body.hostSecret === this.hostSecret)

        if (!isHost && this.password.length > 0 && (body.password ?? '').trim() !== this.password) {
          this.sendJson(res, 401, { error: 'Password room salah.' })
          return
        }

        const userId = `u_${crypto.randomUUID().slice(0, 12)}`
        const voiceChannel = this.getVoiceChannel()
        const voiceRoom = voiceChannel.livekitRoom || 'nuggas-main-stage'

        const token = new AccessToken(this.apiKey, this.apiSecret, {
          identity: userId,
          name: username,
          metadata: JSON.stringify({ isHost }),
          ttl: '12h'
        })
        token.addGrant({
          roomJoin: true,
          room: voiceRoom,
          canPublish: true,
          canSubscribe: true,
          canPublishData: true
        })

        const livekitToken = await token.toJwt()
        const wsToken = crypto.randomBytes(24).toString('hex')

        this.sessions.set(wsToken, {
          wsToken,
          userId,
          username,
          isHost,
          createdAt: Date.now()
        })

        const response: JoinResponsePayload = {
          userId,
          username,
          isHost,
          serverName: this.serverName,
          livekitUrl: `ws://${this.bindIp}:${this.livekitPort}`,
          livekitToken,
          wsToken,
          voiceRoom,
          channels: this.channels
        }
        this.sendJson(res, 200, response)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal memproses join'
        this.sendJson(res, 500, { error: message })
      }
      return
    }

    this.sendJson(res, 404, { error: 'Not found' })
  }

  private finalizeUserDeparture(userId: string, deleteSessionToken?: string): void {
    const existingTimer = this.disconnectTimers.get(userId)
    if (existingTimer) {
      clearTimeout(existingTimer)
      this.disconnectTimers.delete(userId)
    }

    if (deleteSessionToken) {
      this.sessions.delete(deleteSessionToken)
    }

    const user = this.usersById.get(userId)
    if (!user) return
    this.usersById.delete(userId)

    let presenterChanged = false

    const prevQueueLen = this.presenter.queue.length
    this.presenter.queue = this.presenter.queue.filter((item) => item.userId !== user.id)
    if (this.presenter.queue.length !== prevQueueLen) {
      presenterChanged = true
    }

    if (this.presenter.activePresenter?.userId === user.id) {
      const prevName = this.presenter.activePresenter.username
      this.presenter.activePresenter = null
      presenterChanged = true
      this.promoteNextPresenter(prevName)
    } else if (this.presenter.nextUp?.userId === user.id) {
      this.presenter.nextUp = null
      presenterChanged = true
      this.promoteNextPresenter()
    }

    this.broadcast({ type: 'users:update', users: this.getUserList() })
    if (presenterChanged) {
      this.broadcast({ type: 'presenter:state', presenter: this.presenter })
    }
    this.pushMessage(this.createSystemMessage(`${user.username} keluar dari server.`))
  }

  private handleWsConnection(ws: WebSocket): void {
    // CRITICAL: Always attach an error listener to every WebSocket so ECONNRESET never crashes Node/Host!
    ws.on('error', (err) => {
      console.warn('[controlServer] Client WebSocket error:', err.message)
    })

    ws.on('pong', () => {
      const client = this.clients.get(ws)
      if (client) {
        client.isAlive = true
      }
    })

    const authTimeout = setTimeout(() => {
      if (!this.clients.has(ws)) {
        try {
          ws.close(4001, 'Auth timeout')
        } catch {
          // ignore
        }
      }
    }, 8000)

    ws.on('message', (raw) => {
      let msg: ClientWsMessage
      try {
        msg = JSON.parse(raw.toString('utf-8')) as ClientWsMessage
      } catch {
        this.send(ws, { type: 'error', message: 'Format pesan WS tidak valid.' })
        return
      }

      if (msg.type === 'ping') {
        const client = this.clients.get(ws)
        if (client) client.isAlive = true
        this.send(ws, { type: 'pong', ts: msg.ts })
        return
      }

      if (msg.type === 'auth') {
        clearTimeout(authTimeout)
        const session = this.sessions.get(msg.wsToken)
        if (!session) {
          this.send(ws, { type: 'error', message: 'Token sesi tidak valid atau kedaluwarsa.' })
          try {
            ws.close(4002, 'Invalid wsToken')
          } catch {
            // ignore
          }
          return
        }

        // Cancel any pending disconnect grace timer for seamless WiFi auto-reconnect
        const graceTimer = this.disconnectTimers.get(session.userId)
        if (graceTimer) {
          clearTimeout(graceTimer)
          this.disconnectTimers.delete(session.userId)
        }

        // Close stale socket for same userId if any
        for (const [oldWs, existing] of this.clients.entries()) {
          if (existing.user.id === session.userId && oldWs !== ws) {
            this.clients.delete(oldWs)
            try {
              oldWs.close(1000, 'Replaced by reconnected session')
            } catch {
              // ignore
            }
          }
        }

        const existingUser = this.usersById.get(session.userId)
        const isResume = Boolean(existingUser)

        const user: HubUser = existingUser ?? {
          id: session.userId,
          username: session.username,
          isHost: session.isHost,
          joinedAt: Date.now(),
          voiceChannelId: this.getVoiceChannel().id
        }

        this.usersById.set(user.id, user)
        this.clients.set(ws, {
          ws,
          wsToken: session.wsToken,
          user,
          isAlive: true,
          explicitLeave: false
        })

        this.send(ws, {
          type: 'snapshot',
          serverName: this.serverName,
          users: this.getUserList(),
          channels: this.channels,
          messages: this.messages,
          presenter: this.presenter
        })

        if (!isResume) {
          this.broadcast({ type: 'users:update', users: this.getUserList() })
          this.pushMessage(
            this.createSystemMessage(
              `${user.username}${user.isHost ? ' (Host)' : ''} bergabung ke Nuggas Hub.`
            )
          )
        }
        return
      }

      const client = this.clients.get(ws)
      if (!client) {
        this.send(ws, { type: 'error', message: 'Belum terautentikasi.' })
        return
      }

      client.isAlive = true
      this.handleAuthenticatedMessage(client, msg)
    })

    ws.on('close', () => {
      clearTimeout(authTimeout)
      const client = this.clients.get(ws)
      if (!client) return
      this.clients.delete(ws)

      // Check if user already reconnected on a newer socket
      const stillHasSocket = Array.from(this.clients.values()).some(
        (c) => c.user.id === client.user.id
      )
      if (stillHasSocket) return

      if (client.explicitLeave || this.disconnectGraceMs <= 0) {
        this.finalizeUserDeparture(client.user.id, client.explicitLeave ? client.wsToken : undefined)
        return
      }

      // Grace period for transient WiFi drops before removing user / dropping presenter lock
      const userId = client.user.id
      const timer = setTimeout(() => {
        this.disconnectTimers.delete(userId)
        const reconnected = Array.from(this.clients.values()).some((c) => c.user.id === userId)
        if (!reconnected) {
          this.finalizeUserDeparture(userId)
        }
      }, this.disconnectGraceMs)
      this.disconnectTimers.set(userId, timer)
    })
  }

  private promoteNextPresenter(previousPresenterName?: string): void {
    if (this.presenter.activePresenter !== null) return
    if (this.presenter.nextUp !== null) return

    const next = this.presenter.queue.shift()
    if (!next) return

    const nextUp = {
      userId: next.userId,
      username: next.username,
      grantedAt: Date.now()
    }
    this.presenter.nextUp = nextUp

    this.broadcast({
      type: 'presenter:turn_ready',
      nextUp,
      previousPresenterName
    })

    this.pushMessage(
      this.createSystemMessage(
        previousPresenterName
          ? `${previousPresenterName} telah menutup layar. Giliran presentasi sekarang untuk ${nextUp.username}!`
          : `Giliran presentasi sekarang untuk ${nextUp.username}!`
      )
    )
  }

  private handleAuthenticatedMessage(client: ConnectedClient, msg: ClientWsMessage): void {
    const { user } = client

    switch (msg.type) {
      case 'leave': {
        client.explicitLeave = true
        try {
          client.ws.close(1000, 'Client left room')
        } catch {
          // ignore
        }
        break
      }

      case 'chat:send': {
        const text = msg.text.trim().slice(0, 2000)
        if (!text) return
        this.pushMessage({
          id: crypto.randomUUID(),
          channelId: msg.channelId || this.getTextChannel().id,
          userId: user.id,
          username: user.username,
          isHost: user.isHost,
          text,
          createdAt: Date.now()
        })
        break
      }

      case 'voice:state': {
        user.voiceChannelId = msg.voiceChannelId
        this.broadcast({ type: 'users:update', users: this.getUserList() })
        break
      }

      case 'presenter:claim': {
        const active = this.presenter.activePresenter
        if (active && active.userId !== user.id) {
          this.send(client.ws, {
            type: 'presenter:claim_result',
            requestId: msg.requestId,
            ok: false,
            error: `Layar sedang digunakan oleh ${active.username}. Klik "Ajukan Presentasi" dan tunggu ${active.username} menutup layar terlebih dahulu.`
          })
          return
        }

        const nextUp = this.presenter.nextUp
        if (nextUp && nextUp.userId !== user.id) {
          this.send(client.ws, {
            type: 'presenter:claim_result',
            requestId: msg.requestId,
            ok: false,
            error: `Giliran presentasi sedang diberikan ke ${nextUp.username}. Tunggu giliran atau klik "Ajukan Presentasi".`
          })
          return
        }

        this.presenter.activePresenter = {
          userId: user.id,
          username: user.username,
          startedAt: Date.now(),
          hasSystemAudio: msg.hasSystemAudio,
          presetLabel: msg.presetLabel
        }
        if (this.presenter.nextUp?.userId === user.id) {
          this.presenter.nextUp = null
        }
        this.presenter.queue = this.presenter.queue.filter((q) => q.userId !== user.id)

        this.send(client.ws, {
          type: 'presenter:claim_result',
          requestId: msg.requestId,
          ok: true
        })
        this.broadcast({ type: 'presenter:state', presenter: this.presenter })
        this.pushMessage(
          this.createSystemMessage(
            `${user.username} mulai presentasi (${msg.presetLabel}${msg.hasSystemAudio ? ' + Audio Sistem' : ''}).`
          )
        )
        break
      }

      case 'presenter:release': {
        if (this.presenter.activePresenter?.userId !== user.id) return
        const prevName = this.presenter.activePresenter.username
        this.presenter.activePresenter = null
        if (this.presenter.queue.length > 0) {
          this.promoteNextPresenter(prevName)
        } else {
          this.pushMessage(this.createSystemMessage(`${prevName} menutup share screen.`))
        }
        this.broadcast({ type: 'presenter:state', presenter: this.presenter })
        break
      }

      case 'presenter:request': {
        if (this.presenter.activePresenter?.userId === user.id) return
        if (this.presenter.nextUp?.userId === user.id) return

        if (!this.presenter.activePresenter && !this.presenter.nextUp) {
          this.send(client.ws, {
            type: 'error',
            message: 'Layar sedang kosong — kamu bisa langsung klik "Share Screen"!'
          })
          return
        }

        const alreadyQueued = this.presenter.queue.some((q) => q.userId === user.id)
        if (alreadyQueued) return

        const item = {
          userId: user.id,
          username: user.username,
          requestedAt: Date.now(),
          note: msg.note?.trim().slice(0, 120) || undefined
        }
        this.presenter.queue.push(item)
        const queuePosition = this.presenter.queue.length

        this.broadcast({
          type: 'presenter:requested',
          requester: item,
          queuePosition
        })
        this.broadcast({ type: 'presenter:state', presenter: this.presenter })
        this.pushMessage(
          this.createSystemMessage(
            `✋ ${user.username} mengajukan giliran presentasi (antrean #${queuePosition})${item.note ? `: "${item.note}"` : ''}.`
          )
        )
        break
      }

      case 'presenter:cancel_request': {
        const before = this.presenter.queue.length
        this.presenter.queue = this.presenter.queue.filter((q) => q.userId !== user.id)
        if (this.presenter.queue.length !== before) {
          this.broadcast({ type: 'presenter:state', presenter: this.presenter })
          this.pushMessage(
            this.createSystemMessage(`${user.username} membatalkan pengajuan presentasi.`)
          )
        }
        break
      }

      case 'presenter:skip_turn': {
        if (!this.presenter.nextUp) return
        if (this.presenter.nextUp.userId !== user.id && !user.isHost) return
        const skippedName = this.presenter.nextUp.username
        this.presenter.nextUp = null
        this.pushMessage(
          this.createSystemMessage(`Giliran presentasi ${skippedName} dilewati.`)
        )
        this.promoteNextPresenter()
        this.broadcast({ type: 'presenter:state', presenter: this.presenter })
        break
      }

      case 'presenter:force_stop': {
        if (!user.isHost) {
          this.send(client.ws, {
            type: 'error',
            message: 'Hanya Host yang dapat menghentikan paksa layar presenter.'
          })
          return
        }
        if (!this.presenter.activePresenter) return

        const target = this.presenter.activePresenter
        this.presenter.activePresenter = null

        this.broadcast({
          type: 'presenter:force_stopped',
          byUsername: user.username,
          targetUserId: target.userId
        })
        this.pushMessage(
          this.createSystemMessage(
            `Host (${user.username}) menghentikan share screen milik ${target.username}.`
          )
        )
        void this.forceMuteLiveKitScreenTracks(target.userId)
        this.promoteNextPresenter(target.username)
        this.broadcast({ type: 'presenter:state', presenter: this.presenter })
        break
      }

      default:
        break
    }
  }

  private async forceMuteLiveKitScreenTracks(identity: string): Promise<void> {
    if (!this.roomService) return
    const voiceRoom = this.getVoiceChannel().livekitRoom || 'nuggas-main-stage'
    try {
      const participant = await this.roomService.getParticipant(voiceRoom, identity)
      for (const track of participant.tracks) {
        if (
          (track.name === 'screen' || track.name === 'screen_audio') &&
          (track.type === TrackType.VIDEO || track.type === TrackType.AUDIO)
        ) {
          await this.roomService.mutePublishedTrack(voiceRoom, identity, track.sid, true)
        }
      }
    } catch {
      // Best-effort server enforcement; client also unpublishes on presenter:force_stopped
    }
  }
}
