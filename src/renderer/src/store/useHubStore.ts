import { create } from 'zustand'
import type {
  ChannelInfo,
  ChatMessage,
  HostStatus,
  HubUser,
  PresenterChannelState,
  WebRtcStatsSnapshot
} from '@shared/types'
import type { LiveKitViewSnapshot } from '../services/livekitService'

export interface HubSession {
  controlUrl: string
  hostAddressLabel: string
  userId: string
  username: string
  isHost: boolean
  serverName: string
  livekitUrl: string
  livekitToken: string
  wsToken: string
  voiceRoom: string
  hasPassword: boolean
}

export interface ToastNotice {
  id: string
  kind: 'info' | 'request' | 'turn' | 'error'
  title: string
  description?: string
  createdAt: number
}

interface HubStoreState {
  session: HubSession | null
  hostStatus: HostStatus | null
  wsConnected: boolean
  channels: ChannelInfo[]
  activeTextChannelId: string
  users: HubUser[]
  messages: ChatMessage[]
  presenter: PresenterChannelState
  mediaView: LiveKitViewSnapshot
  stats: WebRtcStatsSnapshot | null

  micEnabled: boolean
  camEnabled: boolean
  deafened: boolean
  isSharingScreen: boolean
  showStats: boolean
  showScreenPicker: boolean
  showInviteModal: boolean
  toasts: ToastNotice[]

  setHostStatus: (status: HostStatus | null) => void
  setSession: (session: HubSession | null) => void
  setWsConnected: (connected: boolean) => void
  applySnapshot: (data: {
    serverName: string
    users: HubUser[]
    channels: ChannelInfo[]
    messages: ChatMessage[]
    presenter: PresenterChannelState
  }) => void
  setUsers: (users: HubUser[]) => void
  appendMessage: (msg: ChatMessage) => void
  setPresenter: (presenter: PresenterChannelState) => void
  setMediaView: (view: LiveKitViewSnapshot) => void
  setStats: (stats: WebRtcStatsSnapshot | null) => void

  setMicEnabled: (enabled: boolean) => void
  setCamEnabled: (enabled: boolean) => void
  setDeafened: (deafened: boolean) => void
  setIsSharingScreen: (sharing: boolean) => void
  setShowStats: (show: boolean) => void
  setShowScreenPicker: (show: boolean) => void
  setShowInviteModal: (show: boolean) => void
  pushToast: (toast: Omit<ToastNotice, 'id' | 'createdAt'>) => void
  dismissToast: (id: string) => void
  resetRoomState: () => void
}

const EMPTY_MEDIA: LiveKitViewSnapshot = {
  connectionState: 'disconnected',
  participants: [],
  activeScreen: null,
  remoteAudioTracks: []
}

const EMPTY_PRESENTER: PresenterChannelState = {
  activePresenter: null,
  queue: [],
  nextUp: null
}

export const useHubStore = create<HubStoreState>((set) => ({
  session: null,
  hostStatus: null,
  wsConnected: false,
  channels: [],
  activeTextChannelId: 'text-general',
  users: [],
  messages: [],
  presenter: EMPTY_PRESENTER,
  mediaView: EMPTY_MEDIA,
  stats: null,

  micEnabled: false,
  camEnabled: false,
  deafened: false,
  isSharingScreen: false,
  showStats: true, // Enabled by default in Fase 0 so LAN quality is always visible
  showScreenPicker: false,
  showInviteModal: false,
  toasts: [],

  setHostStatus: (hostStatus) => set({ hostStatus }),
  setSession: (session) => set({ session }),
  setWsConnected: (wsConnected) => set({ wsConnected }),
  applySnapshot: ({ users, channels, messages, presenter }) =>
    set((state) => ({
      users,
      channels,
      messages,
      presenter,
      activeTextChannelId:
        channels.find((c) => c.kind === 'text')?.id ?? state.activeTextChannelId
    })),
  setUsers: (users) => set({ users }),
  appendMessage: (msg) =>
    set((state) => ({
      messages: [...state.messages.slice(-199), msg]
    })),
  setPresenter: (presenter) => set({ presenter }),
  setMediaView: (mediaView) => set({ mediaView }),
  setStats: (stats) => set({ stats }),

  setMicEnabled: (micEnabled) => set({ micEnabled }),
  setCamEnabled: (camEnabled) => set({ camEnabled }),
  setDeafened: (deafened) => set({ deafened }),
  setIsSharingScreen: (isSharingScreen) => set({ isSharingScreen }),
  setShowStats: (showStats) => set({ showStats }),
  setShowScreenPicker: (showScreenPicker) => set({ showScreenPicker }),
  setShowInviteModal: (showInviteModal) => set({ showInviteModal }),

  pushToast: (toast) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    set((state) => ({
      toasts: [...state.toasts.slice(-4), { ...toast, id, createdAt: Date.now() }]
    }))
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id)
      }))
    }, 6500)
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id)
    })),

  resetRoomState: () =>
    set({
      session: null,
      wsConnected: false,
      channels: [],
      users: [],
      messages: [],
      presenter: EMPTY_PRESENTER,
      mediaView: EMPTY_MEDIA,
      stats: null,
      micEnabled: false,
      camEnabled: false,
      deafened: false,
      isSharingScreen: false,
      showScreenPicker: false,
      showInviteModal: false
    })
}))
