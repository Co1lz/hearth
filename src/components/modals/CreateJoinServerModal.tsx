import React, { useState } from 'react';
import { Link2, MessageCircle, Plus, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';

interface CreateJoinServerModalProps {
  onServerEntered: (serverId: string) => void;
}

const BANNER_PRESETS = [
  'linear-gradient(125deg, #f97316, #ec4899, #6366f1)',
  'linear-gradient(125deg, #0ea5e9, #10b981, #14b8a6)',
  'linear-gradient(125deg, #8b5cf6, #ec4899, #f43f5e)',
  'linear-gradient(125deg, #1e293b, #475569, #0f172a)',
];

const ICON_PRESETS = ['🔥', '⚡', '🛡️', '🚀', '🎮', '🎨', '🎧', '🌌'];

export const CreateJoinServerModal: React.FC<CreateJoinServerModalProps> = ({
  onServerEntered,
}) => {
  const createServer = useAppStore((s) => s.createServer);
  const joinServerByInvite = useAppStore((s) => s.joinServerByInvite);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [iconUrl, setIconUrl] = useState('🔥');
  const [bannerStyle, setBannerStyle] = useState(BANNER_PRESETS[0]);
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleIconUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setIconUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Community name is required.');
      return;
    }
    const srv = await createServer({ name, description, iconUrl, bannerStyle });
    if (srv) {
      showToast(`Created "${srv.name}" — every feature unlocked free!`, 'success');
      closeModal();
      onServerEntered(srv.id);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!inviteCode.trim()) {
      setError('Paste an invite code from a friend\'s community.');
      return;
    }
    const res = await joinServerByInvite(inviteCode);
    if (!res.ok || !res.serverId) {
      setError(res.error || 'Could not join community.');
      return;
    }
    showToast('Joined community!', 'success');
    closeModal();
    onServerEntered(res.serverId);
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
          <div className="flex items-center gap-2 font-bold">
            <MessageCircle className="w-5 h-5 text-hearth-accent" />
            UrChat Communities
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close Communities dialog"
            className="p-1.5 rounded-full text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-hearth-border px-5 pt-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError(null);
            }}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
              tab === 'create'
                ? 'border-hearth-accent text-hearth-text'
                : 'border-transparent text-hearth-muted hover:text-hearth-text'
            }`}
          >
            <Plus className="w-3.5 h-3.5 inline mr-1" />
            New Community
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('join');
              setError(null);
            }}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
              tab === 'join'
                ? 'border-hearth-accent text-hearth-text'
                : 'border-transparent text-hearth-muted hover:text-hearth-text'
            }`}
          >
            <Link2 className="w-3.5 h-3.5 inline mr-1" />
            Join via Invite
          </button>
        </div>

        {tab === 'create' ? (
          <form onSubmit={handleCreate} className="p-5 space-y-4">
            <div
              className="h-20 rounded-xl p-3 flex items-end gap-3 relative overflow-hidden"
              style={{ background: bannerStyle }}
            >
              <div className="w-12 h-12 rounded-xl bg-black/50 backdrop-blur border border-white/25 flex items-center justify-center text-2xl overflow-hidden shrink-0">
                {iconUrl.startsWith('data:') || iconUrl.startsWith('http') ? (
                  <img src={iconUrl} alt="Server icon" className="w-full h-full object-cover" />
                ) : (
                  iconUrl
                )}
              </div>
              <div className="text-white drop-shadow">
                <div className="font-bold text-sm">{name || 'Your New Community'}</div>
                <div className="text-[11px] opacity-85">All features free • 1080p60 Live Rooms</div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-hearth-muted">Community Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Indie Devs Hangout"
                className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-hearth-muted">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this community about?"
                className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-hearth-muted">Icon</label>
                <label className="text-[11px] text-hearth-accent cursor-pointer hover:underline">
                  Upload custom image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleIconUpload(e.target.files[0])}
                  />
                </label>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {ICON_PRESETS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIconUrl(ic)}
                    className={`w-9 h-9 rounded-xl border text-lg flex items-center justify-center ${
                      iconUrl === ic
                        ? 'border-hearth-accent bg-hearth-accentSoft'
                        : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-hearth-muted">Banner Style</label>
              <div className="grid grid-cols-4 gap-2">
                {BANNER_PRESETS.map((b, idx) => (
                  <button
                    key={b}
                    type="button"
                    aria-label={`Select banner style ${idx + 1}`}
                    onClick={() => setBannerStyle(b)}
                    style={{ background: b }}
                    className={`h-8 rounded-lg border-2 ${
                      bannerStyle === b ? 'border-white' : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-sm font-semibold apple-press shadow-glow"
            >
              Create Community
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="p-5 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-hearth-muted">
                Invite Code or Link
              </label>
              <input
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Paste invite code or link"
                className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm font-mono focus:outline-none focus:border-hearth-accent"
              />
              <p className="text-[11px] text-hearth-muted">
                Communities are invite-only — ask a friend for their community invite code, or
                create your own community in the first tab.
              </p>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-sm font-semibold transition"
            >
              Join Community
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
