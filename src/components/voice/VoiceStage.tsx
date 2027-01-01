import React, { useEffect, useRef, useState } from 'react';
import {
  AudioWaveform,
  HardDriveUpload,
  Headphones,
  Maximize2,
  Mic,
  MicOff,
  MonitorUp,
  Music,
  PhoneOff,
  Sliders,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Channel, Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useVoiceStore } from '../../store/useVoiceStore';
import { useUIStore } from '../../store/useUIStore';
import { webrtcManager } from '../../services/webrtcManager';
import { Avatar } from '../common/Avatar';
import { ParticipantVolumePopover } from './ParticipantVolumePopover';
import { P2PTransferPanel } from './P2PTransferPanel';
import { SoundboardPanel } from './SoundboardPanel';

interface VoiceStageProps {
  server: Server;
  channel: Channel;
}

const StreamVideo: React.FC<{ stream: MediaStream; muted?: boolean; className?: string }> = ({
  stream,
  muted = false,
  className = '',
}) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={`w-full h-full object-contain bg-black ${className}`}
    />
  );
};

export const VoiceStage: React.FC<VoiceStageProps> = ({ server, channel }) => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);

  const activeVoiceChannelId = useVoiceStore((s) => s.activeVoiceChannelId);
  const participants = useVoiceStore((s) => s.participants);
  const localStream = useVoiceStore((s) => s.localStream);
  const screenStream = useVoiceStore((s) => s.screenStream);
  const remoteStreams = useVoiceStore((s) => s.remoteStreams);
  const remoteScreenStreams = useVoiceStore((s) => s.remoteScreenStreams);
  const speakingMap = useVoiceStore((s) => s.speakingMap);
  const muted = useVoiceStore((s) => s.muted);
  const deafened = useVoiceStore((s) => s.deafened);
  const cameraOn = useVoiceStore((s) => s.cameraOn);
  const screenSharing = useVoiceStore((s) => s.screenSharing);
  const screenSystemAudio = useVoiceStore((s) => s.screenSystemAudio);
  const noiseGateEnabled = useVoiceStore((s) => s.noiseGateEnabled);
  const pinnedScreenUserId = useVoiceStore((s) => s.pinnedScreenUserId);
  const pingMs = useVoiceStore((s) => s.pingMs);
  const audioSettings = useVoiceStore((s) => s.audioSettings);
  const audioBitrateKbps = useVoiceStore((s) => s.audioBitrateKbps);
  const applyAudioProfile = useVoiceStore((s) => s.applyAudioProfile);

  const setMuted = useVoiceStore((s) => s.setMuted);
  const setDeafened = useVoiceStore((s) => s.setDeafened);
  const setNoiseGate = useVoiceStore((s) => s.setNoiseGate);
  const setScreenSystemAudio = useVoiceStore((s) => s.setScreenSystemAudio);
  const setPinnedScreenUserId = useVoiceStore((s) => s.setPinnedScreenUserId);
  const showToast = useUIStore((s) => s.showToast);

  const [volumePopoverFor, setVolumePopoverFor] = useState<string | null>(null);
  const [rightPanel, setRightPanel] = useState<'none' | 'p2p' | 'soundboard'>('none');

  const isJoinedHere = activeVoiceChannelId === channel.id;
  const roomParticipants = Object.values(participants).filter((p) => p.channelId === channel.id);

  const activePinnedStream =
    pinnedScreenUserId === currentUserId
      ? screenStream
      : pinnedScreenUserId
      ? remoteScreenStreams[pinnedScreenUserId]
      : null;

  const cycleAudioProfile = async () => {
    const order = ['studio', 'music', 'low-bandwidth'] as const;
    const next = order[(order.indexOf(audioSettings.profile) + 1) % order.length];
    applyAudioProfile(next);
    await webrtcManager.applyAudioSettingsLive();
    showToast(
      next === 'music'
        ? 'Hi-Fi Stereo Audio (256 kbps Opus, raw studio sound)'
        : next === 'low-bandwidth'
        ? 'Eco Voice Mode (48 kbps Opus, low data)'
        : 'Voice Studio Mode (128 kbps Opus + Vocal Clarity DSP)',
      'success'
    );
  };

  const audioProfileBadge =
    audioSettings.profile === 'music'
      ? `Hi-Fi ${audioBitrateKbps}k`
      : audioSettings.profile === 'low-bandwidth'
      ? `Eco ${audioBitrateKbps}k`
      : `Studio ${audioBitrateKbps}k`;

  return (
    <div className="flex-1 flex min-w-0 h-full bg-hearth-stage relative">
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Clean Apple Voice Header */}
        <header className="h-14 px-3 sm:px-5 border-b border-hearth-border apple-header flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Volume2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold text-sm truncate flex items-center gap-2">
                <span className="truncate">{channel.name}</span>
                <span className="hidden sm:inline-flex text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold shrink-0">
                  1080p60 Free
                </span>
              </div>
              <div className="text-[11px] text-hearth-muted truncate">
                {isJoinedHere
                  ? `Connected • ${roomParticipants.length} in call • ${pingMs}ms • Opus ${audioBitrateKbps}kbps`
                  : channel.topic || 'Studio voice, HD video, 1080p/60fps screen share & P2P files'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cycleAudioProfile}
              title="Switch Audio Quality Profile (Voice Studio 128k / Hi-Fi Stereo 256k / Eco 48k)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-hearth-accentSoft text-hearth-accent hover:opacity-90 text-[11px] font-semibold apple-press"
            >
              <AudioWaveform className="w-3.5 h-3.5" />
              <span>{audioProfileBadge}</span>
            </button>

            <label className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-hearth-muted px-2.5 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border cursor-pointer">
              <input
                type="checkbox"
                checked={screenSystemAudio}
                onChange={(e) => setScreenSystemAudio(e.target.checked)}
                className="accent-indigo-500"
              />
              System Audio
            </label>

            <button
              type="button"
              onClick={() => setRightPanel((p) => (p === 'soundboard' ? 'none' : 'soundboard'))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
                rightPanel === 'soundboard'
                  ? 'bg-hearth-accent text-white'
                  : 'bg-hearth-elevated border border-hearth-border text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Audio FX</span>
            </button>

            <button
              type="button"
              onClick={() => setRightPanel((p) => (p === 'p2p' ? 'none' : 'p2p'))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
                rightPanel === 'p2p'
                  ? 'bg-hearth-accent text-white'
                  : 'bg-hearth-elevated border border-hearth-border text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              <HardDriveUpload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">P2P Files</span>
            </button>
          </div>
        </header>

        {!isJoinedHere ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Volume2 className="w-8 h-8" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-lg font-bold">{channel.name}</h2>
              <p className="text-xs text-hearth-muted">
                Jump in for crisp voice, HD camera, free 1080p/60fps screen share, and direct P2P file sharing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => webrtcManager.joinVoice(server.id, channel.id)}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold shadow-lg transition"
            >
              Join Voice
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-4">
            {activePinnedStream && pinnedScreenUserId && (
              <div className="rounded-2xl overflow-hidden border border-hearth-accent/60 bg-black relative shadow-2xl">
                <div className="aspect-video max-h-[54vh] w-full">
                  <StreamVideo stream={activePinnedStream} muted={pinnedScreenUserId === currentUserId} />
                </div>
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs font-semibold flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  {users[pinnedScreenUserId]?.displayName || 'Peer'}&apos;s Screen — 1080p60
                </div>
                <button
                  type="button"
                  onClick={() => setPinnedScreenUserId(null)}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/70 text-white/90 hover:text-white text-xs"
                >
                  Unpin
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4 max-w-7xl mx-auto">
              {roomParticipants.map((p) => {
                const user = users[p.userId];
                const isMe = p.userId === currentUserId;
                const speaking = (speakingMap[p.userId] ?? 0) > 0.04;
                const videoStream = isMe ? localStream : remoteStreams[p.userId];
                const hasVideo = Boolean(
                  videoStream && videoStream.getVideoTracks().some((t) => t.readyState === 'live')
                );
                const peerScreen = isMe ? screenStream : remoteScreenStreams[p.userId];

                return (
                  <div
                    key={p.userId}
                    onContextMenu={(e) => {
                      if (!isMe) {
                        e.preventDefault();
                        setVolumePopoverFor(p.userId);
                      }
                    }}
                    className={`relative rounded-2xl border bg-hearth-elevated aspect-video flex flex-col items-center justify-center overflow-hidden transition-all ${
                      speaking ? 'border-emerald-400 shadow-speaking' : 'border-hearth-border'
                    }`}
                  >
                    {hasVideo && videoStream ? (
                      <StreamVideo stream={videoStream} muted={isMe} className="object-cover" />
                    ) : (
                      <div className="flex flex-col items-center gap-3 p-4">
                        <Avatar user={user} size="xl" speaking={speaking} />
                        <div className="text-center">
                          <div className="font-semibold text-sm">
                            {user?.displayName || p.userId} {isMe ? '(You)' : ''}
                          </div>
                          <div className="text-[11px] text-hearth-muted">
                            {speaking ? 'Speaking...' : p.muted ? 'Muted' : 'Connected'}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-black/65 text-white text-xs font-medium flex items-center gap-1.5">
                        {p.muted && <MicOff className="w-3.5 h-3.5 text-red-400" />}
                        {p.deafened && <VolumeX className="w-3.5 h-3.5 text-red-400" />}
                        <span>{user?.displayName || p.userId}</span>
                      </span>

                      <div className="flex items-center gap-1">
                        {peerScreen && (
                          <button
                            type="button"
                            onClick={() => setPinnedScreenUserId(p.userId)}
                            className="p-1.5 rounded-lg bg-red-500/80 text-white hover:bg-red-500 text-xs inline-flex items-center gap-1"
                          >
                            <Maximize2 className="w-3 h-3" />
                            LIVE
                          </button>
                        )}
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => setVolumePopoverFor((cur) => (cur === p.userId ? null : p.userId))}
                            title="Volume (0–200%)"
                            className="p-1.5 rounded-lg bg-black/65 text-white/90 hover:text-white"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {volumePopoverFor === p.userId && (
                      <ParticipantVolumePopover
                        userId={p.userId}
                        displayName={user?.displayName || p.userId}
                        onClose={() => setVolumePopoverFor(null)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {isJoinedHere && (
          <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-20 px-2 sm:px-3 py-1.5 sm:py-2 rounded-full apple-glass border border-hearth-border shadow-apple flex items-center gap-1 sm:gap-2 max-w-[95vw]">
            <button
              type="button"
              onClick={() => {
                setMuted(!muted);
                webrtcManager.broadcastMyState();
              }}
              title={muted ? 'Unmute' : 'Mute'}
              aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              className={`p-2.5 sm:p-3 rounded-full apple-press ${
                muted ? 'bg-red-500 text-white' : 'bg-hearth-input text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              {muted ? <MicOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Mic className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setDeafened(!deafened);
                webrtcManager.broadcastMyState();
              }}
              title={deafened ? 'Undeafen' : 'Deafen'}
              aria-label={deafened ? 'Undeafen audio' : 'Deafen audio'}
              className={`p-2.5 sm:p-3 rounded-full apple-press ${
                deafened ? 'bg-red-500 text-white' : 'bg-hearth-input text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              {deafened ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Headphones className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>

            <button
              type="button"
              onClick={async () => {
                const ok = await webrtcManager.toggleCamera();
                if (!ok && !cameraOn) showToast('Could not access camera.', 'danger');
              }}
              title="Camera"
              aria-label="Toggle camera"
              className={`p-2.5 sm:p-3 rounded-full apple-press ${
                cameraOn ? 'bg-hearth-accent text-white' : 'bg-hearth-input text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              {cameraOn ? <Video className="w-4 h-4 sm:w-5 sm:h-5" /> : <VideoOff className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>

            <button
              type="button"
              onClick={async () => {
                const ok = await webrtcManager.toggleScreenShare1080p60();
                if (ok) showToast('Sharing screen at 1080p / 60fps!', 'success');
              }}
              title="Share Screen (1080p60 Free)"
              aria-label="Share screen"
              className={`px-3 sm:px-3.5 py-2.5 sm:py-3 rounded-full apple-press inline-flex items-center gap-1.5 text-xs font-semibold ${
                screenSharing ? 'bg-emerald-500 text-white' : 'bg-hearth-input text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              <MonitorUp className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Screen</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNoiseGate(!noiseGateEnabled);
                webrtcManager.broadcastMyState();
              }}
              title={noiseGateEnabled ? 'Smooth Noise Gate ON' : 'Smooth Noise Gate OFF'}
              aria-label="Toggle noise gate"
              className={`p-2.5 sm:p-3 rounded-full apple-press ${
                noiseGateEnabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-hearth-input text-hearth-muted'
              }`}
            >
              <AudioWaveform className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              onClick={() => webrtcManager.leaveVoice()}
              title="Leave Call"
              aria-label="Leave call"
              className="p-2.5 sm:p-3 rounded-full bg-red-600 hover:bg-red-500 text-white apple-press"
            >
              <PhoneOff className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        )}
      </div>

      {rightPanel !== 'none' && (
        <div className="fixed inset-y-0 right-0 z-30 flex max-w-[90vw] md:static md:max-w-none shadow-2xl md:shadow-none">
          {rightPanel === 'p2p' && <P2PTransferPanel onClose={() => setRightPanel('none')} />}
          {rightPanel === 'soundboard' && (
            <SoundboardPanel server={server} channelId={channel.id} onClose={() => setRightPanel('none')} />
          )}
        </div>
      )}
    </div>
  );
};
