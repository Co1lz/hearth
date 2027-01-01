import React, { useState } from 'react';
import { Hash, MessageSquare, Volume2, X } from 'lucide-react';
import type { ChannelType } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';

interface CreateChannelModalProps {
  serverId: string;
  onCreated: (channelId: string, type: ChannelType) => void;
}

const CHANNEL_TYPES: { id: ChannelType; label: string; desc: string; icon: React.ComponentType<{ className?: string }>; defaultCat: string }[] = [
  { id: 'text', label: 'Text', desc: 'Chat, polls & threads', icon: Hash, defaultCat: 'Text Channels' },
  { id: 'forum', label: 'Topics', desc: 'Threads & upvotes', icon: MessageSquare, defaultCat: 'Text Channels' },
  { id: 'voice', label: 'Live Room', desc: 'Voice, video & 1080p60', icon: Volume2, defaultCat: 'Voice Channels' },
];

export const CreateChannelModal: React.FC<CreateChannelModalProps> = ({ serverId, onCreated }) => {
  const createChannel = useAppStore((s) => s.createChannel);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const [type, setType] = useState<ChannelType>('text');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Text Channels');
  const [topic, setTopic] = useState('');
  const [slowmodeSeconds, setSlowmodeSeconds] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const ch = await createChannel({
      serverId,
      name,
      type,
      category,
      topic,
      slowmodeSeconds: type === 'text' ? slowmodeSeconds : 0,
    });
    if (ch) {
      showToast(`Created #${ch.name}`, 'success');
      closeModal();
      onCreated(ch.id, ch.type);
    }
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-modal overflow-hidden animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-hearth-border flex items-center justify-between">
          <h2 className="font-semibold text-sm">New Channel</h2>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close New Channel"
            className="p-1.5 rounded-full text-hearth-muted hover:text-hearth-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {CHANNEL_TYPES.map((ct) => {
              const Icon = ct.icon;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => {
                    setType(ct.id);
                    setCategory(ct.defaultCat);
                  }}
                  className={`p-3 rounded-xl border text-left transition ${
                    type === ct.id
                      ? 'border-hearth-accent bg-hearth-accentSoft'
                      : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-1 text-hearth-accent" />
                  <div className="text-xs font-semibold">{ct.label}</div>
                  <div className="text-[10px] text-hearth-muted">{ct.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-hearth-muted">Channel Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === 'voice' ? 'Game Night' : 'off-topic'}
              required
              className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-hearth-muted">Description (Optional)</label>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="What is this channel for?"
              className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent"
            />
          </div>

          {type === 'text' && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-hearth-muted">
                Cooldown ({slowmodeSeconds === 0 ? 'Off' : `${slowmodeSeconds}s`})
              </label>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={slowmodeSeconds}
                onChange={(e) => setSlowmodeSeconds(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-sm font-semibold transition"
          >
            Create Channel
          </button>
        </form>
      </div>
    </div>
  );
};
