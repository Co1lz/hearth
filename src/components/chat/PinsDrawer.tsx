import React from 'react';
import { Pin, X } from 'lucide-react';
import type { Message } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { formatTime } from '../../utils/format';

interface PinsDrawerProps {
  channelId: string;
  serverId?: string;
  isDm?: boolean;
  messages: Message[];
  onClose: () => void;
}

export const PinsDrawer: React.FC<PinsDrawerProps> = ({
  channelId,
  serverId,
  isDm,
  messages,
  onClose,
}) => {
  const users = useAppStore((s) => s.users);
  const togglePinMessage = useAppStore((s) => s.togglePinMessage);
  const pinned = messages.filter((m) => m.pinned).reverse();

  return (
    <div className="w-80 border-l border-hearth-border bg-hearth-sidebar flex flex-col shrink-0 animate-fade-in">
      <div className="h-14 px-3.5 border-b border-hearth-border flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-hearth-muted flex items-center gap-1.5">
          <Pin className="w-3.5 h-3.5 text-amber-400" />
          Pinned Messages ({pinned.length})
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {pinned.length === 0 ? (
          <p className="text-xs text-hearth-muted p-2">
            No pinned messages yet. Hover any message and click the Pin icon to save it here.
          </p>
        ) : (
          pinned.map((msg) => {
            const author = users[msg.authorId];
            return (
              <div
                key={msg.id}
                className="p-3 rounded-xl bg-hearth-elevated border border-hearth-border text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-hearth-text">
                    {author?.displayName || msg.authorId}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-hearth-faint">
                      {formatTime(msg.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => togglePinMessage(channelId, msg.id, isDm, serverId)}
                      title="Unpin"
                      className="text-hearth-muted hover:text-red-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-hearth-muted whitespace-pre-wrap break-words">
                  {msg.isEncrypted ? '[Encrypted DM Message]' : msg.content}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
