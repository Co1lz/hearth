import React, { useState } from 'react';
import { Lock, LockOpen, MessageSquareText, Send, X } from 'lucide-react';
import type { Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';
import { MarkdownContent } from '../../utils/markdown';
import { formatTime } from '../../utils/format';
import { hasPermission } from '../../utils/permissions';

interface ThreadDrawerProps {
  threadId: string;
  server?: Server;
  onClose: () => void;
}

export const ThreadDrawer: React.FC<ThreadDrawerProps> = ({ threadId, server, onClose }) => {
  const threads = useAppStore((s) => s.threads);
  const messagesByThread = useAppStore((s) => s.messagesByThread);
  const users = useAppStore((s) => s.users);
  const members = useAppStore((s) => s.members);
  const roles = useAppStore((s) => s.roles);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const safetyPrefs = useAppStore((s) => s.safetyPrefs);
  const sendMessage = useAppStore((s) => s.sendMessage);
  const toggleThreadLock = useAppStore((s) => s.toggleThreadLock);

  const setPendingExternalUrl = useUIStore((s) => s.setPendingExternalUrl);

  const [draft, setDraft] = useState('');

  const thread = threads.find((t) => t.id === threadId);
  const messages = messagesByThread[threadId] ?? [];
  const canModerate = hasPermission(server, currentUserId ?? undefined, 'manage_messages', members, roles);

  if (!thread) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || thread.locked) return;
    await sendMessage({
      channelId: thread.id,
      serverId: thread.serverId,
      content: draft.trim(),
      isThread: true,
    });
    setDraft('');
  };

  return (
    <div className="w-80 sm:w-96 border-l border-hearth-border bg-hearth-sidebar flex flex-col shrink-0 animate-fade-in">
      <div className="h-14 px-3.5 border-b border-hearth-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquareText className="w-4 h-4 text-hearth-accent shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">{thread.name}</div>
            <div className="text-[10px] text-hearth-muted">
              Thread • {messages.length} repl{messages.length === 1 ? 'y' : 'ies'}
              {thread.locked ? ' • Locked' : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {canModerate && (
            <button
              type="button"
              onClick={() => toggleThreadLock(thread.id)}
              title={thread.locked ? 'Unlock Thread' : 'Lock Thread'}
              className="p-1.5 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
            >
              {thread.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <LockOpen className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.length === 0 ? (
          <p className="text-xs text-hearth-muted text-center py-6">
            No replies yet. Start the thread discussion below!
          </p>
        ) : (
          messages.map((msg) => {
            const author = users[msg.authorId];
            return (
              <div key={msg.id} className="flex items-start gap-2.5">
                <Avatar user={author} size="xs" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold truncate">{author?.displayName || msg.authorId}</span>
                    <span className="text-[10px] text-hearth-faint">{formatTime(msg.createdAt)}</span>
                  </div>
                  <div className="text-xs text-hearth-text mt-0.5">
                    <MarkdownContent
                      content={msg.content}
                      customEmojis={server?.emojis ?? []}
                      phishingShieldEnabled={safetyPrefs.phishingShieldEnabled}
                      onExternalLinkClick={(url) =>
                        safetyPrefs.phishingShieldEnabled
                          ? setPendingExternalUrl(url)
                          : window.open(url, '_blank', 'noopener,noreferrer')
                      }
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="p-3 border-t border-hearth-border flex items-center gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={thread.locked}
          placeholder={thread.locked ? 'Thread is locked' : 'Reply in thread...'}
          className="flex-1 px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs focus:outline-none focus:border-hearth-accent"
        />
        <button
          type="submit"
          disabled={thread.locked || !draft.trim()}
          className="p-2 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-40 text-white transition"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
