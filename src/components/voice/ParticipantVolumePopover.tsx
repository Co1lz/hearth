import React from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { useVoiceStore } from '../../store/useVoiceStore';
import { audioEngine } from '../../services/audioEngine';

interface ParticipantVolumePopoverProps {
  userId: string;
  displayName: string;
  onClose: () => void;
}

export const ParticipantVolumePopover: React.FC<ParticipantVolumePopoverProps> = ({
  userId,
  displayName,
  onClose,
}) => {
  const userVolumes = useVoiceStore((s) => s.userVolumes);
  const localMutedUsers = useVoiceStore((s) => s.localMutedUsers);
  const setUserVolume = useVoiceStore((s) => s.setUserVolume);
  const toggleLocalMuteUser = useVoiceStore((s) => s.toggleLocalMuteUser);

  const volume = userVolumes[userId] ?? 100;
  const muted = Boolean(localMutedUsers[userId]);

  const handleVolumeChange = (next: number) => {
    setUserVolume(userId, next);
    audioEngine.updateRemoteVolume(userId, next, muted);
  };

  const handleMuteToggle = () => {
    toggleLocalMuteUser(userId);
    audioEngine.updateRemoteVolume(userId, volume, !muted);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute top-3 right-3 z-30 w-56 p-3 rounded-xl bg-hearth-elevated border border-hearth-border shadow-2xl space-y-2.5 animate-fade-in"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold truncate">{displayName}</span>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded text-hearth-muted hover:text-hearth-text"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-hearth-muted">
          <span>Local Volume</span>
          <span className="font-mono font-semibold text-hearth-text">{volume}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={200}
          step={5}
          value={volume}
          onChange={(e) => handleVolumeChange(Number(e.target.value))}
          className="w-full accent-indigo-500"
        />
        <div className="flex justify-between text-[10px] text-hearth-faint">
          <span>0%</span>
          <span>100%</span>
          <span>200% Boost</span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleMuteToggle}
        className={`w-full py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition ${
          muted
            ? 'bg-red-500/20 text-red-400'
            : 'bg-hearth-input border border-hearth-border text-hearth-text hover:bg-hearth-hover'
        }`}
      >
        {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        {muted ? 'Unmute Locally' : 'Mute Locally'}
      </button>
    </div>
  );
};
