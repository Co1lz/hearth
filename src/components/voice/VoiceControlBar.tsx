import React from 'react';
import {
  AudioWaveform,
  Headphones,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Signal,
  Video,
  VideoOff,
  VolumeX,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useVoiceStore } from '../../store/useVoiceStore';
import { webrtcManager } from '../../services/webrtcManager';
import { useUIStore } from '../../store/useUIStore';

interface VoiceControlBarProps {
  onFocusVoiceStage: (serverId: string, channelId: string) => void;
}

export const VoiceControlBar: React.FC<VoiceControlBarProps> = ({ onFocusVoiceStage }) => {
  const channels = useAppStore((s) => s.channels);
  const activeVoiceChannelId = useVoiceStore((s) => s.activeVoiceChannelId);
  const activeServerId = useVoiceStore((s) => s.activeServerId);
  const muted = useVoiceStore((s) => s.muted);
  const deafened = useVoiceStore((s) => s.deafened);
  const cameraOn = useVoiceStore((s) => s.cameraOn);
  const screenSharing = useVoiceStore((s) => s.screenSharing);
  const noiseGateEnabled = useVoiceStore((s) => s.noiseGateEnabled);
  const pttEnabled = useVoiceStore((s) => s.pttEnabled);
  const pttKey = useVoiceStore((s) => s.pttKey);
  const pttActive = useVoiceStore((s) => s.pttActive);
  const pingMs = useVoiceStore((s) => s.pingMs);

  const setMuted = useVoiceStore((s) => s.setMuted);
  const setDeafened = useVoiceStore((s) => s.setDeafened);
  const setNoiseGate = useVoiceStore((s) => s.setNoiseGate);
  const showToast = useUIStore((s) => s.showToast);

  if (!activeVoiceChannelId || !activeServerId) return null;
  const ch = channels.find((c) => c.id === activeVoiceChannelId);

  return (
    <div className="p-2.5 border-t border-hearth-border bg-emerald-950/25 space-y-2 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onFocusVoiceStage(activeServerId, activeVoiceChannelId)}
          className="text-left min-w-0 flex-1 group"
        >
          <div className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
            <Signal className="w-3.5 h-3.5 shrink-0" />
            <span>Voice Connected</span>
            <span className="font-mono text-[10px] opacity-85">{pingMs}ms</span>
          </div>
          <div className="text-xs text-hearth-text truncate group-hover:underline">
            {ch?.name || 'Voice Channel'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => webrtcManager.leaveVoice()}
          title="Disconnect Voice"
          className="p-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>

      {pttEnabled && (
        <div
          className={`px-2 py-1 rounded-lg text-[10px] font-mono flex items-center justify-between ${
            pttActive
              ? 'bg-emerald-500/25 text-emerald-300'
              : 'bg-hearth-elevated text-hearth-muted'
          }`}
        >
          <span>Hold {pttKey} to Talk</span>
          <span>{pttActive ? 'LIVE' : 'IDLE'}</span>
        </div>
      )}

      <div className="grid grid-cols-5 gap-1">
        <button
          type="button"
          onClick={() => {
            setMuted(!muted);
            webrtcManager.broadcastMyState();
          }}
          title={muted ? 'Unmute' : 'Mute'}
          className={`p-1.5 rounded-lg flex items-center justify-center transition ${
            muted
              ? 'bg-red-500/20 text-red-400'
              : 'bg-hearth-elevated text-hearth-text hover:bg-hearth-hover'
          }`}
        >
          {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            setDeafened(!deafened);
            webrtcManager.broadcastMyState();
          }}
          title={deafened ? 'Undeafen' : 'Deafen'}
          className={`p-1.5 rounded-lg flex items-center justify-center transition ${
            deafened
              ? 'bg-red-500/20 text-red-400'
              : 'bg-hearth-elevated text-hearth-text hover:bg-hearth-hover'
          }`}
        >
          {deafened ? <VolumeX className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={async () => {
            const ok = await webrtcManager.toggleCamera();
            if (!ok && !cameraOn) {
              showToast('Camera unavailable or permission denied.', 'danger');
            }
          }}
          title="Toggle Camera"
          className={`p-1.5 rounded-lg flex items-center justify-center transition ${
            cameraOn
              ? 'bg-hearth-accent text-white'
              : 'bg-hearth-elevated text-hearth-text hover:bg-hearth-hover'
          }`}
        >
          {cameraOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={async () => {
            const ok = await webrtcManager.toggleScreenShare1080p60();
            if (ok) showToast('Sharing screen at 1080p / 60fps — 100% Free!', 'success');
          }}
          title="Share Screen (1080p / 60fps Free)"
          className={`p-1.5 rounded-lg flex items-center justify-center transition ${
            screenSharing
              ? 'bg-emerald-500 text-white'
              : 'bg-hearth-elevated text-hearth-text hover:bg-hearth-hover'
          }`}
        >
          <MonitorUp className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setNoiseGate(!noiseGateEnabled);
            webrtcManager.broadcastMyState();
          }}
          title={noiseGateEnabled ? 'Noise Gate ON' : 'Noise Gate OFF'}
          className={`p-1.5 rounded-lg flex items-center justify-center transition ${
            noiseGateEnabled
              ? 'bg-emerald-500/20 text-emerald-400'
              : 'bg-hearth-elevated text-hearth-muted hover:text-hearth-text'
          }`}
        >
          <AudioWaveform className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
