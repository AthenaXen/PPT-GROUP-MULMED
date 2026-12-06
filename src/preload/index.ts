import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  DiagnosticsSnapshot,
  HostStartOptions,
  HostStatus,
  NetworkInterfaceInfo,
  PrepareScreenShareOptions,
  ScreenSourceItem
} from '@shared/types'

export interface NuggasApi {
  getAppInfo: () => Promise<{
    name: string
    version: string
    instanceLabel: string | null
    safeGpu: boolean
  }>
  listNetworkInterfaces: () => Promise<NetworkInterfaceInfo[]>
  getHostStatus: () => Promise<HostStatus>
  getHostLogs: () => Promise<string[]>
  startHost: (options: HostStartOptions) => Promise<HostStatus>
  stopHost: () => Promise<HostStatus>
  getScreenSources: () => Promise<ScreenSourceItem[]>
  prepareScreenShare: (options: PrepareScreenShareOptions) => Promise<boolean>
  generateQr: (text: string) => Promise<string>
  getDiagnostics: () => Promise<DiagnosticsSnapshot>
  openLogsFolder: () => Promise<string>
  logRendererError: (payload: { scope: string; message: string; stack?: string }) => Promise<boolean>
  getSettings: () => Promise<AppSettings>
  setSafeGpu: (enabled: boolean) => Promise<AppSettings>
  relaunchApp: () => Promise<void>
}

const api: NuggasApi = {
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  listNetworkInterfaces: () => ipcRenderer.invoke('network:list'),
  getHostStatus: () => ipcRenderer.invoke('host:status'),
  getHostLogs: () => ipcRenderer.invoke('host:logs'),
  startHost: (options) => ipcRenderer.invoke('host:start', options),
  stopHost: () => ipcRenderer.invoke('host:stop'),
  getScreenSources: () => ipcRenderer.invoke('screen:sources'),
  prepareScreenShare: (options) => ipcRenderer.invoke('screen:prepare', options),
  generateQr: (text) => ipcRenderer.invoke('qr:generate', text),
  getDiagnostics: () => ipcRenderer.invoke('diagnostics:get'),
  openLogsFolder: () => ipcRenderer.invoke('diagnostics:openLogsFolder'),
  logRendererError: (payload) => ipcRenderer.invoke('diagnostics:logRendererError', payload),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSafeGpu: (enabled) => ipcRenderer.invoke('settings:setSafeGpu', enabled),
  relaunchApp: () => ipcRenderer.invoke('app:relaunch')
}

contextBridge.exposeInMainWorld('nuggas', api)
