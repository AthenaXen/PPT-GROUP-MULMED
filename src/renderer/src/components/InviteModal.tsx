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
      <div className="w-full max-w-sm rounded-2xl border border-[#1e3a5f] bg-[#0f172a] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <QrCode className="h-4 w-4 text-[#a3e635]" />
            Alamat IP Host LAN
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-[#162033] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#1e3a5f] bg-[#090d16] px-3 py-2">
          <code className="flex-1 font-mono text-sm font-bold text-[#bef264]">{address}</code>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex items-center gap-1 rounded-lg bg-[#a3e635] px-3 py-1.5 text-xs font-bold text-[#090d16] hover:bg-[#bef264] transition"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Salin'}
          </button>
        </div>

        {qrUrl && (
          <div className="mt-4 flex flex-col items-center rounded-xl bg-white p-3.5">
            <img src={qrUrl} alt="QR LAN IP" className="h-36 w-36" />
            <span className="mt-1.5 font-mono text-xs font-bold text-[#090d16]">{address}</span>
          </div>
        )}
      </div>
    </div>
  )
}
