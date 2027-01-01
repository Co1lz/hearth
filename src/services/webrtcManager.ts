// Multi-Peer WebRTC Manager: Studio-Grade Opus Audio, HD Video, 1080p/60fps Screen Share, STUN/TURN & P2P DataChannel

import { registerSignalHandler, useAppStore } from '../store/useAppStore';
import { useVoiceStore } from '../store/useVoiceStore';
import { audioEngine } from './audioEngine';
import { p2pFileTransfer } from './p2pFileTransfer';
import type { AudioSettings, SignalPacket, VoiceParticipant } from '../types';

const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * Enhances WebRTC SDP Opus fmtp line for crystal-clear high-bitrate voice or stereo hi-fi music:
 * - Voice Studio: 128 kbps, 48kHz, in-band FEC, adaptive DTX
 * - Hi-Fi Music: 256 kbps stereo, 48kHz, in-band FEC, no DTX
 * - Low Bandwidth: 48 kbps, in-band FEC, DTX
 */
function tuneOpusSdp(sdp: string, settings: AudioSettings): string {
  const lines = sdp.split('\r\n');
  let opusPayload: string | null = null;
  for (const line of lines) {
    const m = line.match(/^a=rtpmap:(\d+)\s+opus\/48000\/2/i);
    if (m) {
      opusPayload = m[1];
      break;
    }
  }
  if (!opusPayload) return sdp;

  const isMusic = settings.profile === 'music';
  const isLow = settings.profile === 'low-bandwidth';
  const bitrate = isMusic ? 256000 : isLow ? 48000 : 128000;
  const params = [
    'minptime=10',
    'useinbandfec=1',
    `maxaveragebitrate=${bitrate}`,
    `usedtx=${isMusic ? 0 : 1}`,
    ...(isMusic ? ['stereo=1', 'sprop-stereo=1'] : ['stereo=0']),
  ].join(';');

  const fmtpPrefix = `a=fmtp:${opusPayload} `;
  let patched = false;
  const out = lines.map((line) => {
    if (line.startsWith(fmtpPrefix)) {
      patched = true;
      return `${fmtpPrefix}${params}`;
    }
    return line;
  });

  if (!patched) {
    const rtpmapIdx = out.findIndex((l) => l.startsWith(`a=rtpmap:${opusPayload} `));
    if (rtpmapIdx !== -1) {
      out.splice(rtpmapIdx + 1, 0, `${fmtpPrefix}${params}`);
    }
  }
  return out.join('\r\n');
}

class UrChatWebRTCManager {
  private peers = new Map<string, RTCPeerConnection>();
  private screenSenders = new Map<string, RTCRtpSender[]>();
  private rawMicStream: MediaStream | null = null;
  private unsubSignal: (() => void) | null = null;
  private statsTimer: number | null = null;
  private initialized = false;

  init(): void {
    if (this.initialized) return;
    this.initialized = true;

    audioEngine.setLevelCallback((userId, level) => {
      useVoiceStore.getState().setSpeakingLevel(userId, level);
    });

    audioEngine.setMicTestLevelCallback((level) => {
      useVoiceStore.getState().setMicTestLevel(level);
    });

    p2pFileTransfer.setUpdateHandler((transfer) => {
      useVoiceStore.getState().upsertP2PTransfer(transfer);
    });

    this.unsubSignal = registerSignalHandler((packet) => {
      this.handleSignal(packet);
    });
  }

  destroy(): void {
    this.stopMicTest();
    this.leaveVoice();
    this.unsubSignal?.();
    this.unsubSignal = null;
    this.initialized = false;
  }

