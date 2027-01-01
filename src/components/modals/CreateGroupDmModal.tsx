import React, { useState } from 'react';
import { Users, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';

interface CreateGroupDmModalProps {
  onCreated: (threadId: string) => void;
}

const GROUP_ICONS = ['💬', '✨', '🎮', '🚀', '🎧', '🔥', '🏀', '📚'];

export const CreateGroupDmModal: React.FC<CreateGroupDmModalProps> = ({ onCreated }) => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const friendsByUser = useAppStore((s) => s.friendsByUser);
  const blockedUserIds = useAppStore((s) => s.blockedUserIds);
  const createGroupDm = useAppStore((s) => s.createGroupDm);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const [name, setName] = useState('');
  const [iconEmoji, setIconEmoji] = useState('💬');
  const [selected, setSelected] = useState<string[]>([]);

  const myFriendIds = currentUserId ? friendsByUser[currentUserId] ?? [] : [];
  const candidates = myFriendIds
    .filter((id) => id !== currentUserId && !blockedUserIds.includes(id) && Boolean(users[id]))
    .map((id) => users[id]);

  const toggleUser = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selected.length < 1) return;
    const thread = await createGroupDm(name.trim() || 'Group Chat', selected, iconEmoji);
    if (thread) {
      showToast(`Created Group "${thread.name}"!`, 'success');
      closeModal();
      onCreated(thread.id);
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
          <div className="font-semibold text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-hearth-accent" />
            New Group Chat
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-1 rounded-full text-hearth-muted hover:text-hearth-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-hearth-accentSoft flex items-center justify-center text-xl shrink-0">
              {iconEmoji}
            </div>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Group name (e.g. Weekend Squad)"
              required
              autoFocus
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {GROUP_ICONS.map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => setIconEmoji(ic)}
                className={`w-8 h-8 rounded-xl border text-base flex items-center justify-center apple-press ${
                  iconEmoji === ic
                    ? 'border-hearth-accent bg-hearth-accentSoft'
                    : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                }`}
              >
                {ic}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
              Select Friends ({selected.length} selected)
            </div>
            {candidates.length === 0 ? (
              <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border text-xs text-hearth-muted text-center">
                Add at least 1 friend using their Friend Code first to create a Group Chat.
              </div>
            ) : (
              candidates.map((u) => {
                const checked = selected.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition ${
                      checked
                        ? 'border-hearth-accent bg-hearth-accentSoft'
                        : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar user={u} size="xs" showStatus />
                      <div>
                        <div className="text-xs font-medium">{u.displayName}</div>
                        <div className="text-[10px] text-hearth-muted">@{u.username}</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleUser(u.id)}
                      className="accent-[#0a84ff]"
                    />
                  </label>
                );
              })
            )}
          </div>

          <button
            type="submit"
            disabled={selected.length < 1}
            className="w-full py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-40 text-white text-xs font-semibold apple-press shadow-glow"
          >
            Create Group
          </button>
        </form>
      </div>
    </div>
  );
};
