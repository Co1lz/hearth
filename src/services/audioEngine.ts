// WebAudio Engine: AnalyserNode speaking ring, Noise Gate, and Per-User GainNode (0-200%)

interface RemoteAudioPipeline {
  source: MediaStreamAudioSourceNode;
  gain: GainNode;
  analyser: AnalyserNode;
  audioEl: HTMLAudioElement;
}

class HearthAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localSource: MediaStreamAudioSourceNode | null = null;
  private remotePipelines = new Map<string, RemoteAudioPipeline>();
  private rafId: number | null = null;
  private levelCallback: ((userId: string, level: number) => void) | null = null;
  private localUserId: string | null = null;
  private noiseGateEnabled = true;
  private noiseGateThreshold = 0.04;
  private localStreamRef: MediaStream | null = null;
  private userMuted = false;
  private pttEnabled = false;
  private pttActive = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  setLevelCallback(cb: (userId: string, level: number) => void): void {
    this.levelCallback = cb;
  }

  setControls(opts: {
    muted?: boolean;
    deafened?: boolean;
    noiseGateEnabled?: boolean;
    noiseGateThreshold?: number;
    pttEnabled?: boolean;
    pttActive?: boolean;
  }): void {
    if (opts.muted !== undefined) this.userMuted = opts.muted;
    if (opts.noiseGateEnabled !== undefined) this.noiseGateEnabled = opts.noiseGateEnabled;
    if (opts.noiseGateThreshold !== undefined) this.noiseGateThreshold = opts.noiseGateThreshold;
    if (opts.pttEnabled !== undefined) this.pttEnabled = opts.pttEnabled;
    if (opts.pttActive !== undefined) this.pttActive = opts.pttActive;

    if (opts.deafened !== undefined && this.masterGain) {
      this.masterGain.gain.value = opts.deafened ? 0 : 1;
    }
    this.applyLocalTrackGate(1);
  }

  attachLocalStream(userId: string, stream: MediaStream | null): void {
    this.detachLocalStream();
    this.localUserId = userId;
    this.localStreamRef = stream;
    if (!stream || stream.getAudioTracks().length === 0) return;

    const ctx = this.ensureContext();
    this.localSource = ctx.createMediaStreamSource(stream);
    this.localAnalyser = ctx.createAnalyser();
    this.localAnalyser.fftSize = 512;
    this.localAnalyser.smoothingTimeConstant = 0.6;
    this.localSource.connect(this.localAnalyser);
    this.startLoop();
  }

  detachLocalStream(): void {
    try {
      this.localSource?.disconnect();
    } catch {
      // ignore
    }
    this.localSource = null;
    this.localAnalyser = null;
    this.localStreamRef = null;
  }

  attachRemoteStream(userId: string, stream: MediaStream, volumePercent = 100, locallyMuted = false): void {
    this.detachRemoteStream(userId);
    if (stream.getAudioTracks().length === 0) return;

    const ctx = this.ensureContext();
    // Chrome requires a muted HTMLAudioElement referencing the remote WebRTC stream for WebAudio processing
    const audioEl = new Audio();
    audioEl.srcObject = stream;
    audioEl.muted = true;
    audioEl.play().catch(() => undefined);

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.6;

    const gain = ctx.createGain();
    gain.gain.value = locallyMuted ? 0 : Math.max(0, Math.min(2, volumePercent / 100));

    source.connect(analyser);
    analyser.connect(gain);
    gain.connect(this.masterGain!);

    this.remotePipelines.set(userId, { source, gain, analyser, audioEl });
    this.startLoop();
  }

  updateRemoteVolume(userId: string, volumePercent: number, locallyMuted: boolean): void {
    const pipe = this.remotePipelines.get(userId);
    if (!pipe) return;
    pipe.gain.gain.value = locallyMuted ? 0 : Math.max(0, Math.min(2, volumePercent / 100));
  }

  detachRemoteStream(userId: string): void {
    const pipe = this.remotePipelines.get(userId);
    if (!pipe) return;
    try {
      pipe.source.disconnect();
      pipe.analyser.disconnect();
      pipe.gain.disconnect();
      pipe.audioEl.srcObject = null;
    } catch {
      // ignore
    }
    this.remotePipelines.delete(userId);
  }

  stopAll(): void {
    this.detachLocalStream();
    for (const userId of Array.from(this.remotePipelines.keys())) {
      this.detachRemoteStream(userId);
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private computeRms(analyser: AnalyserNode): number {
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const normalized = (data[i] - 128) / 128;
      sum += normalized * normalized;
    }
    return Math.min(1, Math.sqrt(sum / data.length) * 3.2);
  }

  private applyLocalTrackGate(rms: number): void {
    if (!this.localStreamRef) return;
    const tracks = this.localStreamRef.getAudioTracks();
    const canTransmit =
      !this.userMuted &&
      (!this.pttEnabled || this.pttActive) &&
      (!this.noiseGateEnabled || rms >= this.noiseGateThreshold * 0.65);

    for (const track of tracks) {
      track.enabled = canTransmit;
    }
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const tick = () => {
      if (this.localAnalyser && this.localUserId) {
        const rms = this.computeRms(this.localAnalyser);
        const allowed = !this.userMuted && (!this.pttEnabled || this.pttActive);
        this.applyLocalTrackGate(rms);
        const effective =
          allowed && (!this.noiseGateEnabled || rms >= this.noiseGateThreshold) ? rms : 0;
        this.levelCallback?.(this.localUserId, effective);
      }

      for (const [userId, pipe] of this.remotePipelines.entries()) {
        const rms = this.computeRms(pipe.analyser);
        this.levelCallback?.(userId, rms > 0.03 ? rms : 0);
      }

      if (this.localAnalyser || this.remotePipelines.size > 0) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }
}

export const audioEngine = new HearthAudioEngine();
