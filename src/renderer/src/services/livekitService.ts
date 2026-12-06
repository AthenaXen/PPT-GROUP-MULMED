import {
  AudioPresets,
  ConnectionState,
  DisconnectReason,
  LocalAudioTrack,
  LocalVideoTrack,
  Participant,
  RemoteAudioTrack,
  RemoteVideoTrack,
  Room,
  RoomEvent,
  Track,
  VideoPresets
} from 'livekit-client'
import type { ScreenSharePreset, VideoTrackStats, WebRtcStatsSnapshot } from '@shared/types'

export interface MediaParticipantSnapshot {
  identity: string
  name: string
  isLocal: boolean
  isSpeaking: boolean
  micMuted: boolean
  camTrack: LocalVideoTrack | RemoteVideoTrack | null
  micTrack: RemoteAudioTrack | null
  screenVideoTrack: LocalVideoTrack | RemoteVideoTrack | null
  screenAudioTrack: RemoteAudioTrack | null
}

export interface ScreenStageSnapshot {
  participantId: string
  participantName: string
  isLocal: boolean
  videoTrack: LocalVideoTrack | RemoteVideoTrack
  hasAudio: boolean
}

export interface LiveKitViewSnapshot {
  connectionState: string
  participants: MediaParticipantSnapshot[]
  activeScreen: ScreenStageSnapshot | null
  remoteAudioTracks: Array<{ sid: string; source: Track.Source; track: RemoteAudioTrack }>
}

export interface LiveKitLifecycleHandlers {
  onChange: (snapshot: LiveKitViewSnapshot) => void
  onReconnecting?: () => void
  onReconnected?: () => void
  onDisconnected?: (reason?: DisconnectReason) => void
  onMediaError?: (err: Error) => void
}

interface ByteCounter {
  bytes: number
  timestamp: number
}

export class LiveKitService {
  private room: Room | null = null
  private localScreenStream: MediaStream | null = null
  private localScreenVideoTrack: LocalVideoTrack | null = null
  private localScreenAudioTrack: LocalAudioTrack | null = null
  private handlers: LiveKitLifecycleHandlers | null = null
  private prevBytes = new Map<string, ByteCounter>()
  private stoppingScreen = false

  async connect(
    livekitUrl: string,
    token: string,
    handlers: LiveKitLifecycleHandlers
  ): Promise<void> {
    await this.disconnect()
    this.handlers = handlers
    this.prevBytes.clear()

    const room = new Room({
      adaptiveStream: false,
      dynacast: true,
      stopLocalTrackOnUnpublish: true,
      videoCaptureDefaults: {
        resolution: VideoPresets.h720.resolution
      }
    })
    this.room = room

    const emit = (): void => {
      if (this.room === room) {
        try {
          this.handlers?.onChange(this.buildSnapshot(room))
        } catch (err) {
          console.error('[livekit] emit snapshot error:', err)
        }
      }
    }

    room
      .on(RoomEvent.ConnectionStateChanged, emit)
      .on(RoomEvent.ParticipantConnected, emit)
      .on(RoomEvent.ParticipantDisconnected, emit)
      .on(RoomEvent.TrackSubscribed, emit)
      .on(RoomEvent.TrackUnsubscribed, emit)
      .on(RoomEvent.TrackMuted, emit)
      .on(RoomEvent.TrackUnmuted, emit)
      .on(RoomEvent.LocalTrackPublished, emit)
      .on(RoomEvent.LocalTrackUnpublished, emit)
      .on(RoomEvent.ActiveSpeakersChanged, emit)
      .on(RoomEvent.Reconnecting, () => {
        emit()
        this.handlers?.onReconnecting?.()
      })
      .on(RoomEvent.Reconnected, () => {
        emit()
        this.handlers?.onReconnected?.()
      })
      .on(RoomEvent.Disconnected, (reason) => {
        emit()
        if (this.room === room) {
          this.handlers?.onDisconnected?.(reason)
        }
      })
      .on(RoomEvent.MediaDevicesError, (err) => {
        this.handlers?.onMediaError?.(err)
      })

    await room.connect(livekitUrl, token, {
      autoSubscribe: true,
      maxRetries: 5,
      peerConnectionTimeout: 15_000
    })

    emit()
  }

  async setMicrophoneEnabled(enabled: boolean): Promise<boolean> {
    if (!this.room) return false
    await this.room.localParticipant.setMicrophoneEnabled(enabled)
    this.emitNow()
    return this.room.localParticipant.isMicrophoneEnabled
  }

  async setCameraEnabled(enabled: boolean): Promise<boolean> {
    if (!this.room) return false
    await this.room.localParticipant.setCameraEnabled(enabled)
    this.emitNow()
    return this.room.localParticipant.isCameraEnabled
  }

