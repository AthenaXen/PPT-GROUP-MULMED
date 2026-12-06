import React, { useEffect, useState } from 'react'
import { AppWindow, Monitor, RefreshCw, Volume2, X } from 'lucide-react'
import {
  SCREEN_SHARE_PRESETS,
  type ScreenSharePreset,
  type ScreenSourceItem
} from '@shared/types'
import { hubController } from '../services/hubController'

interface ScreenPickerModalProps {
  onClose: () => void
}

export const ScreenPickerModal: React.FC<ScreenPickerModalProps> = ({ onClose }) => {
  const [sources, setSources] = useState<ScreenSourceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'screen' | 'window'>('screen')
  const [selectedId, setSelectedId] = useState<string>('')
  const [preset, setPreset] = useState<ScreenSharePreset>(SCREEN_SHARE_PRESETS[0])
  const [includeAudio, setIncludeAudio] = useState(true)
  const [starting, setStarting] = useState(false)

  const loadSources = async (): Promise<void> => {
    setLoading(true)
    try {
      const list = await window.nuggas.getScreenSources()
      setSources(list)
      const firstInTab = list.find((s) => s.kind === tab) ?? list[0]
      if (firstInTab && !list.some((s) => s.id === selectedId)) {
        setSelectedId(firstInTab.id)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSources()
  }, [])

  const filtered = sources.filter((s) => s.kind === tab)

  useEffect(() => {
    if (filtered.length > 0 && !filtered.some((s) => s.id === selectedId)) {
      setSelectedId(filtered[0].id)
    }
  }, [tab, sources])

  const handleConfirm = async (): Promise<void> => {
    if (!selectedId) return
    setStarting(true)
    try {
      await hubController.confirmStartScreenShare({
        sourceId: selectedId,
        includeSystemAudio: includeAudio,
        preset
      })
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-[#1e3a5f] bg-[#0f172a] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1e3a5f]/70 px-5 py-3.5">
          <h2 className="text-base font-bold text-white">Pilih Layar Presentasi</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadSources()}
              className="rounded-lg bg-[#162033] p-1.5 text-blue-300 hover:bg-blue-600 hover:text-white transition"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#162033] p-1.5 text-blue-300 hover:bg-blue-600 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex gap-2 border-b border-[#1e3a5f]/70 bg-[#090d16]/70 px-5 py-2">
          <button
            type="button"
            onClick={() => setTab('screen')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tab === 'screen'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:bg-[#162033] hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Layar ({sources.filter((s) => s.kind === 'screen').length})
          </button>
          <button
            type="button"
            onClick={() => setTab('window')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tab === 'window'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:bg-[#162033] hover:text-white'
            }`}
          >
            <AppWindow className="h-3.5 w-3.5" />
            Jendela ({sources.filter((s) => s.kind === 'window').length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="flex h-40 items-center justify-center text-xs text-slate-400">
              Memuat sumber layar...
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filtered.map((source) => {
                const selected = source.id === selectedId
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => setSelectedId(source.id)}
                    className={`flex flex-col overflow-hidden rounded-xl border text-left transition ${
                      selected
                        ? 'border-[#a3e635] bg-[#a3e635]/10 ring-2 ring-[#a3e635]/40'
                        : 'border-[#1e3a5f] bg-[#090d16] hover:border-blue-500'
                    }`}
                  >
                    <div className="aspect-video w-full overflow-hidden bg-black">
                      <img
                        src={source.thumbnailDataUrl}
                        alt={source.name}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5">
                      {source.appIconDataUrl && (
                        <img src={source.appIconDataUrl} alt="" className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate text-[11px] font-medium text-white">
                        {source.name}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Presets */}
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-blue-300">
              Kualitas
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SCREEN_SHARE_PRESETS.map((item) => {
                const active = item.id === preset.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreset(item)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-[#a3e635] bg-[#a3e635]/10'
                        : 'border-[#1e3a5f] bg-[#162033] hover:border-blue-500'
                    }`}
                  >
                    <div className="text-xs font-bold text-white">{item.label}</div>
                    <div className="text-[11px] font-semibold text-[#bef264]">{item.badge}</div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* System Audio */}
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#1e3a5f] bg-[#162033] px-4 py-3">
            <input
              type="checkbox"
              checked={includeAudio}
              onChange={(e) => setIncludeAudio(e.target.checked)}
              className="h-4 w-4 accent-[#a3e635]"
            />
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Volume2 className="h-4 w-4 text-[#a3e635]" />
              Bagikan Audio Sistem Windows
              <span className="font-normal text-slate-400">(WASAPI loopback)</span>
            </div>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#1e3a5f]/70 bg-[#090d16]/70 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-[#162033] hover:text-white transition"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!selectedId || starting}
            className="rounded-lg bg-[#a3e635] px-5 py-2 text-xs font-bold text-[#090d16] hover:bg-[#bef264] disabled:opacity-40 transition"
          >
            {starting ? 'Memulai...' : 'Mulai Presentasi'}
          </button>
        </div>
      </div>
    </div>
  )
}
