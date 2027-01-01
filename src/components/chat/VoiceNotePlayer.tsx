import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { VoiceNoteData } from '../../types';

interface VoiceNotePlayerProps {
  voiceNote: VoiceNoteData;
  isMineBubble?: boolean;
}

const SPEEDS = [1, 1.5, 2] as const;

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  voiceNote,
  isMineBubble = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);

  const speed = SPEEDS[speedIdx];

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play().catch(() => {});
      setPlaying(true);
    }
  };

  const formatSecs = (s: number) => {
    const total = Math.max(0, Math.round(s));
    const m = Math.floor(total / 60);
    const rem = total % 60;
    return `${m}:${rem < 10 ? '0' : ''}${rem}`;
  };

  const bars = voiceNote.waveform?.length ? voiceNote.waveform : [30, 55, 42, 75, 60, 88, 50, 68, 40, 72, 52, 35, 64, 48, 30];

  return (
    <div
      className={`flex items-center gap-2.5 min-w-[210px] max-w-[280px] py-1 ${
        isMineBubble ? 'text-white' : 'text-hearth-text'
      }`}
    >
      <audio
        ref={audioRef}
        src={voiceNote.audioUrl}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration && Number.isFinite(el.duration)) {
            setProgress(el.currentTime / el.duration);
          }
        }}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 apple-press ${
          isMineBubble
            ? 'bg-white/20 hover:bg-white/30 text-white'
            : 'bg-hearth-accent text-white hover:bg-hearth-accentHover'
        }`}
      >
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>

      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-[2.5px] h-6">
          {bars.map((h, i) => {
            const filled = i / bars.length <= progress;
            return (
              <span
                key={i}
                className={`flex-1 rounded-full transition-colors ${
                  isMineBubble
                    ? filled
                      ? 'bg-white'
                      : 'bg-white/40'
                    : filled
                    ? 'bg-hearth-accent'
                    : 'bg-hearth-muted/35'
                }`}
                style={{ height: `${Math.max(20, Math.min(100, h))}%` }}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[10px] opacity-80 font-mono">
          <span>{formatSecs(voiceNote.durationSeconds)}</span>
          <span>Voice Note</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
        title="Playback speed"
        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono shrink-0 apple-press ${
          isMineBubble
            ? 'bg-white/20 hover:bg-white/30 text-white'
            : 'bg-hearth-input border border-hearth-border text-hearth-muted hover:text-hearth-text'
        }`}
      >
        {speed}x
      </button>
    </div>
  );
};
