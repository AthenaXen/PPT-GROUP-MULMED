import { contextBridge, ipcRenderer } from 'electron'
import type {
  HostStartOptions,
  HostStatus,
  NetworkInterfaceInfo,
  PrepareScreenShareOptions,
  ScreenSourceItem
} from '@shared/types'

export interface NuggasApi {
  getAppInfo: () => Promise<{ name: string; version: string; instanceLabel: string | null }>
  listNetworkInterfaces: () => Promise<NetworkInterfaceInfo[]>
  getHostStatus: () => Promise<HostStatus>
  getHostLogs: () => Promise<string[]>
  startHost: (options: HostStartOptions) => Promise<HostStatus>
  stopHost: () => Promise<HostStatus>
  getScreenSources: () => Promise<ScreenSourceItem[]>
  prepareScreenShare: (options: PrepareScreenShareOptions) => Promise<boolean>
  generateQr: (text: string) => Promise<string>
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
  generateQr: (text) => ipcRenderer.invoke('qr:generate', text)
}

contextBridge.exposeInMainWorld('nuggas', api)
