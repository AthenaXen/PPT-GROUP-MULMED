import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  AppWindow,
  Monitor,
  RefreshCw,
  Volume2,
  X
} from 'lucide-react'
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
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-[#35373c] bg-[#1e1f22] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2b2d31] px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">Pilih Layar / Materi Presentasi</h2>
            <p className="text-xs text-[#949ba4]">
              Hanya 1 layar presentasi aktif dalam satu waktu agar kualitas LAN tetap maksimal.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSources()}
              className="rounded-lg bg-[#2b2d31] p-2 text-[#b5bac1] hover:bg-[#35373c] hover:text-white transition"
              title="Refresh daftar layar"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#2b2d31] p-2 text-[#b5bac1] hover:bg-[#35373c] hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-[#2b2d31] bg-[#16171a] px-6 py-2.5">
          <button
            type="button"
            onClick={() => setTab('screen')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'screen'
                ? 'bg-[#5865f2] text-white'
                : 'text-[#949ba4] hover:bg-[#2b2d31] hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Seluruh Layar ({sources.filter((s) => s.kind === 'screen').length})
          </button>
          <button
            type="button"
            onClick={() => setTab('window')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'window'
                ? 'bg-[#5865f2] text-white'
                : 'text-[#949ba4] hover:bg-[#2b2d31] hover:text-white'
            }`}
          >
            <AppWindow className="h-3.5 w-3.5" />
            Jendela Aplikasi ({sources.filter((s) => s.kind === 'window').length})
          </button>
        </div>

        {/* Source grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex h-48 items-center justify-center text-sm text-[#949ba4]">
              Memuat daftar layar & jendela...
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-sm text-[#949ba4]">
              Tidak ada sumber ditemukan.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {filtered.map((source) => {
                const selected = source.id === selectedId
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => setSelectedId(source.id)}
                    className={`group flex flex-col overflow-hidden rounded-xl border text-left transition ${
                      selected
                        ? 'border-[#5865f2] bg-[#5865f2]/15 ring-2 ring-[#5865f2]/50'
                        : 'border-[#35373c] bg-[#111214] hover:border-[#4e5058]'
                    }`}
                  >
                    <div className="aspect-video w-full overflow-hidden bg-black">
                      <img
                        src={source.thumbnailDataUrl}
                        alt={source.name}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center gap-2 px-3 py-2">
                      {source.appIconDataUrl && (
                        <img
                          src={source.appIconDataUrl}
                          alt=""
                          className="h-4 w-4 shrink-0 rounded-sm"
                        />
                      )}
                      <span className="truncate text-xs font-medium text-[#f2f3f5]">
                        {source.name}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Quality Presets */}
          <div className="mt-6">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#b5bac1]">
              Preset Kualitas LAN
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {SCREEN_SHARE_PRESETS.map((item) => {
                const active = item.id === preset.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreset(item)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[#5865f2] bg-[#5865f2]/15'
                        : 'border-[#35373c] bg-[#16171a] hover:border-[#4e5058]'
                    }`}
                  >
                    <div className="text-xs font-bold text-white">{item.label}</div>
                    <div className="mt-0.5 text-[11px] font-semibold text-[#99a4ff]">
                      {item.badge}
                    </div>
                    <div className="mt-1 text-[10px] leading-snug text-[#949ba4]">
                      {item.description}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* System Audio Toggle */}
          <div className="mt-5 rounded-xl border border-[#35373c] bg-[#16171a] p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={includeAudio}
                onChange={(e) => setIncludeAudio(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#4e5058] accent-[#5865f2]"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Volume2 className="h-4 w-4 text-[#99a4ff]" />
                  Bagikan Audio Sistem Windows (WASAPI Loopback)
                </div>
                <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-200/80">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>
                    Catatan v1: Audio loopback menangkap seluruh suara Windows (termasuk suara voice
                    channel). Disarankan peserta lain mute saat presenter memutar video/audio agar
                    tidak terjadi gema.
                  </span>
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-[#2b2d31] bg-[#16171a] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-[#b5bac1] hover:bg-[#2b2d31] hover:text-white transition"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!selectedId || starting}
            className="rounded-lg bg-[#5865f2] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4752c4] disabled:cursor-not-allowed disabled:opacity-50 transition"
          >
            {starting ? 'Memulai Presentasi...' : 'Mulai Presentasi'}
          </button>
        </div>
      </div>
    </div>
  )
}
