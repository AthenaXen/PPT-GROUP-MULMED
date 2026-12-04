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

interface PendingSession {
  userId: string
  username: string
  isHost: boolean
  createdAt: number
}

interface ConnectedClient {
  ws: WebSocket
  user: HubUser
}

export interface ControlServerStartConfig {
  serverName: string
  bindIp: string
  controlPort?: number
  livekitPort?: number
  apiKey: string
  apiSecret: string
  password?: string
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

export class ControlServer {
  private httpServer: http.Server | null = null
  private wss: WebSocketServer | null = null
  private roomService: RoomServiceClient | null = null

  private serverName = 'Nuggas Hub'
  private bindIp = '127.0.0.1'
  private controlPort = DEFAULT_CONTROL_PORT
  private livekitPort = DEFAULT_LIVEKIT_PORT
  private apiKey = ''
  private apiSecret = ''
  private password = ''
  private hostSecret = ''

  private channels: ChannelInfo[] = [...DEFAULT_CHANNELS]
  private pendingSessions = new Map<string, PendingSession>()
  private clients = new Map<WebSocket, ConnectedClient>()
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

    this.channels = [...DEFAULT_CHANNELS]
    this.pendingSessions.clear()
    this.clients.clear()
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
      void this.handleHttpRequest(req, res)
    })

    const wss = new WebSocketServer({ server: httpServer, path: '/ws' })
    wss.on('connection', (ws) => this.handleWsConnection(ws))

    await new Promise<void>((resolve, reject) => {
      httpServer.once('error', reject)
      httpServer.listen(this.controlPort, '0.0.0.0', () => {
        httpServer.off('error', reject)
        resolve()
      })
    })

    this.httpServer = httpServer
    this.wss = wss
  }

  async stop(): Promise<void> {
    if (!this.httpServer) return

    this.broadcast({
      type: 'server:shutdown',
      reason: 'Host telah menutup server Nuggas Hub.'
    })

    for (const client of this.clients.values()) {
      try {
        client.ws.close(1001, 'Server shutting down')
      } catch {
        // ignore
      }
    }
    this.clients.clear()
    this.pendingSessions.clear()

    const wss = this.wss
    const httpServer = this.httpServer
    this.wss = null
    this.httpServer = null
    this.roomService = null

    await new Promise<void>((resolve) => {
      wss?.close(() => {
        httpServer.close(() => resolve())
      })
      if (!wss) {
        httpServer.close(() => resolve())
      }
    })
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
    return Array.from(this.clients.values()).map((c) => c.user)
  }

  private send(ws: WebSocket, payload: ServerWsMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload))
    }
  }

  private broadcast(payload: ServerWsMessage): void {
    const raw = JSON.stringify(payload)
    for (const client of this.clients.values()) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(raw)
      }
    }
  }

  private setCors(res: http.ServerResponse): void {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  }

  private sendJson(res: http.ServerResponse, status: number, body: unknown): void {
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
        userCount: this.clients.size,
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

        this.pendingSessions.set(wsToken, {
          userId,
          username,
          isHost,
          createdAt: Date.now()
        })

        // Clean stale pending sessions older than 5 minutes
        const cutoff = Date.now() - 5 * 60_000
        for (const [k, s] of this.pendingSessions.entries()) {
          if (s.createdAt < cutoff) this.pendingSessions.delete(k)
        }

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

  private handleWsConnection(ws: WebSocket): void {
    const authTimeout = setTimeout(() => {
      if (!this.clients.has(ws)) {
        ws.close(4001, 'Auth timeout')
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

      if (msg.type === 'auth') {
        clearTimeout(authTimeout)
        const pending = this.pendingSessions.get(msg.wsToken)
        if (!pending) {
          this.send(ws, { type: 'error', message: 'Token sesi tidak valid atau kedaluwarsa.' })
          ws.close(4002, 'Invalid wsToken')
          return
        }
        this.pendingSessions.delete(msg.wsToken)

        const user: HubUser = {
          id: pending.userId,
          username: pending.username,
          isHost: pending.isHost,
          joinedAt: Date.now(),
          voiceChannelId: this.getVoiceChannel().id
        }

        this.clients.set(ws, { ws, user })

        this.send(ws, {
          type: 'snapshot',
          serverName: this.serverName,
          users: this.getUserList(),
          channels: this.channels,
          messages: this.messages,
          presenter: this.presenter
        })

        this.broadcast({ type: 'users:update', users: this.getUserList() })
        this.pushMessage(
          this.createSystemMessage(
            `${user.username}${user.isHost ? ' (Host)' : ''} bergabung ke Nuggas Hub.`
          )
        )
        return
      }

      const client = this.clients.get(ws)
      if (!client) {
        this.send(ws, { type: 'error', message: 'Belum terautentikasi.' })
        return
      }

      this.handleAuthenticatedMessage(client, msg)
    })

    ws.on('close', () => {
      clearTimeout(authTimeout)
      const client = this.clients.get(ws)
      if (!client) return
      this.clients.delete(ws)

      const { user } = client
      let presenterChanged = false

      // Remove from presenter queue if waiting
      const prevQueueLen = this.presenter.queue.length
      this.presenter.queue = this.presenter.queue.filter((item) => item.userId !== user.id)
      if (this.presenter.queue.length !== prevQueueLen) {
        presenterChanged = true
      }

      // If active presenter disconnected, automatically release lock & hand off to queue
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
        // Screen share video / audio source names or VIDEO tracks with name 'screen'
        if (
          track.name === 'screen' ||
          track.name === 'screen_audio' ||
          track.type === TrackType.VIDEO
        ) {
          if (track.name === 'screen' || track.name === 'screen_audio') {
            await this.roomService.mutePublishedTrack(voiceRoom, identity, track.sid, true)
          }
        }
      }
    } catch {
      // Best-effort server enforcement; client also unpublishes on presenter:force_stopped
    }
  }
}
