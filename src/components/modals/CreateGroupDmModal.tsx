import React, { useState } from 'react';
import { Users, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';

interface CreateGroupDmModalProps {
  onCreated: (threadId: string) => void;
}

export const CreateGroupDmModal: React.FC<CreateGroupDmModalProps> = ({ onCreated }) => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const blockedUserIds = useAppStore((s) => s.blockedUserIds);
  const createGroupDm = useAppStore((s) => s.createGroupDm);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);

  const candidates = Object.values(users).filter(
    (u) => u.id !== currentUserId && !u.isBot && !blockedUserIds.includes(u.id)
  );

  const toggleUser = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selected.length < 2) return;
    const thread = await createGroupDm(name || 'Group Chat', selected);
    if (thread) {
      showToast(`Created Group DM "${thread.name}"!`, 'success');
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
          <div className="font-bold text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-hearth-accent" />
            Create Group DM
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-1 rounded-lg text-hearth-muted hover:text-hearth-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group name (e.g. Weekend Squad)"
            required
            className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
          />

          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
              Select at least 2 people ({selected.length} selected)
            </div>
            {candidates.map((u) => {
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
                    <span className="text-xs font-medium">{u.displayName}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleUser(u.id)}
                    className="accent-indigo-500"
                  />
                </label>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={selected.length < 2}
            className="w-full py-2.5 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-40 text-white text-xs font-semibold"
          >
            Create Group DM
          </button>
        </form>
      </div>
    </div>
  );
};
