export const DEFAULT_CONTROL_PORT = 7890
export const DEFAULT_LIVEKIT_PORT = 7880
export const DEFAULT_LIVEKIT_TCP_PORT = 7881
export const DEFAULT_LIVEKIT_UDP_PORT = 7882

export interface NetworkInterfaceInfo {
  name: string
  address: string
  isVirtual: boolean
  recommended: boolean
}

export interface HostStartOptions {
  serverName: string
  bindIp: string
  controlPort?: number
  password?: string
}

export interface HostStatus {
  running: boolean
  serverName: string
  bindIp: string
  controlPort: number
  livekitPort: number
  livekitUrl: string
  controlUrl: string
  hasPassword: boolean
  hostSecret: string
  livekitBinaryReady: boolean
  livekitBinaryPath: string
  error?: string
}

export interface ScreenSourceItem {
  id: string
  name: string
  kind: 'screen' | 'window'
  thumbnailDataUrl: string
  appIconDataUrl?: string
}

export type ScreenSharePresetId =
  | 'ppt-1080p30'
  | 'smooth-1080p60'
  | 'ultra-1440p30'
  | 'low-720p30'

export interface ScreenSharePreset {
  id: ScreenSharePresetId
  label: string
  badge: string
  description: string
  width: number
  height: number
  fps: number
  maxBitrate: number
  contentHint: 'detail' | 'motion'
}

export const SCREEN_SHARE_PRESETS: ScreenSharePreset[] = [
  {
    id: 'ppt-1080p30',
    label: 'PPT / Slide Tajam',
    badge: '1080p 30fps',
    description: 'Teks & slide super tajam (contentHint: detail, 8 Mbps)',
    width: 1920,
    height: 1080,
    fps: 30,
    maxBitrate: 8_000_000,
    contentHint: 'detail'
  },
  {
    id: 'smooth-1080p60',
    label: 'Demo / Video Halus',
    badge: '1080p 60fps',
    description: 'Gerakan mulus untuk animasi/video (contentHint: motion, 12 Mbps)',
    width: 1920,
    height: 1080,
    fps: 60,
    maxBitrate: 12_000_000,
    contentHint: 'motion'
  },
  {
    id: 'ultra-1440p30',
    label: 'Ultra Tajam LAN',
    badge: '1440p 30fps',
    description: 'Resolusi tinggi untuk layar 2K/kode (contentHint: detail, 15 Mbps)',
    width: 2560,
    height: 1440,
    fps: 30,
    maxBitrate: 15_000_000,
    contentHint: 'detail'
  },
  {
    id: 'low-720p30',
    label: 'Hemat WiFi',
    badge: '720p 30fps',
    description: 'Stabil di WiFi ramai (contentHint: detail, 3.5 Mbps)',
    width: 1280,
    height: 720,
    fps: 30,
    maxBitrate: 3_500_000,
    contentHint: 'detail'
  }
]

export interface PrepareScreenShareOptions {
  sourceId: string
  includeSystemAudio: boolean
}

export interface ChannelInfo {
  id: string
  name: string
  kind: 'text' | 'voice'
  livekitRoom?: string
}

export interface HubUser {
  id: string
  username: string
  isHost: boolean
  joinedAt: number
  voiceChannelId: string | null
}

export interface ActivePresenter {
  userId: string
  username: string
  startedAt: number
  hasSystemAudio: boolean
  presetLabel: string
}

export interface PresenterRequestItem {
  userId: string
  username: string
  requestedAt: number
  note?: string
}

export interface NextUpPresenter {
  userId: string
  username: string
  grantedAt: number
}

export interface PresenterChannelState {
  activePresenter: ActivePresenter | null
  queue: PresenterRequestItem[]
  nextUp: NextUpPresenter | null
}

export interface ChatMessage {
  id: string
  channelId: string
  userId: string
  username: string
  isHost: boolean
  text: string
  createdAt: number
  system?: boolean
}

export interface ServerInfoResponse {
  serverName: string
  hasPassword: boolean
  userCount: number
  channels: ChannelInfo[]
  activePresenter: ActivePresenter | null
}

export interface JoinRequestPayload {
  username: string
  password?: string
  hostSecret?: string
}

export interface JoinResponsePayload {
  userId: string
  username: string
  isHost: boolean
  serverName: string
  livekitUrl: string
  livekitToken: string
  wsToken: string
  voiceRoom: string
  channels: ChannelInfo[]
}

export interface DiagnosticsSnapshot {
  logFile: string
  crashDumpsDir: string
  safeGpu: boolean
  lines: string[]
  livekitLogs: string[]
}

export interface AppSettings {
  safeGpu: boolean
}

export type ClientWsMessage =
  | { type: 'auth'; wsToken: string }
  | { type: 'ping'; ts: number }
  | { type: 'leave' }
  | { type: 'chat:send'; channelId: string; text: string }
  | { type: 'voice:state'; voiceChannelId: string | null }
  | {
      type: 'presenter:claim'
      requestId: string
      hasSystemAudio: boolean
      presetLabel: string
    }
  | { type: 'presenter:release' }
  | { type: 'presenter:request'; note?: string }
  | { type: 'presenter:cancel_request' }
  | { type: 'presenter:skip_turn' }
  | { type: 'presenter:force_stop' }

export type ServerWsMessage =
  | {
      type: 'snapshot'
      serverName: string
      users: HubUser[]
      channels: ChannelInfo[]
      messages: ChatMessage[]
      presenter: PresenterChannelState
    }
  | { type: 'pong'; ts: number }
  | { type: 'users:update'; users: HubUser[] }
  | { type: 'chat:new'; message: ChatMessage }
  | { type: 'presenter:state'; presenter: PresenterChannelState }
  | { type: 'presenter:claim_result'; requestId: string; ok: boolean; error?: string }
  | { type: 'presenter:requested'; requester: PresenterRequestItem; queuePosition: number }
  | {
      type: 'presenter:turn_ready'
      nextUp: NextUpPresenter
      previousPresenterName?: string
    }
  | { type: 'presenter:force_stopped'; byUsername: string; targetUserId: string }
  | { type: 'server:shutdown'; reason: string }
  | { type: 'error'; message: string }

export interface VideoTrackStats {
  codec: string
  implementation: string
  width: number
  height: number
  fps: number
  bitrateKbps: number
  packetsLost: number
  jitterMs?: number
}

export interface WebRtcStatsSnapshot {
  updatedAt: number
  connectionState: string
  rttMs: number | null
  outboundScreen: VideoTrackStats | null
  inboundScreen: VideoTrackStats | null
  outboundCam: VideoTrackStats | null
  outboundAudioKbps: number | null
  inboundAudioKbps: number | null
}
