import type { ScreenSharePreset } from '@shared/types'
import { useHubStore } from '../store/useHubStore'
import { ControlWsClient, joinControlServer, normalizeBaseUrl } from './controlClient'
import { LiveKitService } from './livekitService'
import {
  playAlertChime,
  playPresenterRequestChime,
  playTurnReadyChime
} from './soundFx'

const controlWs = new ControlWsClient()
const livekitService = new LiveKitService()
let statsTimer: ReturnType<typeof setInterval> | null = null

function startStatsPolling(): void {
  stopStatsPolling()
  statsTimer = setInterval(() => {
    void livekitService.collectStats().then((snapshot) => {
      if (snapshot) {
        useHubStore.getState().setStats(snapshot)
      }
    })
  }, 1000)
}

function stopStatsPolling(): void {
  if (statsTimer) {
    clearInterval(statsTimer)
    statsTimer = null
  }
}

export const hubController = {
  async startHostAndJoin(params: {
    serverName: string
    username: string
    bindIp: string
    password?: string
  }): Promise<void> {
    const status = await window.nuggas.startHost({
      serverName: params.serverName,
      bindIp: params.bindIp,
      password: params.password
    })
    useHubStore.getState().setHostStatus(status)
    if (!status.running || status.error) {
      throw new Error(status.error || 'Gagal menjalankan server Host.')
    }

    await this.joinRoom({
      address: `${status.bindIp}:${status.controlPort}`,
      username: params.username,
      password: params.password,
      hostSecret: status.hostSecret,
      hasPassword: status.hasPassword
    })
  },

  async joinRoom(params: {
    address: string
    username: string
    password?: string
    hostSecret?: string
    hasPassword?: boolean
  }): Promise<void> {
    const baseUrl = normalizeBaseUrl(params.address)
    const joinRes = await joinControlServer(baseUrl, {
      username: params.username,
      password: params.password,
      hostSecret: params.hostSecret
    })

    const hostAddressLabel = baseUrl.replace(/^https?:\/\//i, '')
    const store = useHubStore.getState()
    store.setSession({
      controlUrl: baseUrl,
      hostAddressLabel,
      userId: joinRes.userId,
      username: joinRes.username,
      isHost: joinRes.isHost,
      serverName: joinRes.serverName,
      livekitUrl: joinRes.livekitUrl,
      livekitToken: joinRes.livekitToken,
      wsToken: joinRes.wsToken,
      voiceRoom: joinRes.voiceRoom,
      hasPassword: Boolean(params.hasPassword || params.password)
    })

    // Connect WebSocket control plane
    controlWs.connect(baseUrl, joinRes.wsToken, {
      onOpen: () => {
        useHubStore.getState().setWsConnected(true)
      },
      onClose: (reason) => {
        const current = useHubStore.getState()
        current.setWsConnected(false)
        if (current.session) {
          current.pushToast({
            kind: 'error',
            title: 'Koneksi ke Host terputus',
            description: reason
          })
        }
      },
      onMessage: (msg) => {
        const s = useHubStore.getState()
        const myId = s.session?.userId

        switch (msg.type) {
          case 'snapshot':
            s.applySnapshot(msg)
            break

          case 'users:update':
            s.setUsers(msg.users)
            break

          case 'chat:new':
            s.appendMessage(msg.message)
            break

          case 'presenter:state':
            s.setPresenter(msg.presenter)
            break

          case 'presenter:requested': {
            const isActivePresenter = s.presenter.activePresenter?.userId === myId
            const isRequester = msg.requester.userId === myId
            if (!isRequester) {
              playPresenterRequestChime()
              s.pushToast({
                kind: 'request',
                title: `${msg.requester.username} mengajukan presentasi!`,
                description: isActivePresenter
                  ? `Tutup/hentikan share screen kamu jika sudah selesai untuk menyerahkan giliran (Antrean #${msg.queuePosition}).`
                  : `Masuk antrean presentasi #${msg.queuePosition}${msg.requester.note ? ` — "${msg.requester.note}"` : ''}.`
              })
            } else {
              s.pushToast({
                kind: 'info',
                title: `Pengajuan presentasi terkirim (Antrean #${msg.queuePosition})`,
                description: 'Presenter aktif sudah diberi notifikasi. Menunggu layar ditutup.'
              })
            }
            break
          }

          case 'presenter:turn_ready': {
            if (msg.nextUp.userId === myId) {
              playTurnReadyChime()
              s.pushToast({
                kind: 'turn',
                title: 'Giliran kamu presentasi sekarang!',
                description: msg.previousPresenterName
                  ? `${msg.previousPresenterName} telah menutup layar. Klik "Mulai Presentasi" di banner atas.`
                  : 'Layar sudah kosong. Klik "Mulai Presentasi" di banner atas.'
              })
            } else {
              s.pushToast({
                kind: 'info',
                title: `Giliran presentasi: ${msg.nextUp.username}`,
                description: 'Menunggu presenter berikutnya membuka layar.'
              })
            }
            break
          }

          case 'presenter:force_stopped': {
            if (msg.targetUserId === myId) {
              playAlertChime()
              void livekitService.stopScreenShare()
              s.setIsSharingScreen(false)
              s.pushToast({
                kind: 'error',
                title: 'Share screen dihentikan oleh Host',
                description: `${msg.byUsername} mengambil alih kendali panggung presentasi.`
              })
            }
            break
          }

          case 'server:shutdown': {
            playAlertChime()
            s.pushToast({
              kind: 'error',
              title: 'Server ditutup oleh Host',
              description: msg.reason
            })
            void this.leaveRoom(false)
            break
          }

          case 'error':
            s.pushToast({
              kind: 'error',
              title: 'Info Server',
              description: msg.message
            })
            break

          default:
            break
        }
      }
    })

    // Connect LiveKit SFU media plane
    try {
      await livekitService.connect(joinRes.livekitUrl, joinRes.livekitToken, (snapshot) => {
        useHubStore.getState().setMediaView(snapshot)
      })
      startStatsPolling()
    } catch (err) {
      controlWs.disconnect()
      useHubStore.getState().resetRoomState()
      throw new Error(
        `Terhubung ke Control Server tetapi gagal konek LiveKit (${joinRes.livekitUrl}). Cek Windows Firewall (TCP 7880/7881, UDP 7882). Detail: ${
          err instanceof Error ? err.message : String(err)
        }`
      )
    }
  },

  async leaveRoom(stopHostServer = false): Promise<void> {
    stopStatsPolling()
    const s = useHubStore.getState()
    if (s.isSharingScreen) {
      controlWs.releasePresenter()
    }
    await livekitService.disconnect()
    controlWs.disconnect()
    s.resetRoomState()

    if (stopHostServer) {
      const nextStatus = await window.nuggas.stopHost()
      useHubStore.getState().setHostStatus(nextStatus)
    }
  },

  async toggleMic(): Promise<void> {
    const s = useHubStore.getState()
    try {
      const next = await livekitService.setMicrophoneEnabled(!s.micEnabled)
      s.setMicEnabled(next)
    } catch (err) {
      s.pushToast({
        kind: 'error',
        title: 'Gagal mengakses Mikrofon',
        description: err instanceof Error ? err.message : String(err)
      })
    }
  },

  async toggleCam(): Promise<void> {
    const s = useHubStore.getState()
    try {
      const next = await livekitService.setCameraEnabled(!s.camEnabled)
      s.setCamEnabled(next)
    } catch (err) {
      s.pushToast({
        kind: 'error',
        title: 'Gagal mengakses Webcam',
        description: err instanceof Error ? err.message : String(err)
      })
    }
  },

  toggleDeafen(): void {
    const s = useHubStore.getState()
    s.setDeafened(!s.deafened)
  },

  async confirmStartScreenShare(options: {
    sourceId: string
    includeSystemAudio: boolean
    preset: ScreenSharePreset
  }): Promise<boolean> {
    const s = useHubStore.getState()
    const presetLabel = `${options.preset.label} • ${options.preset.badge}`

    // 1. Atomic exclusive lock request to Host Control Server
    const claim = await controlWs.claimPresenter(options.includeSystemAudio, presetLabel)
    if (!claim.ok) {
      playAlertChime()
      s.pushToast({
        kind: 'error',
        title: 'Tidak dapat mengambil layar',
        description: claim.error || 'Layar sedang dipakai presenter lain.'
      })
      return false
    }

    // 2. Capture & publish via Electron displayMedia + LiveKit
    try {
      await livekitService.startScreenShare({
        sourceId: options.sourceId,
        includeSystemAudio: options.includeSystemAudio,
        preset: options.preset,
        onTrackEnded: () => {
          useHubStore.getState().setIsSharingScreen(false)
          controlWs.releasePresenter()
        }
      })
      s.setIsSharingScreen(true)
      s.setShowScreenPicker(false)
      return true
    } catch (err) {
      // Release lock immediately if capture failed or was canceled
      controlWs.releasePresenter()
      s.setIsSharingScreen(false)
      s.pushToast({
        kind: 'error',
        title: 'Gagal memulai Share Screen',
        description: err instanceof Error ? err.message : String(err)
      })
      return false
    }
  },

  async stopScreenShare(): Promise<void> {
    await livekitService.stopScreenShare()
    useHubStore.getState().setIsSharingScreen(false)
    controlWs.releasePresenter()
  },

  requestToPresent(note?: string): void {
    controlWs.requestPresenter(note)
  },

  cancelPresenterRequest(): void {
    controlWs.cancelPresenterRequest()
  },

  skipPresenterTurn(): void {
    controlWs.skipPresenterTurn()
  },

  forceStopPresenter(): void {
    controlWs.forceStopPresenter()
  },

  sendChat(text: string): void {
    const channelId = useHubStore.getState().activeTextChannelId
    controlWs.sendChat(channelId, text)
  }
}