  async startScreenShare(options: {
    sourceId: string
    includeSystemAudio: boolean
    preset: ScreenSharePreset
    onTrackEnded: () => void
  }): Promise<{ hasSystemAudio: boolean }> {
    if (!this.room) {
      throw new Error('Belum terhubung ke room LiveKit.')
    }

    await this.stopScreenShare()

    await window.nuggas.prepareScreenShare({
      sourceId: options.sourceId,
      includeSystemAudio: options.includeSystemAudio
    })

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: options.preset.width, max: options.preset.width },
          height: { ideal: options.preset.height, max: options.preset.height },
          frameRate: { ideal: options.preset.fps, max: options.preset.fps }
        },
        audio: options.includeSystemAudio
      })
    } catch (err) {
      // Fallback: if Windows WASAPI loopback audio failed, retry video-only cleanly
      if (options.includeSystemAudio) {
        await window.nuggas.prepareScreenShare({
          sourceId: options.sourceId,
          includeSystemAudio: false
        })
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            width: { ideal: options.preset.width, max: options.preset.width },
            height: { ideal: options.preset.height, max: options.preset.height },
            frameRate: { ideal: options.preset.fps, max: options.preset.fps }
          },
          audio: false
        })
      } else {
        throw err
      }
    }

    const rawVideoTrack = stream.getVideoTracks()[0]
    if (!rawVideoTrack) {
      stream.getTracks().forEach((t) => t.stop())
      throw new Error('Gagal mendapatkan video track layar.')
    }

    try {
      rawVideoTrack.contentHint = options.preset.contentHint
    } catch {
      // ignore if unsupported
    }

    const rawAudioTrack = stream.getAudioTracks()[0] ?? null
    this.localScreenStream = stream

    const localVideoTrack = new LocalVideoTrack(rawVideoTrack, undefined, false)
    this.localScreenVideoTrack = localVideoTrack

    try {
      await this.room.localParticipant.publishTrack(localVideoTrack, {
        name: 'screen',
        source: Track.Source.ScreenShare,
        videoEncoding: {
          maxBitrate: options.preset.maxBitrate,
          maxFramerate: options.preset.fps
        },
        simulcast: false,
        degradationPreference:
          options.preset.contentHint === 'detail' ? 'maintain-resolution' : 'maintain-framerate'
      })

      let hasSystemAudio = false
      if (rawAudioTrack) {
        const localAudioTrack = new LocalAudioTrack(rawAudioTrack, undefined, false)
        this.localScreenAudioTrack = localAudioTrack
        await this.room.localParticipant.publishTrack(localAudioTrack, {
          name: 'screen_audio',
          source: Track.Source.ScreenShareAudio,
          dtx: false,
          audioPreset: AudioPresets.musicHighQuality
        })
        hasSystemAudio = true
      }

      rawVideoTrack.addEventListener(
        'ended',
        () => {
          void this.stopScreenShare().finally(() => {
            options.onTrackEnded()
          })
        },
        { once: true }
      )

      this.emitNow()
      return { hasSystemAudio }
    } catch (err) {
      await this.stopScreenShare()
      throw err
    }
  }

  async stopScreenShare(): Promise<void> {
    if (this.stoppingScreen) return
    this.stoppingScreen = true
    try {
      const room = this.room
      const videoTrack = this.localScreenVideoTrack
      const audioTrack = this.localScreenAudioTrack
      const stream = this.localScreenStream

      this.localScreenVideoTrack = null
      this.localScreenAudioTrack = null
      this.localScreenStream = null

      if (room && videoTrack) {
        try {
          await room.localParticipant.unpublishTrack(videoTrack, true)
        } catch {
          // ignore
        }
      }
      if (room && audioTrack) {
        try {
          await room.localParticipant.unpublishTrack(audioTrack, true)
        } catch {
          // ignore
        }
      }
      try {
        videoTrack?.stop()
      } catch {
        // ignore
      }
      try {
        audioTrack?.stop()
      } catch {
        // ignore
      }
      stream?.getTracks().forEach((t) => {
        try {
          t.stop()
        } catch {
          // ignore
        }
      })

      this.emitNow()
    } finally {
      this.stoppingScreen = false
    }
  }

  async disconnect(): Promise<void> {
    await this.stopScreenShare()
    const room = this.room
    this.room = null
    this.handlers = null
    this.prevBytes.clear()
    if (room) {
      try {
        room.removeAllListeners()
        await room.disconnect()
      } catch {
        // ignore
      }
    }
  }

  private emitNow(): void {
    if (this.room) {
      try {
        this.handlers?.onChange(this.buildSnapshot(this.room))
      } catch (err) {
        console.error('[livekit] emitNow error:', err)
      }
    }
  }

  private buildParticipantSnapshot(p: Participant, isLocal: boolean): MediaParticipantSnapshot {
    const camPub = p.getTrackPublication(Track.Source.Camera)
    const micPub = p.getTrackPublication(Track.Source.Microphone)
    const screenPub = p.getTrackPublication(Track.Source.ScreenShare)
    const screenAudioPub = p.getTrackPublication(Track.Source.ScreenShareAudio)

    const camTrack =
      camPub && !camPub.isMuted && camPub.track
        ? (camPub.track as LocalVideoTrack | RemoteVideoTrack)
        : null

    const screenVideoTrack =
      screenPub && !screenPub.isMuted && screenPub.track
        ? (screenPub.track as LocalVideoTrack | RemoteVideoTrack)
        : null

    const micTrack =
      !isLocal && micPub && micPub.track ? (micPub.track as RemoteAudioTrack) : null

    const screenAudioTrack =
      !isLocal && screenAudioPub && screenAudioPub.track
        ? (screenAudioPub.track as RemoteAudioTrack)
        : null

    const micMuted = !micPub || micPub.isMuted

    return {
      identity: p.identity,
      name: p.name || p.identity,
      isLocal,
      isSpeaking: p.isSpeaking,
      micMuted,
      camTrack,
      micTrack,
      screenVideoTrack,
      screenAudioTrack
    }
  }

  private buildSnapshot(room: Room): LiveKitViewSnapshot {
    const participants: MediaParticipantSnapshot[] = []
    participants.push(this.buildParticipantSnapshot(room.localParticipant, true))

    for (const remote of room.remoteParticipants.values()) {
      participants.push(this.buildParticipantSnapshot(remote, false))
    }

    let activeScreen: ScreenStageSnapshot | null = null
    for (const p of participants) {
      if (p.screenVideoTrack) {
        const hasAudio = p.isLocal
          ? Boolean(this.localScreenAudioTrack)
          : Boolean(p.screenAudioTrack)
        activeScreen = {
          participantId: p.identity,
          participantName: p.name,
          isLocal: p.isLocal,
          videoTrack: p.screenVideoTrack,
          hasAudio
        }
        break
      }
    }

    const remoteAudioTracks: Array<{
      sid: string
      source: Track.Source
      track: RemoteAudioTrack
    }> = []

    for (const remote of room.remoteParticipants.values()) {
      for (const pub of remote.audioTrackPublications.values()) {
        if (pub.track && pub.isSubscribed) {
          remoteAudioTracks.push({
            sid: pub.trackSid,
            source: pub.source,
            track: pub.track as RemoteAudioTrack
          })
        }
      }
    }

    return {
      connectionState: room.state,
      participants,
      activeScreen,
      remoteAudioTracks
    }
  }

  private computeKbps(key: string, currentBytes: number, timestampMs: number): number {
    const prev = this.prevBytes.get(key)
    this.prevBytes.set(key, { bytes: currentBytes, timestamp: timestampMs })
    if (!prev || timestampMs <= prev.timestamp || currentBytes < prev.bytes) {
      return 0
    }
    const deltaBits = (currentBytes - prev.bytes) * 8
    const deltaSec = (timestampMs - prev.timestamp) / 1000
    return Math.round(deltaBits / deltaSec / 1000)
  }

  private extractVideoStats(
    report: RTCStatsReport,
    direction: 'outbound' | 'inbound',
    keyPrefix: string
  ): { video: VideoTrackStats | null; rttMs: number | null } {
    const codecs = new Map<string, string>()
    let rttMs: number | null = null
    let rtpEntry: Record<string, unknown> | null = null

    report.forEach((stat) => {
      if (stat.type === 'codec' && typeof stat.mimeType === 'string') {
        codecs.set(stat.id, stat.mimeType.replace(/^video\//i, '').toUpperCase())
      }
      if (
        stat.type === 'candidate-pair' &&
        (stat.state === 'succeeded' || stat.nominated) &&
        typeof stat.currentRoundTripTime === 'number'
      ) {
        rttMs = Math.round(stat.currentRoundTripTime * 1000)
      }
      if (
        stat.type === (direction === 'outbound' ? 'outbound-rtp' : 'inbound-rtp') &&
        stat.kind === 'video'
      ) {
        rtpEntry = stat as Record<string, unknown>
      }
    })

    if (!rtpEntry) return { video: null, rttMs }

    const e = rtpEntry as Record<string, unknown>
    const codecId = typeof e.codecId === 'string' ? e.codecId : ''
    const codec = codecs.get(codecId) || 'N/A'
    const bytes =
      direction === 'outbound'
        ? Number(e.bytesSent ?? 0)
        : Number(e.bytesReceived ?? 0)
    const ts = Number(e.timestamp ?? Date.now())
    const bitrateKbps = this.computeKbps(`${keyPrefix}:${String(e.id ?? direction)}`, bytes, ts)

    const implementation =
      direction === 'outbound'
        ? String(e.encoderImplementation ?? 'unknown')
        : String(e.decoderImplementation ?? 'unknown')

    const video: VideoTrackStats = {
      codec,
      implementation,
      width: Number(e.frameWidth ?? 0),
      height: Number(e.frameHeight ?? 0),
      fps: Math.round(Number(e.framesPerSecond ?? 0)),
      bitrateKbps,
      packetsLost: Number(e.packetsLost ?? 0),
      jitterMs:
        typeof e.jitter === 'number' ? Math.round(e.jitter * 1000 * 10) / 10 : undefined
    }

    return { video, rttMs }
  }

  private extractAudioKbps(
    report: RTCStatsReport,
    direction: 'outbound' | 'inbound',
    keyPrefix: string
  ): number {
    let totalKbps = 0
    report.forEach((stat) => {
      if (
        stat.type === (direction === 'outbound' ? 'outbound-rtp' : 'inbound-rtp') &&
        stat.kind === 'audio'
      ) {
        const bytes =
          direction === 'outbound'
            ? Number(stat.bytesSent ?? 0)
            : Number(stat.bytesReceived ?? 0)
        const ts = Number(stat.timestamp ?? Date.now())
        totalKbps += this.computeKbps(`${keyPrefix}:${stat.id}`, bytes, ts)
      }
    })
    return totalKbps
  }

  async collectStats(): Promise<WebRtcStatsSnapshot | null> {
    const room = this.room
    if (!room || room.state !== ConnectionState.Connected) return null

    let rttMs: number | null = null
    let outboundScreen: VideoTrackStats | null = null
    let inboundScreen: VideoTrackStats | null = null
    let outboundCam: VideoTrackStats | null = null
    let outboundAudioKbps: number | null = null
    let inboundAudioKbps: number | null = null

    try {
      if (this.localScreenVideoTrack) {
        const report = await this.localScreenVideoTrack.getRTCStatsReport()
        if (report) {
          const parsed = this.extractVideoStats(report, 'outbound', 'out-screen')
          outboundScreen = parsed.video
          if (parsed.rttMs !== null) rttMs = parsed.rttMs
        }
      }

      const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera)
      if (camPub?.track && !camPub.isMuted) {
        const report = await (camPub.track as LocalVideoTrack).getRTCStatsReport()
        if (report) {
          const parsed = this.extractVideoStats(report, 'outbound', 'out-cam')
          outboundCam = parsed.video
          if (rttMs === null && parsed.rttMs !== null) rttMs = parsed.rttMs
        }
      }

      let outAudioSum = 0
      let hasOutAudio = false
      for (const pub of room.localParticipant.audioTrackPublications.values()) {
        if (pub.track && !pub.isMuted) {
          const report = await (pub.track as LocalAudioTrack).getRTCStatsReport()
          if (report) {
            outAudioSum += this.extractAudioKbps(report, 'outbound', `out-aud-${pub.trackSid}`)
            hasOutAudio = true
          }
        }
      }
      if (hasOutAudio) outboundAudioKbps = outAudioSum

      let inAudioSum = 0
      let hasInAudio = false
      for (const remote of room.remoteParticipants.values()) {
        const screenPub = remote.getTrackPublication(Track.Source.ScreenShare)
        if (screenPub?.track && screenPub.isSubscribed) {
          const report = await (screenPub.track as RemoteVideoTrack).getRTCStatsReport()
          if (report) {
            const parsed = this.extractVideoStats(report, 'inbound', `in-screen-${remote.identity}`)
            inboundScreen = parsed.video
            if (rttMs === null && parsed.rttMs !== null) rttMs = parsed.rttMs
          }
        }

        for (const pub of remote.audioTrackPublications.values()) {
          if (pub.track && pub.isSubscribed) {
            const report = await (pub.track as RemoteAudioTrack).getRTCStatsReport()
            if (report) {
              inAudioSum += this.extractAudioKbps(report, 'inbound', `in-aud-${pub.trackSid}`)
              hasInAudio = true
            }
          }
        }
      }
      if (hasInAudio) inboundAudioKbps = inAudioSum
    } catch {
      // Ignore transient stats errors while tracks are renegotiating
    }

    return {
      updatedAt: Date.now(),
      connectionState: room.state ?? ConnectionState.Disconnected,
      rttMs,
      outboundScreen,
      inboundScreen,
      outboundCam,
      outboundAudioKbps,
      inboundAudioKbps
    }
  }
}
