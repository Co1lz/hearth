import { create } from 'zustand';
import type { AudioProfileId, AudioSettings, P2PTransfer, TurnConfig, VoiceParticipant } from '../types';

const TURN_STORAGE_KEY = 'hearth_turn_config_v1';
const PTT_STORAGE_KEY = 'hearth_ptt_config_v1';
const AUDIO_STORAGE_KEY = 'urchat_audio_settings_v1';

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  profile: 'studio',
  inputDeviceId: 'default',
  outputDeviceId: 'default',
  inputGain: 100,
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  voiceClarityEq: true,
};

function loadTurnConfig(): TurnConfig {
  try {
    const raw = localStorage.getItem(TURN_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as TurnConfig;
  } catch {
    // ignore
  }
  return { enabled: false, urls: '', username: '', credential: '' };
}

function loadPttConfig(): { enabled: boolean; key: string } {
  try {
    const raw = localStorage.getItem(PTT_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as { enabled: boolean; key: string };
  } catch {
    // ignore
  }
  return { enabled: false, key: 'KeyV' };
}

function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
    if (raw) return { ...DEFAULT_AUDIO_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { ...DEFAULT_AUDIO_SETTINGS };
}

export interface MediaDeviceOption {
  deviceId: string;
  label: string;
}

interface VoiceState {
  activeVoiceChannelId: string | null;
  activeServerId: string | null;
  participants: Record<string, VoiceParticipant>;
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  remoteScreenStreams: Record<string, MediaStream>;
  speakingMap: Record<string, number>; // userId -> normalized audio level 0..1
  muted: boolean;
  deafened: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  screenSystemAudio: boolean;
  noiseGateEnabled: boolean;
  noiseGateThreshold: number; // 0.01..0.3
  pttEnabled: boolean;
  pttKey: string;
  pttActive: boolean;
  pingMs: number;
  audioBitrateKbps: number;
  audioSettings: AudioSettings;
  micTestActive: boolean;
  micTestLevel: number;
  availableInputs: MediaDeviceOption[];
  availableOutputs: MediaDeviceOption[];
  pinnedScreenUserId: string | null;
  userVolumes: Record<string, number>; // 0..200
  localMutedUsers: Record<string, boolean>;
  turnConfig: TurnConfig;
  p2pTransfers: P2PTransfer[];
  connectedPeers: string[];

  setVoiceRoom: (channelId: string | null, serverId: string | null) => void;
  upsertParticipant: (p: VoiceParticipant) => void;
  removeParticipant: (userId: string) => void;
  clearParticipants: () => void;
  setLocalStream: (stream: MediaStream | null) => void;
  setScreenStream: (stream: MediaStream | null) => void;
  setRemoteStream: (userId: string, stream: MediaStream | null) => void;
  setRemoteScreenStream: (userId: string, stream: MediaStream | null) => void;
  setSpeakingLevel: (userId: string, level: number) => void;
  setMuted: (muted: boolean) => void;
  setDeafened: (deafened: boolean) => void;
  setCameraOn: (on: boolean) => void;
  setScreenSharing: (on: boolean) => void;
  setScreenSystemAudio: (on: boolean) => void;
  setNoiseGate: (enabled: boolean, threshold?: number) => void;
  setPttConfig: (enabled: boolean, key?: string) => void;
  setPttActive: (active: boolean) => void;
  setPingMs: (ms: number) => void;
  setAudioBitrateKbps: (kbps: number) => void;
  updateAudioSettings: (patch: Partial<AudioSettings>) => void;
  applyAudioProfile: (profile: AudioProfileId) => void;
  setMicTestActive: (active: boolean) => void;
  setMicTestLevel: (level: number) => void;
  setAvailableDevices: (inputs: MediaDeviceOption[], outputs: MediaDeviceOption[]) => void;
  setPinnedScreenUserId: (userId: string | null) => void;
  setUserVolume: (userId: string, volume: number) => void;
  toggleLocalMuteUser: (userId: string) => void;
  setTurnConfig: (config: TurnConfig) => void;
  upsertP2PTransfer: (transfer: P2PTransfer) => void;
  setConnectedPeers: (peers: string[]) => void;
}

const initialPtt = loadPttConfig();
const initialAudio = loadAudioSettings();

export const useVoiceStore = create<VoiceState>((set, get) => ({
  activeVoiceChannelId: null,
  activeServerId: null,
  participants: {},
  localStream: null,
  screenStream: null,
  remoteStreams: {},
  remoteScreenStreams: {},
  speakingMap: {},
  muted: false,
  deafened: false,
  cameraOn: false,
  screenSharing: false,
  screenSystemAudio: true,
  noiseGateEnabled: true,
  noiseGateThreshold: 0.035,
  pttEnabled: initialPtt.enabled,
  pttKey: initialPtt.key,
  pttActive: false,
  pingMs: 14,
  audioBitrateKbps: initialAudio.profile === 'music' ? 256 : initialAudio.profile === 'low-bandwidth' ? 48 : 128,
  audioSettings: initialAudio,
  micTestActive: false,
  micTestLevel: 0,
  availableInputs: [],
  availableOutputs: [],
  pinnedScreenUserId: null,
  userVolumes: {},
  localMutedUsers: {},
  turnConfig: loadTurnConfig(),
  p2pTransfers: [],
  connectedPeers: [],

  setVoiceRoom: (activeVoiceChannelId, activeServerId) =>
    set({ activeVoiceChannelId, activeServerId }),

  upsertParticipant: (p) =>
    set((s) => ({
      participants: { ...s.participants, [p.userId]: p },
    })),

  removeParticipant: (userId) =>
    set((s) => {
      const next = { ...s.participants };
      delete next[userId];
      const nextStreams = { ...s.remoteStreams };
      delete nextStreams[userId];
      const nextScreens = { ...s.remoteScreenStreams };
      delete nextScreens[userId];
      return {
        participants: next,
        remoteStreams: nextStreams,
        remoteScreenStreams: nextScreens,
        pinnedScreenUserId: s.pinnedScreenUserId === userId ? null : s.pinnedScreenUserId,
      };
    }),

  clearParticipants: () =>
    set({
      participants: {},
      remoteStreams: {},
      remoteScreenStreams: {},
      speakingMap: {},
      pinnedScreenUserId: null,
      connectedPeers: [],
    }),

  setLocalStream: (localStream) => set({ localStream }),
  setScreenStream: (screenStream) => set({ screenStream }),

  setRemoteStream: (userId, stream) =>
    set((s) => {
      const next = { ...s.remoteStreams };
      if (stream) next[userId] = stream;
      else delete next[userId];
      return { remoteStreams: next };
    }),

  setRemoteScreenStream: (userId, stream) =>
    set((s) => {
      const next = { ...s.remoteScreenStreams };
      if (stream) next[userId] = stream;
      else delete next[userId];
      return {
        remoteScreenStreams: next,
        pinnedScreenUserId: stream ? userId : s.pinnedScreenUserId === userId ? null : s.pinnedScreenUserId,
      };
    }),

  setSpeakingLevel: (userId, level) =>
    set((s) => {
      const prev = s.speakingMap[userId] ?? 0;
      if (Math.abs(prev - level) < 0.02 && (prev === 0) === (level === 0)) return s;
      return { speakingMap: { ...s.speakingMap, [userId]: level } };
    }),

  setMuted: (muted) => set({ muted }),
  setDeafened: (deafened) => set({ deafened, muted: deafened ? true : get().muted }),
  setCameraOn: (cameraOn) => set({ cameraOn }),
  setScreenSharing: (screenSharing) => set({ screenSharing }),
  setScreenSystemAudio: (screenSystemAudio) => set({ screenSystemAudio }),

  setNoiseGate: (noiseGateEnabled, threshold) =>
    set((s) => ({
      noiseGateEnabled,
      noiseGateThreshold: threshold ?? s.noiseGateThreshold,
    })),

  setPttConfig: (enabled, key) => {
    const nextKey = key ?? get().pttKey;
    localStorage.setItem(PTT_STORAGE_KEY, JSON.stringify({ enabled, key: nextKey }));
    set({ pttEnabled: enabled, pttKey: nextKey });
  },

  setPttActive: (pttActive) => set({ pttActive }),
  setPingMs: (pingMs) => set({ pingMs }),
  setAudioBitrateKbps: (audioBitrateKbps) => set({ audioBitrateKbps }),

  updateAudioSettings: (patch) => {
    const next = { ...get().audioSettings, ...patch };
    localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(next));
    const targetBitrate =
      next.profile === 'music' ? 256 : next.profile === 'low-bandwidth' ? 48 : 128;
    set({ audioSettings: next, audioBitrateKbps: targetBitrate });
  },

  applyAudioProfile: (profile) => {
    const cur = get().audioSettings;
    const next: AudioSettings =
      profile === 'music'
        ? {
            ...cur,
            profile,
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            voiceClarityEq: false,
          }
        : profile === 'low-bandwidth'
        ? {
            ...cur,
            profile,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            voiceClarityEq: true,
          }
        : {
            ...cur,
            profile,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            voiceClarityEq: true,
          };
    localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(next));
    const targetBitrate = profile === 'music' ? 256 : profile === 'low-bandwidth' ? 48 : 128;
    set({ audioSettings: next, audioBitrateKbps: targetBitrate });
  },

  setMicTestActive: (micTestActive) => set({ micTestActive, micTestLevel: micTestActive ? get().micTestLevel : 0 }),
  setMicTestLevel: (micTestLevel) => set({ micTestLevel }),
  setAvailableDevices: (availableInputs, availableOutputs) => set({ availableInputs, availableOutputs }),

  setPinnedScreenUserId: (pinnedScreenUserId) => set({ pinnedScreenUserId }),

  setUserVolume: (userId, volume) =>
    set((s) => ({
      userVolumes: { ...s.userVolumes, [userId]: Math.max(0, Math.min(200, volume)) },
    })),

  toggleLocalMuteUser: (userId) =>
    set((s) => ({
      localMutedUsers: { ...s.localMutedUsers, [userId]: !s.localMutedUsers[userId] },
    })),

  setTurnConfig: (turnConfig) => {
    localStorage.setItem(TURN_STORAGE_KEY, JSON.stringify(turnConfig));
    set({ turnConfig });
  },

  upsertP2PTransfer: (transfer) =>
    set((s) => {
      const idx = s.p2pTransfers.findIndex((t) => t.id === transfer.id);
      if (idx === -1) return { p2pTransfers: [transfer, ...s.p2pTransfers] };
      const copy = [...s.p2pTransfers];
      copy[idx] = transfer;
      return { p2pTransfers: copy };
    }),

  setConnectedPeers: (connectedPeers) => set({ connectedPeers }),
}));