  async refreshDevices(): Promise<void> {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${idx + 1}`,
        }));
      const outputs = list
        .filter((d) => d.kind === 'audiooutput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Speaker ${idx + 1}`,
        }));
      useVoiceStore.getState().setAvailableDevices(inputs, outputs);
    } catch {
      // ignore permission restrictions
    }
  }

  private buildAudioConstraints(settings: AudioSettings): MediaTrackConstraints {
    const isMusic = settings.profile === 'music';
    return {
      deviceId:
        settings.inputDeviceId && settings.inputDeviceId !== 'default'
          ? { exact: settings.inputDeviceId }
          : undefined,
      echoCancellation: isMusic ? false : settings.echoCancellation,
      noiseSuppression: isMusic ? false : settings.noiseSuppression,
      autoGainControl: isMusic ? false : settings.autoGainControl,
      sampleRate: { ideal: 48000 },
      sampleSize: { ideal: 16 },
      channelCount: isMusic ? { ideal: 2 } : { ideal: 1 },
    };
  }

  private async acquireRawMic(settings: AudioSettings): Promise<MediaStream | null> {
    if (!navigator.mediaDevices?.getUserMedia) return null;
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: this.buildAudioConstraints(settings),
        video: false,
      });
    } catch {
      // Fallback without exact deviceId if selected device was unplugged
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: settings.echoCancellation,
            noiseSuppression: settings.noiseSuppression,
            autoGainControl: settings.autoGainControl,
          },
          video: false,
        });
      } catch {
        return null;
      }
    }
  }

  async toggleMicTest(): Promise<boolean> {
    this.init();
    const vs = useVoiceStore.getState();
    if (vs.micTestActive) {
      this.stopMicTest();
      return false;
    }

    const raw = await this.acquireRawMic(vs.audioSettings);
    if (!raw) return false;

    this.refreshDevices();
    audioEngine.setControls({
      noiseGateEnabled: vs.noiseGateEnabled,
      noiseGateThreshold: vs.noiseGateThreshold,
      inputGain: vs.audioSettings.inputGain,
      voiceClarityEq: vs.audioSettings.voiceClarityEq,
    });
    await audioEngine.setOutputDevice(vs.audioSettings.outputDeviceId);
    await audioEngine.startMicTest(raw);
    vs.setMicTestActive(true);
    return true;
  }

  stopMicTest(): void {
    audioEngine.stopMicTest();
    useVoiceStore.getState().setMicTestActive(false);
  }

  /**
   * Hot-applies updated audio profile, microphone, DSP, or speaker device without dropping the call.
   */
  async applyAudioSettingsLive(): Promise<void> {
    const vs = useVoiceStore.getState();
    const s = vs.audioSettings;

    audioEngine.setControls({
      muted: vs.muted,
      deafened: vs.deafened,
      noiseGateEnabled: vs.noiseGateEnabled,
      noiseGateThreshold: vs.noiseGateThreshold,
      pttEnabled: vs.pttEnabled,
      pttActive: vs.pttActive,
      inputGain: s.inputGain,
      voiceClarityEq: s.voiceClarityEq,
    });
    await audioEngine.setOutputDevice(s.outputDeviceId);

    const myUserId = useAppStore.getState().currentUserId;
    if (!vs.activeVoiceChannelId || !myUserId) return;

    // Re-acquire mic with updated hardware constraints (echo cancel / stereo / deviceId)
    const nextRaw = await this.acquireRawMic(s);
    if (!nextRaw) return;

    this.rawMicStream?.getTracks().forEach((t) => t.stop());
    this.rawMicStream = nextRaw;

    const processed = audioEngine.attachLocalStream(myUserId, nextRaw);
    const audioTrack = processed?.getAudioTracks()[0] ?? nextRaw.getAudioTracks()[0];
    const existingVideoTracks = vs.localStream?.getVideoTracks() ?? [];
    const combined = new MediaStream([...(audioTrack ? [audioTrack] : []), ...existingVideoTracks]);
    vs.setLocalStream(combined);

    const targetBps = s.profile === 'music' ? 256_000 : s.profile === 'low-bandwidth' ? 48_000 : 128_000;
    for (const [peerId, pc] of this.peers.entries()) {
      const audioSender = pc.getSenders().find((snd) => snd.track?.kind === 'audio');
      if (audioSender && audioTrack) {
        try {
          await audioSender.replaceTrack(audioTrack);
          const params = audioSender.getParameters();
          if (!params.encodings || params.encodings.length === 0) params.encodings = [{}];
          params.encodings[0].maxBitrate = targetBps;
          await audioSender.setParameters(params);
        } catch {
          // ignore browser restrictions
        }
      }
      await this.renegotiate(peerId, pc);
    }
  }

  private getIceServers(): RTCIceServer[] {
    const turn = useVoiceStore.getState().turnConfig;
    const servers: RTCIceServer[] = [...DEFAULT_STUN_SERVERS];
    if (turn.enabled && turn.urls.trim()) {
      servers.push({
        urls: turn.urls.trim(),
        username: turn.username || undefined,
        credential: turn.credential || undefined,
      });
    }
    return servers;
  }

  async joinVoice(serverId: string, channelId: string): Promise<void> {
    this.init();
    this.stopMicTest();
    const myUserId = useAppStore.getState().currentUserId;
    if (!myUserId) return;

    const currentCh = useVoiceStore.getState().activeVoiceChannelId;
    if (currentCh === channelId) return;
    if (currentCh) {
      this.leaveVoice();
    }

    const vs = useVoiceStore.getState();
    const rawStream = await this.acquireRawMic(vs.audioSettings);
    this.rawMicStream = rawStream;
    this.refreshDevices();

    audioEngine.setControls({
      muted: vs.muted,
      deafened: vs.deafened,
      noiseGateEnabled: vs.noiseGateEnabled,
      noiseGateThreshold: vs.noiseGateThreshold,
      pttEnabled: vs.pttEnabled,
      pttActive: vs.pttActive,
      inputGain: vs.audioSettings.inputGain,
      voiceClarityEq: vs.audioSettings.voiceClarityEq,
    });
    await audioEngine.setOutputDevice(vs.audioSettings.outputDeviceId);

    const processedStream = audioEngine.attachLocalStream(myUserId, rawStream);
    const activeOutgoingStream = processedStream ?? rawStream;

    vs.setVoiceRoom(channelId, serverId);
    vs.setLocalStream(activeOutgoingStream);

    const myParticipant: VoiceParticipant = {
      userId: myUserId,
      channelId,
      serverId,
      muted: vs.muted,
      deafened: vs.deafened,
      cameraOn: false,
      screenSharing: false,
      joinedAt: new Date().toISOString(),
    };
    vs.upsertParticipant(myParticipant);

    useAppStore.getState().sendSignal({
      type: 'voice:join',
      from: myUserId,
      channelId,
      serverId,
      payload: myParticipant,
    });

    this.startStatsLoop();
  }

  leaveVoice(): void {
    const myUserId = useAppStore.getState().currentUserId;
    const vs = useVoiceStore.getState();

    if (vs.activeVoiceChannelId && myUserId) {
      useAppStore.getState().sendSignal({
        type: 'voice:leave',
        from: myUserId,
        channelId: vs.activeVoiceChannelId,
        serverId: vs.activeServerId ?? undefined,
      });
    }

    if (this.statsTimer) {
      window.clearInterval(this.statsTimer);
      this.statsTimer = null;
    }

    this.rawMicStream?.getTracks().forEach((t) => t.stop());
    this.rawMicStream = null;
    vs.localStream?.getTracks().forEach((t) => t.stop());
    vs.screenStream?.getTracks().forEach((t) => t.stop());

    for (const [peerId, pc] of this.peers.entries()) {
      pc.close();
      p2pFileTransfer.unregisterChannel(peerId);
    }
    this.peers.clear();
    this.screenSenders.clear();
    audioEngine.stopAll();

    vs.setLocalStream(null);
    vs.setScreenStream(null);
    vs.setCameraOn(false);
    vs.setScreenSharing(false);
    vs.clearParticipants();
    vs.setVoiceRoom(null, null);
  }

  broadcastMyState(): void {
    const myUserId = useAppStore.getState().currentUserId;
    const vs = useVoiceStore.getState();
    audioEngine.setControls({
      muted: vs.muted,
      deafened: vs.deafened,
      noiseGateEnabled: vs.noiseGateEnabled,
      noiseGateThreshold: vs.noiseGateThreshold,
      pttEnabled: vs.pttEnabled,
      pttActive: vs.pttActive,
      inputGain: vs.audioSettings.inputGain,
      voiceClarityEq: vs.audioSettings.voiceClarityEq,
    });

    if (!myUserId || !vs.activeVoiceChannelId || !vs.activeServerId) return;

    const state: VoiceParticipant = {
      userId: myUserId,
      channelId: vs.activeVoiceChannelId,
      serverId: vs.activeServerId,
      muted: vs.muted,
      deafened: vs.deafened,
      cameraOn: vs.cameraOn,
      screenSharing: vs.screenSharing,
      joinedAt: vs.participants[myUserId]?.joinedAt || new Date().toISOString(),
    };
    vs.upsertParticipant(state);

    useAppStore.getState().sendSignal({
      type: 'voice:state',
      from: myUserId,
      channelId: vs.activeVoiceChannelId,
      serverId: vs.activeServerId,
      payload: state,
    });
  }

  async toggleCamera(): Promise<boolean> {
    const vs = useVoiceStore.getState();
    if (!vs.activeVoiceChannelId) return false;

    if (vs.cameraOn) {
      vs.localStream?.getVideoTracks().forEach((t) => {
        t.stop();
        vs.localStream?.removeTrack(t);
      });
      vs.setCameraOn(false);
      this.broadcastMyState();
      return false;
    }

    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      });
      const videoTrack = camStream.getVideoTracks()[0];
      const baseStream = vs.localStream
        ? new MediaStream([...vs.localStream.getTracks(), videoTrack])
        : camStream;
      vs.setLocalStream(baseStream);
      vs.setCameraOn(true);

      for (const [peerId, pc] of this.peers.entries()) {
        pc.addTrack(videoTrack, baseStream);
        await this.renegotiate(peerId, pc);
      }

      this.broadcastMyState();
      return true;
    } catch {
      return false;
    }
  }

  async toggleScreenShare1080p60(): Promise<boolean> {
    const vs = useVoiceStore.getState();
    const myUserId = useAppStore.getState().currentUserId;
    if (!vs.activeVoiceChannelId || !myUserId) return false;

    if (vs.screenSharing) {
      this.stopScreenShare();
      return false;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920, max: 3840 },
          height: { ideal: 1080, max: 2160 },
          frameRate: { ideal: 60, max: 60 },
        },
        audio: vs.screenSystemAudio,
      });

      const videoTrack = displayStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.contentHint = 'detail';
        videoTrack.onended = () => {
          this.stopScreenShare();
        };
      }

      vs.setScreenStream(displayStream);
      vs.setScreenSharing(true);
      vs.setPinnedScreenUserId(myUserId);

      for (const [peerId, pc] of this.peers.entries()) {
        const senders: RTCRtpSender[] = [];
        for (const track of displayStream.getTracks()) {
          const sender = pc.addTrack(track, displayStream);
          if (track.kind === 'video') {
            try {
              const params = sender.getParameters();
              if (!params.encodings || params.encodings.length === 0) {
                params.encodings = [{}];
              }
              params.encodings[0].maxBitrate = 8_000_000;
              params.encodings[0].maxFramerate = 60;
              await sender.setParameters(params);
            } catch {
              // ignore
            }
          }
          senders.push(sender);
        }
        this.screenSenders.set(peerId, senders);
        await this.renegotiate(peerId, pc);
      }

      this.broadcastMyState();
      return true;
    } catch {
      return false;
    }
  }

  stopScreenShare(): void {
    const vs = useVoiceStore.getState();
    const myUserId = useAppStore.getState().currentUserId;
    vs.screenStream?.getTracks().forEach((t) => t.stop());
    vs.setScreenStream(null);
    vs.setScreenSharing(false);
    if (vs.pinnedScreenUserId === myUserId) {
      vs.setPinnedScreenUserId(null);
    }

    for (const [peerId, senders] of this.screenSenders.entries()) {
      const pc = this.peers.get(peerId);
      if (pc) {
        senders.forEach((s) => {
          try {
            pc.removeTrack(s);
          } catch {
            // ignore
          }
        });
        this.renegotiate(peerId, pc);
      }
    }
    this.screenSenders.clear();
    this.broadcastMyState();
  }

  private createPeerConnection(peerId: string, initiator: boolean): RTCPeerConnection {
    const existing = this.peers.get(peerId);
    if (existing) existing.close();

    const pc = new RTCPeerConnection({ iceServers: this.getIceServers() });
    this.peers.set(peerId, pc);

    const vs = useVoiceStore.getState();
    const myUserId = useAppStore.getState().currentUserId!;
    const targetBps =
      vs.audioSettings.profile === 'music'
        ? 256_000
        : vs.audioSettings.profile === 'low-bandwidth'
        ? 48_000
        : 128_000;

    if (vs.localStream) {
      for (const track of vs.localStream.getTracks()) {
        const sender = pc.addTrack(track, vs.localStream);
        if (track.kind === 'audio') {
          try {
            const params = sender.getParameters();
            if (!params.encodings || params.encodings.length === 0) params.encodings = [{}];
            params.encodings[0].maxBitrate = targetBps;
            sender.setParameters(params).catch(() => undefined);
          } catch {
            // ignore
          }
        }
      }
    }
    if (vs.screenStream) {
      const senders: RTCRtpSender[] = [];
      for (const track of vs.screenStream.getTracks()) {
        senders.push(pc.addTrack(track, vs.screenStream));
      }
      this.screenSenders.set(peerId, senders);
    }

    if (initiator) {
      const dc = pc.createDataChannel('hearth-p2p', { ordered: true });
      this.wireDataChannel(peerId, dc);
    } else {
      pc.ondatachannel = (ev) => {
        if (ev.channel.label === 'hearth-p2p') {
          this.wireDataChannel(peerId, ev.channel);
        }
      };
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        useAppStore.getState().sendSignal({
          type: 'rtc:ice',
          from: myUserId,
          to: peerId,
          channelId: vs.activeVoiceChannelId ?? undefined,
          payload: ev.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] || new MediaStream([ev.track]);
      const current = useVoiceStore.getState();
      const existingRemote = current.remoteStreams[peerId];

      if (ev.track.kind === 'video' && existingRemote && existingRemote.id !== stream.id) {
        current.setRemoteScreenStream(peerId, stream);
        ev.track.onended = () => useVoiceStore.getState().setRemoteScreenStream(peerId, null);
      } else {
        current.setRemoteStream(peerId, stream);
        if (ev.track.kind === 'audio') {
          const vol = current.userVolumes[peerId] ?? 100;
          const localMute = Boolean(current.localMutedUsers[peerId]);
          audioEngine.attachRemoteStream(peerId, stream, vol, localMute);
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        p2pFileTransfer.unregisterChannel(peerId);
        useVoiceStore.getState().setConnectedPeers(p2pFileTransfer.getConnectedPeerIds());
      }
    };

    return pc;
  }

  private wireDataChannel(peerId: string, dc: RTCDataChannel): void {
    p2pFileTransfer.registerChannel(peerId, dc);
    dc.onopen = () => {
      useVoiceStore.getState().setConnectedPeers(p2pFileTransfer.getConnectedPeerIds());
    };
    dc.onclose = () => {
      useVoiceStore.getState().setConnectedPeers(p2pFileTransfer.getConnectedPeerIds());
    };
  }

  private async renegotiate(peerId: string, pc: RTCPeerConnection): Promise<void> {
    const myUserId = useAppStore.getState().currentUserId;
    const vs = useVoiceStore.getState();
    if (!myUserId || !vs.activeVoiceChannelId) return;
    try {
      const offer = await pc.createOffer();
      const tunedOffer: RTCSessionDescriptionInit = {
        type: offer.type,
        sdp: offer.sdp ? tuneOpusSdp(offer.sdp, vs.audioSettings) : offer.sdp,
      };
      await pc.setLocalDescription(tunedOffer);
      useAppStore.getState().sendSignal({
        type: 'rtc:offer',
        from: myUserId,
        to: peerId,
        channelId: vs.activeVoiceChannelId,
        payload: tunedOffer,
      });
    } catch {
      // ignore glare
    }
  }

  private async handleSignal(packet: SignalPacket): Promise<void> {
    const myUserId = useAppStore.getState().currentUserId;
    const vs = useVoiceStore.getState();
    if (!myUserId || packet.from === myUserId) return;
    if (packet.to && packet.to !== myUserId) return;

    if (packet.type === 'voice:join') {
      const p = packet.payload as VoiceParticipant | undefined;
      if (p) vs.upsertParticipant(p);

      if (vs.activeVoiceChannelId && packet.channelId === vs.activeVoiceChannelId) {
        this.broadcastMyState();
        const pc = this.createPeerConnection(packet.from, true);
        await this.renegotiate(packet.from, pc);
      }
      return;
    }

    if (packet.type === 'voice:leave') {
      vs.removeParticipant(packet.from);
      const pc = this.peers.get(packet.from);
      if (pc) {
        pc.close();
        this.peers.delete(packet.from);
      }
      audioEngine.detachRemoteStream(packet.from);
      p2pFileTransfer.unregisterChannel(packet.from);
      vs.setConnectedPeers(p2pFileTransfer.getConnectedPeerIds());
      return;
    }

    if (packet.type === 'voice:state') {
      const p = packet.payload as VoiceParticipant | undefined;
      if (p) vs.upsertParticipant(p);
      return;
    }

    if (!vs.activeVoiceChannelId || packet.channelId !== vs.activeVoiceChannelId) return;

    if (packet.type === 'rtc:offer') {
      const pc = this.peers.get(packet.from) ?? this.createPeerConnection(packet.from, false);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(packet.payload as RTCSessionDescriptionInit));
        const answer = await pc.createAnswer();
        const tunedAnswer: RTCSessionDescriptionInit = {
          type: answer.type,
          sdp: answer.sdp ? tuneOpusSdp(answer.sdp, vs.audioSettings) : answer.sdp,
        };
        await pc.setLocalDescription(tunedAnswer);
        useAppStore.getState().sendSignal({
          type: 'rtc:answer',
          from: myUserId,
          to: packet.from,
          channelId: vs.activeVoiceChannelId,
          payload: tunedAnswer,
        });
      } catch (err) {
        console.warn('[UrChat WebRTC] Failed to handle offer:', err);
      }
    } else if (packet.type === 'rtc:answer') {
      const pc = this.peers.get(packet.from);
      if (pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(packet.payload as RTCSessionDescriptionInit));
        } catch {
          // ignore
        }
      }
    } else if (packet.type === 'rtc:ice') {
      const pc = this.peers.get(packet.from);
      if (pc && packet.payload) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(packet.payload as RTCIceCandidateInit));
        } catch {
          // ignore
        }
      }
    }
  }

  private startStatsLoop(): void {
    if (this.statsTimer) window.clearInterval(this.statsTimer);
    this.statsTimer = window.setInterval(async () => {
      const vs = useVoiceStore.getState();
      const firstPc = this.peers.values().next().value as RTCPeerConnection | undefined;
      if (!firstPc) {
        vs.setPingMs(12);
        return;
      }
      try {
        const stats = await firstPc.getStats();
        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.state === 'succeeded' && report.currentRoundTripTime) {
            vs.setPingMs(Math.max(1, Math.round(report.currentRoundTripTime * 1000)));
          }
        });
      } catch {
        // ignore
      }
    }, 3000);
  }
}

export const webrtcManager = new UrChatWebRTCManager();
