// Studio WebAudio DSP Engine:
// - Outgoing Vocal Chain: High-Pass Rumble Filter (80 Hz) -> Presence EQ (3.2 kHz) -> Broadcast Compressor
//   -> Smooth Hysteresis Noise Gate (15ms attack / 280ms hold / 180ms release, zero clicks) -> Processed WebRTC Track
// - Incoming Chain: Per-User Gain (0-200%) -> Anti-Clipping Master Limiter -> Speaker Output (with setSinkId routing)
// - Live Mic Test Loopback & Real-Time Metering

interface RemoteAudioPipeline {
  source: MediaStreamAudioSourceNode;
  gain: GainNode;
  analyser: AnalyserNode;
  audioEl: HTMLAudioElement;
}

class UrChatAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private outputDest: MediaStreamAudioDestinationNode | null = null;
  private outputAudioEl: HTMLAudioElement | null = null;
  private currentOutputDeviceId = 'default';

  // Local studio DSP nodes
  private localSource: MediaStreamAudioSourceNode | null = null;
  private localInputGain: GainNode | null = null;
  private localHighPass: BiquadFilterNode | null = null;
  private localPresenceEq: BiquadFilterNode | null = null;
  private localCompressor: DynamicsCompressorNode | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localGateGain: GainNode | null = null;
  private localProcessedDest: MediaStreamAudioDestinationNode | null = null;
  private localLoopbackGain: GainNode | null = null;
  private processedLocalStream: MediaStream | null = null;

  private remotePipelines = new Map<string, RemoteAudioPipeline>();
  private rafId: number | null = null;
  private levelCallback: ((userId: string, level: number) => void) | null = null;
  private micTestLevelCallback: ((level: number) => void) | null = null;

  private localUserId: string | null = null;
  private noiseGateEnabled = true;
  private noiseGateThreshold = 0.035;
  private inputGainPercent = 100;
  private voiceClarityEq = true;
  private userMuted = false;
  private pttEnabled = false;
  private pttActive = false;
  private gateOpenUntil = 0;
  private gateCurrentlyOpen = false;
  private micTestStream: MediaStream | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive', sampleRate: 48000 });

      // Master incoming chain with anti-clipping brickwall limiter
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;

      this.masterLimiter = this.ctx.createDynamicsCompressor();
      this.masterLimiter.threshold.value = -3;
      this.masterLimiter.knee.value = 6;
      this.masterLimiter.ratio.value = 12;
      this.masterLimiter.attack.value = 0.003;
      this.masterLimiter.release.value = 0.15;

      this.masterGain.connect(this.masterLimiter);

      // Route to destination (or sinkId-capable audio element when a custom output device is selected)
      this.masterLimiter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  async setOutputDevice(deviceId: string): Promise<void> {
    this.currentOutputDeviceId = deviceId || 'default';
    if (!this.ctx || !this.masterLimiter) return;

    const audioProto = HTMLMediaElement.prototype as HTMLMediaElement & {
      setSinkId?: (id: string) => Promise<void>;
    };
    if (typeof audioProto.setSinkId !== 'function') return;

    try {
      if (!this.outputDest) {
        this.outputDest = this.ctx.createMediaStreamDestination();
        this.outputAudioEl = new Audio();
        this.outputAudioEl.srcObject = this.outputDest.stream;
        this.outputAudioEl.autoplay = true;
      }

      if (this.currentOutputDeviceId === 'default') {
        try {
          this.masterLimiter.disconnect(this.outputDest);
        } catch {
          // ignore
        }
        try {
          this.masterLimiter.connect(this.ctx.destination);
        } catch {
          // ignore
        }
        this.outputAudioEl?.pause();
      } else {
        try {
          this.masterLimiter.disconnect(this.ctx.destination);
        } catch {
          // ignore
        }
        this.masterLimiter.connect(this.outputDest);
        const elWithSink = this.outputAudioEl as HTMLAudioElement & {
          setSinkId: (id: string) => Promise<void>;
        };
        await elWithSink.setSinkId(this.currentOutputDeviceId);
        await this.outputAudioEl?.play().catch(() => undefined);
      }
    } catch {
      // Fall back safely to default destination
      try {
        this.masterLimiter.connect(this.ctx.destination);
      } catch {
        // ignore
      }
    }
  }

  setLevelCallback(cb: (userId: string, level: number) => void): void {
    this.levelCallback = cb;
  }

  setMicTestLevelCallback(cb: (level: number) => void): void {
    this.micTestLevelCallback = cb;
  }

  setControls(opts: {
    muted?: boolean;
    deafened?: boolean;
    noiseGateEnabled?: boolean;
    noiseGateThreshold?: number;
    pttEnabled?: boolean;
    pttActive?: boolean;
    inputGain?: number;
    voiceClarityEq?: boolean;
  }): void {
    if (opts.muted !== undefined) this.userMuted = opts.muted;
    if (opts.noiseGateEnabled !== undefined) this.noiseGateEnabled = opts.noiseGateEnabled;
    if (opts.noiseGateThreshold !== undefined) this.noiseGateThreshold = opts.noiseGateThreshold;
    if (opts.pttEnabled !== undefined) this.pttEnabled = opts.pttEnabled;
    if (opts.pttActive !== undefined) this.pttActive = opts.pttActive;
    if (opts.inputGain !== undefined) {
      this.inputGainPercent = Math.max(50, Math.min(200, opts.inputGain));
      if (this.localInputGain && this.ctx) {
        this.localInputGain.gain.setTargetAtTime(this.inputGainPercent / 100, this.ctx.currentTime, 0.02);
      }
    }
    if (opts.voiceClarityEq !== undefined) {
      this.voiceClarityEq = opts.voiceClarityEq;
      this.applyEqTuning();
    }

    if (opts.deafened !== undefined && this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(opts.deafened ? 0 : 1, this.ctx.currentTime, 0.015);
    }

    this.updateSmoothGate(1);
  }

  private applyEqTuning(): void {
    if (!this.ctx || !this.localHighPass || !this.localPresenceEq) return;
    const now = this.ctx.currentTime;
    // When Voice Clarity EQ is ON: cut sub-80Hz fan/desk rumble + add gentle +2.5dB vocal presence @ 3.2kHz
    // When OFF (e.g. Hi-Fi Music mode): flat transparent passthrough!
    this.localHighPass.frequency.setTargetAtTime(this.voiceClarityEq ? 85 : 20, now, 0.02);
    this.localPresenceEq.gain.setTargetAtTime(this.voiceClarityEq ? 2.5 : 0, now, 0.02);
  }

  /**
   * Attaches raw microphone stream into the Studio DSP chain and returns the clean processed
   * MediaStream to send over WebRTC (with smooth hysteresis gate & zero track-toggle clicks).
   */
  attachLocalStream(userId: string, rawStream: MediaStream | null): MediaStream | null {
    this.detachLocalStream();
    this.localUserId = userId;
    if (!rawStream || rawStream.getAudioTracks().length === 0) return null;

    const ctx = this.ensureContext();
    this.localSource = ctx.createMediaStreamSource(rawStream);

    // 1. Input Gain (50% - 200%)
    this.localInputGain = ctx.createGain();
    this.localInputGain.gain.value = this.inputGainPercent / 100;

    // 2. High-Pass Rumble / Desk Vibration / Fan Filter (85 Hz)
    this.localHighPass = ctx.createBiquadFilter();
    this.localHighPass.type = 'highpass';
    this.localHighPass.frequency.value = this.voiceClarityEq ? 85 : 20;
    this.localHighPass.Q.value = 0.7;

    // 3. Vocal Presence Clarity EQ (+2.5 dB peaking @ 3.2 kHz)
    this.localPresenceEq = ctx.createBiquadFilter();
    this.localPresenceEq.type = 'peaking';
    this.localPresenceEq.frequency.value = 3200;
    this.localPresenceEq.Q.value = 1.1;
    this.localPresenceEq.gain.value = this.voiceClarityEq ? 2.5 : 0;

    // 4. Broadcast Vocal Dynamics Compressor (levels quiet speech, prevents shouting distortion)
    this.localCompressor = ctx.createDynamicsCompressor();
    this.localCompressor.threshold.value = -20;
    this.localCompressor.knee.value = 16;
    this.localCompressor.ratio.value = 3.5;
    this.localCompressor.attack.value = 0.008;
    this.localCompressor.release.value = 0.14;

    // 5. Analyser for accurate post-EQ / pre-gate RMS metering
    this.localAnalyser = ctx.createAnalyser();
    this.localAnalyser.fftSize = 512;
    this.localAnalyser.smoothingTimeConstant = 0.55;

    // 6. Smooth Hysteresis Gate GainNode (eliminates clicks & word-end chop)
    this.localGateGain = ctx.createGain();
    this.localGateGain.gain.value = this.userMuted ? 0 : 1;

    // 7. Processed WebRTC destination stream
    this.localProcessedDest = ctx.createMediaStreamDestination();

    // Wire DSP chain
    this.localSource.connect(this.localInputGain);
    this.localInputGain.connect(this.localHighPass);
    this.localHighPass.connect(this.localPresenceEq);
    this.localPresenceEq.connect(this.localCompressor);
    this.localCompressor.connect(this.localAnalyser);
    this.localAnalyser.connect(this.localGateGain);
    this.localGateGain.connect(this.localProcessedDest);

    this.processedLocalStream = this.localProcessedDest.stream;
    this.startLoop();
    return this.processedLocalStream;
  }

  getProcessedLocalStream(): MediaStream | null {
    return this.processedLocalStream;
  }

  async startMicTest(rawStream: MediaStream): Promise<void> {
    this.stopMicTest();
    this.micTestStream = rawStream;
    this.attachLocalStream('__mic_test__', rawStream);
    if (this.ctx && this.localGateGain && this.masterLimiter) {
      this.localLoopbackGain = this.ctx.createGain();
      this.localLoopbackGain.gain.value = 0.85;
      this.localGateGain.connect(this.localLoopbackGain);
      this.localLoopbackGain.connect(this.masterLimiter);
    }
  }

  stopMicTest(): void {
    try {
      this.localLoopbackGain?.disconnect();
    } catch {
      // ignore
    }
    this.localLoopbackGain = null;
    if (this.micTestStream) {
      this.micTestStream.getTracks().forEach((t) => t.stop());
      this.micTestStream = null;
    }
    if (this.localUserId === '__mic_test__') {
      this.detachLocalStream();
    }
  }

  detachLocalStream(): void {
    const nodes = [
      this.localSource,
      this.localInputGain,
      this.localHighPass,
      this.localPresenceEq,
      this.localCompressor,
      this.localAnalyser,
      this.localGateGain,
      this.localLoopbackGain,
    ];
    for (const n of nodes) {
      try {
        n?.disconnect();
      } catch {
        // ignore
      }
    }
    this.localSource = null;
    this.localInputGain = null;
    this.localHighPass = null;
    this.localPresenceEq = null;
    this.localCompressor = null;
    this.localAnalyser = null;
    this.localGateGain = null;
    this.localLoopbackGain = null;
    this.localProcessedDest = null;
    this.processedLocalStream = null;
    this.gateCurrentlyOpen = false;
  }

  attachRemoteStream(userId: string, stream: MediaStream, volumePercent = 100, locallyMuted = false): void {
    this.detachRemoteStream(userId);
    if (stream.getAudioTracks().length === 0) return;

    const ctx = this.ensureContext();
    // Chrome requires a muted HTMLAudioElement referencing remote WebRTC streams for WebAudio activation
    const audioEl = new Audio();
    audioEl.srcObject = stream;
    audioEl.muted = true;
    audioEl.play().catch(() => undefined);

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.55;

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
    if (!pipe || !this.ctx) return;
    const target = locallyMuted ? 0 : Math.max(0, Math.min(2, volumePercent / 100));
    pipe.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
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
    this.stopMicTest();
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
    return Math.min(1, Math.sqrt(sum / data.length) * 3.4);
  }

  private updateSmoothGate(rms: number): void {
    if (!this.localGateGain || !this.ctx) return;
    const nowMs = performance.now();
    const isTesting = this.localUserId === '__mic_test__';
    const hardBlocked = !isTesting && (this.userMuted || (this.pttEnabled && !this.pttActive));

    if (hardBlocked) {
      if (this.gateCurrentlyOpen) {
        this.localGateGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
        this.gateCurrentlyOpen = false;
      }
      return;
    }

    if (!this.noiseGateEnabled) {
      if (!this.gateCurrentlyOpen) {
        this.localGateGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.015);
        this.gateCurrentlyOpen = true;
      }
      return;
    }

    // Hysteresis + 280ms Hold Time: opens cleanly at threshold, holds tail of words smoothly
    const openThreshold = this.noiseGateThreshold;
    const holdThreshold = this.noiseGateThreshold * 0.65;
    if (rms >= openThreshold || (this.gateCurrentlyOpen && rms >= holdThreshold)) {
      this.gateOpenUntil = nowMs + 280;
    }

    const shouldBeOpen = nowMs <= this.gateOpenUntil;
    if (shouldBeOpen !== this.gateCurrentlyOpen) {
      // Fast 12ms attack so consonants are never clipped; smooth 110ms release so background fades naturally
      const tau = shouldBeOpen ? 0.012 : 0.11;
      this.localGateGain.gain.setTargetAtTime(shouldBeOpen ? 1 : 0, this.ctx.currentTime, tau);
      this.gateCurrentlyOpen = shouldBeOpen;
    }
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const tick = () => {
      if (this.localAnalyser && this.localUserId) {
        const rms = this.computeRms(this.localAnalyser);
        this.updateSmoothGate(rms);
        if (this.localUserId === '__mic_test__') {
          this.micTestLevelCallback?.(rms);
        } else {
          const allowed = !this.userMuted && (!this.pttEnabled || this.pttActive);
          const effective = allowed && (this.gateCurrentlyOpen || !this.noiseGateEnabled) ? rms : 0;
          this.levelCallback?.(this.localUserId, effective);
        }
      }

      for (const [userId, pipe] of this.remotePipelines.entries()) {
        const rms = this.computeRms(pipe.analyser);
        this.levelCallback?.(userId, rms > 0.025 ? rms : 0);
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

export const audioEngine = new UrChatAudioEngine();
