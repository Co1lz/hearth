// WebAudio Synthesizer for Soundboard clips, custom audio playback, and notification chimes

import type { SoundboardClip } from '../types';

let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => undefined);
  }
  return sharedCtx;
}

export function playSoundboardClip(clip: Pick<SoundboardClip, 'synthPreset' | 'audioDataUrl'>): void {
  if (clip.audioDataUrl) {
    const audio = new Audio(clip.audioDataUrl);
    audio.volume = 0.75;
    audio.play().catch(() => undefined);
    return;
  }

  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.22,
    endFreq?: number
  ) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + duration);
    }
    g.gain.setValueAtTime(0.001, now + startOffset);
    g.gain.linearRampToValueAtTime(gainVal, now + startOffset + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  switch (clip.synthPreset) {
    case 'airhorn':
      tone(440, 0, 0.14, 'sawtooth', 0.22);
      tone(554, 0, 0.14, 'sawtooth', 0.18);
      tone(440, 0.17, 0.14, 'sawtooth', 0.22);
      tone(554, 0.17, 0.14, 'sawtooth', 0.18);
      tone(440, 0.34, 0.45, 'sawtooth', 0.24, 425);
      tone(554, 0.34, 0.45, 'sawtooth', 0.2, 535);
      break;
    case 'fanfare':
      tone(523.25, 0, 0.14, 'triangle', 0.24);
      tone(659.25, 0.14, 0.14, 'triangle', 0.24);
      tone(783.99, 0.28, 0.16, 'triangle', 0.24);
      tone(1046.5, 0.45, 0.45, 'triangle', 0.26);
      break;
    case 'rimshot':
      tone(180, 0, 0.12, 'triangle', 0.3, 95);
      tone(140, 0.16, 0.12, 'triangle', 0.3, 80);
      tone(900, 0.34, 0.25, 'sawtooth', 0.12, 300);
      break;
    case 'boop':
      tone(320, 0, 0.16, 'sine', 0.24, 680);
      break;
    case 'laser':
      tone(1200, 0, 0.28, 'sawtooth', 0.2, 160);
      break;
    case 'gong':
      tone(196, 0, 1.1, 'sine', 0.28, 192);
      tone(392, 0, 0.85, 'triangle', 0.14, 385);
      break;
    case 'chime':
    default:
      tone(660, 0, 0.18, 'sine', 0.18);
      tone(880, 0.12, 0.28, 'sine', 0.18);
      break;
  }
}

export function playNotificationChime(): void {
  playSoundboardClip({ synthPreset: 'chime' });
}
