import React, { useState } from 'react';
import { Music, Plus, Trash2, Volume2, X } from 'lucide-react';
import type { Server, SoundboardClip } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { playSoundboardClip } from '../../services/soundboardEngine';
import { DEFAULT_SOUNDBOARD } from '../../services/seedData';

interface SoundboardPanelProps {
  server: Server;
  channelId: string;
  onClose: () => void;
}

export const SoundboardPanel: React.FC<SoundboardPanelProps> = ({ server, channelId, onClose }) => {
  const currentUserId = useAppStore((s) => s.currentUserId);
  const sendSignal = useAppStore((s) => s.sendSignal);
  const addSoundboardClip = useAppStore((s) => s.addSoundboardClip);
  const deleteSoundboardClip = useAppStore((s) => s.deleteSoundboardClip);
  const showToast = useUIStore((s) => s.showToast);

  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🔊');
  const [audioDataUrl, setAudioDataUrl] = useState('');

  const clips = server.soundboard?.length ? server.soundboard : DEFAULT_SOUNDBOARD;

  const triggerClip = (clip: SoundboardClip) => {
    playSoundboardClip(clip);
    if (currentUserId) {
      sendSignal({
        type: 'soundboard:play',
        from: currentUserId,
        channelId,
        serverId: server.id,
        payload: clip,
      });
    }
    showToast(`Played Audio FX: ${clip.emoji} ${clip.name}`, 'info');
  };

  const handleUpload = (file: File) => {
    if (file.size > 1_500_000) {
      showToast('Keep custom sound clips under 1.5 MB for instant sync.', 'danger');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAudioDataUrl(reader.result);
        if (!name) setName(file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !audioDataUrl) return;
    await addSoundboardClip(server.id, { name: name.trim(), emoji: emoji || '🔊', audioDataUrl });
    setName('');
    setAudioDataUrl('');
    showToast('Added custom Audio FX clip (Free Forever)!', 'success');
  };

  return (
    <div className="w-80 border-l border-hearth-border bg-hearth-sidebar flex flex-col shrink-0 animate-fade-in">
      <div className="h-14 px-3.5 border-b border-hearth-border flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-hearth-muted flex items-center gap-1.5">
          <Music className="w-4 h-4 text-hearth-accent" />
          Audio FX (Free Forever)
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Audio FX"
          className="p-1 rounded-full text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {clips.map((clip) => (
            <div
              key={clip.id}
              className="group relative rounded-xl bg-hearth-elevated border border-hearth-border hover:border-hearth-accent transition overflow-hidden"
            >
              <button
                type="button"
                onClick={() => triggerClip(clip)}
                className="w-full p-3 flex flex-col items-center gap-1.5 text-center"
              >
                <span className="text-2xl">{clip.emoji}</span>
                <span className="text-xs font-semibold truncate max-w-full">{clip.name}</span>
                <span className="text-[10px] text-hearth-muted inline-flex items-center gap-0.5">
                  <Volume2 className="w-2.5 h-2.5" /> Play to Room
                </span>
              </button>
              {clip.audioDataUrl && (
                <button
                  type="button"
                  onClick={() => deleteSoundboardClip(server.id, clip.id)}
                  title="Remove custom sound"
                  className="opacity-0 group-hover:opacity-100 absolute top-1.5 right-1.5 p-1 rounded bg-black/50 text-red-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAdd} className="p-3 rounded-xl bg-hearth-input border border-hearth-border space-y-2.5">
          <div className="text-[11px] font-semibold text-hearth-muted">Upload Custom Sound (Free)</div>
          <div className="flex gap-1.5">
            <input
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              className="w-12 px-2 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-center text-sm"
            />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Clip name"
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
            />
          </div>
          <label className="block text-center py-1.5 rounded-lg border border-dashed border-hearth-border text-[11px] text-hearth-accent cursor-pointer hover:bg-hearth-hover">
            {audioDataUrl ? 'Audio Ready ✓' : 'Pick MP3 / WAV / OGG (< 1.5 MB)'}
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
            />
          </label>
          <button
            type="submit"
            disabled={!name.trim() || !audioDataUrl}
            className="w-full py-1.5 rounded-lg bg-hearth-accent disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add to Audio FX
          </button>
        </form>
      </div>
    </div>
  );
};
