import React, { useMemo, useState } from 'react';
import { Forward, Hash, Search, Send, Users, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';

export const ForwardMessageModal: React.FC = () => {
  const forwardDraft = useUIStore((s) => s.forwardDraft);
  const setForwardDraft = useUIStore((s) => s.setForwardDraft);
  const showToast = useUIStore((s) => s.showToast);

  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const dmThreads = useAppStore((s) => s.dmThreads);
  const servers = useAppStore((s) => s.servers);
  const channels = useAppStore((s) => s.channels);
  const sendMessage = useAppStore((s) => s.sendMessage);

  const [query, setQuery] = useState('');
  const [sentIds, setSentIds] = useState<string[]>([]);

  const myDms = useMemo(
    () => dmThreads.filter((t) => currentUserId && t.participantIds.includes(currentUserId)),
    [dmThreads, currentUserId]
  );

  const textChannels = useMemo(
    () => channels.filter((c) => c.type === 'text'),
    [channels]
  );

  if (!forwardDraft) return null;

  const q = query.trim().toLowerCase();

  const handleForward = async (targetId: string, isDm: boolean, serverId?: string, label?: string) => {
    await sendMessage({
      channelId: targetId,
      serverId,
      content: forwardDraft.content,
      attachments: forwardDraft.attachments,
      voiceNote: forwardDraft.voiceNote,
      forwarded: true,
      isDm,
    });
    setSentIds((prev) => [...prev, targetId]);
    showToast(`Forwarded to ${label || 'chat'}!`, 'success');
  };

  return (
    <div
      onClick={() => setForwardDraft(null)}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-modal overflow-hidden animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-hearth-border flex items-center justify-between">
          <div className="font-semibold text-sm flex items-center gap-2">
            <Forward className="w-4 h-4 text-hearth-accent" />
            Forward Message
          </div>
          <button
            type="button"
            onClick={() => setForwardDraft(null)}
            aria-label="Close Forward Message"
            className="p-1 rounded-full text-hearth-muted hover:text-hearth-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Preview */}
          <div className="p-3 rounded-xl bg-hearth-input border border-hearth-border text-xs text-hearth-muted line-clamp-2">
            {forwardDraft.voiceNote
              ? `🎤 Audio Clip (${forwardDraft.voiceNote.durationSeconds}s)`
              : forwardDraft.content || `📎 ${forwardDraft.attachments.length} attachment(s)`}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-hearth-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats, groups, or channels..."
              autoFocus
              className="w-full pl-8 pr-3 py-2 rounded-full bg-hearth-input border border-hearth-border text-xs focus:outline-none focus:border-hearth-accent"
            />
          </div>

          <div className="max-h-72 overflow-y-auto space-y-1.5">
            {myDms.map((dm) => {
              const isGroup = Boolean(dm.name || dm.participantIds.length > 2);
              const peerId = dm.participantIds.find((id) => id !== currentUserId);
              const peer = peerId ? users[peerId] : undefined;
              const label = isGroup ? dm.name || 'Group Chat' : peer?.displayName || 'Private Chat';
              if (q && !label.toLowerCase().includes(q)) return null;
              const sent = sentIds.includes(dm.id);
              return (
                <div
                  key={dm.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-hearth-input/70 border border-hearth-border"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isGroup ? (
                      <div className="w-7 h-7 rounded-full bg-hearth-accentSoft flex items-center justify-center text-sm shrink-0">
                        {dm.iconEmoji || <Users className="w-3.5 h-3.5 text-hearth-accent" />}
                      </div>
                    ) : peer ? (
                      <Avatar user={peer} size="xs" showStatus />
                    ) : null}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{label}</div>
                      <div className="text-[10px] text-hearth-muted">
                        {isGroup ? `${dm.participantIds.length} members` : 'Private Chat'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sent}
                    onClick={() => handleForward(dm.id, true, undefined, label)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 apple-press ${
                      sent
                        ? 'bg-[#30d158]/20 text-[#30d158]'
                        : 'bg-hearth-accent hover:bg-hearth-accentHover text-white'
                    }`}
                  >
                    <Send className="w-3 h-3" />
                    {sent ? 'Sent' : 'Send'}
                  </button>
                </div>
              );
            })}

            {textChannels.map((ch) => {
              const srv = servers.find((s) => s.id === ch.serverId);
              const label = `${srv?.name || 'Community'} #${ch.name}`;
              if (q && !label.toLowerCase().includes(q)) return null;
              const sent = sentIds.includes(ch.id);
              return (
                <div
                  key={ch.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-hearth-input/70 border border-hearth-border"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-hearth-elevated flex items-center justify-center shrink-0">
                      <Hash className="w-3.5 h-3.5 text-hearth-muted" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">#{ch.name}</div>
                      <div className="text-[10px] text-hearth-muted truncate">{srv?.name}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sent}
                    onClick={() => handleForward(ch.id, false, ch.serverId, `#${ch.name}`)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 apple-press ${
                      sent
                        ? 'bg-[#30d158]/20 text-[#30d158]'
                        : 'bg-hearth-accent hover:bg-hearth-accentHover text-white'
                    }`}
                  >
                    <Send className="w-3 h-3" />
                    {sent ? 'Sent' : 'Send'}
                  </button>
                </div>
              );
            })}

            {myDms.length === 0 && textChannels.length === 0 && (
              <div className="p-6 text-center text-xs text-hearth-muted">
                No chats or channels available to forward to yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
