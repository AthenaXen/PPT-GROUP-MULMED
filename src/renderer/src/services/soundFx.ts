let audioCtx: AudioContext | null = null

function getContext(): AudioContext | null {
  try {
    if (!audioCtx) {
      audioCtx = new AudioContext()
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume()
    }
    return audioCtx
  } catch {
    return null
  }
}

function playTone(freq: number, startOffset: number, duration: number, gainPeak = 0.08): void {
  const ctx = getContext()
  if (!ctx) return
  const now = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + duration + 0.02)
}

/** Chime when someone clicks "Ajukan Presentasi" */
export function playPresenterRequestChime(): void {
  playTone(587.33, 0, 0.16, 0.09) // D5
  playTone(880.0, 0.14, 0.24, 0.09) // A5
}

/** Cheerful triad when it is now YOUR turn to present */
export function playTurnReadyChime(): void {
  playTone(523.25, 0, 0.14, 0.09) // C5
  playTone(659.25, 0.11, 0.14, 0.09) // E5
  playTone(783.99, 0.22, 0.28, 0.1) // G5
}

/** Subtle alert when Host force-stops or error */
export function playAlertChime(): void {
  playTone(440, 0, 0.14, 0.08)
  playTone(349.23, 0.13, 0.22, 0.08)
}
