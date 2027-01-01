import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Lock, Trash2, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';
import { formatTime } from '../../utils/format';
import { decryptDmMessage } from '../../services/cryptoE2EE';
import type { Message } from '../../types';

export const StarredMessagesModal: React.FC = () => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const starredMessageIds = useAppStore((s) => s.starredMessageIds);
  const messagesByChannel = useAppStore((s) => s.messagesByChannel);
  const dmMessagesByThread = useAppStore((s) => s.dmMessagesByThread);
  const channels = useAppStore((s) => s.channels);
  const dmThreads = useAppStore((s) => s.dmThreads);
  const toggleStarMessage = useAppStore((s) => s.toggleStarMessage);

  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});

  const starredEntries = useMemo(() => {
    const idSet = new Set(starredMessageIds);
    const results: { msg: Message; sourceLabel: string; dmPeerKey?: JsonWebKey }[] = [];

    for (const [dmId, list] of Object.entries(dmMessagesByThread)) {
      const dm = dmThreads.find((t) => t.id === dmId);
      const isGroup = Boolean(dm && (dm.name || dm.participantIds.length > 2));
      const peerId = dm?.participantIds.find((id) => id !== currentUserId);
      const peer = peerId ? users[peerId] : undefined;
      const label = isGroup
        ? `${dm?.iconEmoji || '💬'} ${dm?.name || 'Group Chat'}`
        : `Chat with ${peer?.displayName || 'Friend'}`;
      for (const m of list) {
        if (idSet.has(m.id)) {
          results.push({ msg: m, sourceLabel: label, dmPeerKey: peer?.publicKeyJwk });
        }
      }
    }

    for (const [chId, list] of Object.entries(messagesByChannel)) {
      const ch = channels.find((c) => c.id === chId);
      const label = ch ? `#${ch.name}` : 'Channel';
      for (const m of list) {
        if (idSet.has(m.id)) results.push({ msg: m, sourceLabel: label });
      }
    }

    return results.sort(
      (a, b) => new Date(b.msg.createdAt).getTime() - new Date(a.msg.createdAt).getTime()
    );
  }, [starredMessageIds, dmMessagesByThread, messagesByChannel, dmThreads, channels, currentUserId, users]);

  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;
    (async () => {
      const updates: Record<string, string> = {};
      for (const { msg, dmPeerKey } of starredEntries) {
        if (!msg.isEncrypted || !msg.ciphertext || !msg.iv) continue;
        if (decryptedMap[msg.id]) continue;
        const otherKey =
          msg.authorId === currentUserId
            ? dmPeerKey
            : msg.senderPublicKeyJwk || users[msg.authorId]?.publicKeyJwk;
        if (!otherKey) {
          updates[msg.id] = '🔒 Encrypted message';
          continue;
        }
        updates[msg.id] = await decryptDmMessage(msg.ciphertext, msg.iv, currentUserId, otherKey);
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setDecryptedMap((prev) => ({ ...prev, ...updates }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [starredEntries, currentUserId, users, decryptedMap]);

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[82vh] apple-modal flex flex-col overflow-hidden animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-hearth-border flex items-center justify-between shrink-0">
          <div className="font-semibold text-sm flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#ff9f0a] fill-[#ff9f0a]" />
            Saved Bookmarks ({starredEntries.length})
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close Saved Bookmarks"
            className="p-1 rounded-full text-hearth-muted hover:text-hearth-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5">
          {starredEntries.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Bookmark className="w-8 h-8 text-hearth-faint mx-auto" />
              <div className="text-sm font-semibold">No saved bookmarks yet</div>
              <p className="text-xs text-hearth-muted max-w-xs mx-auto">
                Hover over any message in a Chat, Group, or Community channel and click Bookmark to
                keep it here.
              </p>
            </div>
          ) : (
            starredEntries.map(({ msg, sourceLabel }) => {
              const author = users[msg.authorId];
              const body = msg.isEncrypted
                ? decryptedMap[msg.id] ?? 'Decrypting...'
                : msg.content;
              return (
                <div
                  key={msg.id}
                  className="p-3.5 rounded-2xl bg-hearth-input/70 border border-hearth-border space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {author && <Avatar user={author} size="xs" />}
                      <span className="text-xs font-semibold truncate">
                        {author?.displayName || 'User'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-hearth-elevated text-hearth-muted truncate">
                        {sourceLabel}
                      </span>
                      {msg.isEncrypted && (
                        <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-hearth-faint">
                        {formatTime(msg.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleStarMessage(msg.id);
                          showToast('Removed bookmark.', 'info');
                        }}
                        title="Remove bookmark"
                        aria-label="Remove bookmark"
                        className="p-1 rounded-lg text-hearth-muted hover:text-[#ff453a]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-hearth-text whitespace-pre-wrap break-words">
                    {msg.voiceNote
                      ? `🎤 Audio Clip (${msg.voiceNote.durationSeconds}s)`
                      : body || (msg.attachments.length > 0 ? `📎 ${msg.attachments.length} attachment(s)` : '')}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
