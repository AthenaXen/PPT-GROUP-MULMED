import React, { useEffect, useState } from 'react'
import { Check, Copy, QrCode, X } from 'lucide-react'
import { useHubStore } from '../store/useHubStore'

export const InviteModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const session = useHubStore((s) => s.session)
  const [qrUrl, setQrUrl] = useState<string>('')
  const [copied, setCopied] = useState(false)

  const address = session?.hostAddressLabel ?? ''

  useEffect(() => {
    if (!address) return
    void window.nuggas.generateQr(address).then(setQrUrl)
  }, [address])

  const handleCopy = async (): Promise<void> => {
    await navigator.clipboard.writeText(address)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#35373c] bg-[#1e1f22] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <QrCode className="h-5 w-5 text-[#99a4ff]" />
            Undang Peserta di LAN
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#949ba4] hover:bg-[#2b2d31] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs text-[#949ba4]">
          Pastikan perangkat peserta terhubung ke WiFi/LAN yang sama, lalu masukkan alamat berikut
          di tab <strong>Gabung Server</strong>:
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#35373c] bg-[#111214] px-3.5 py-2.5">
          <code className="flex-1 font-mono text-sm font-bold text-emerald-300">{address}</code>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex items-center gap-1 rounded-lg bg-[#5865f2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4752c4] transition"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Tersalin' : 'Salin'}
          </button>
        </div>

        {qrUrl && (
          <div className="mt-4 flex flex-col items-center rounded-xl bg-white p-4">
            <img src={qrUrl} alt="QR Alamat LAN" className="h-40 w-40" />
            <span className="mt-2 font-mono text-xs font-semibold text-[#111214]">{address}</span>
          </div>
        )}

        <div className="mt-4 rounded-xl border border-[#35373c] bg-[#16171a] p-3 text-[11px] leading-relaxed text-[#949ba4]">
          <strong className="text-[#dbdee1]">Tip Firewall Windows:</strong> Jika laptop lain gagal
          terhubung, jalankan <code className="text-[#c9d0ff]">scripts/setup-firewall.ps1</code>{' '}
          sebagai Administrator di PC Host untuk membuka TCP 7890/7880/7881 &amp; UDP 7882.
        </div>
      </div>
    </div>
  )
}
