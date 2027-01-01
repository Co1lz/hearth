import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  CornerUpLeft,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Lock,
  MessageSquareText,
  Pencil,
  Pin,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomEmoji, Message, Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';
import { MarkdownContent } from '../../utils/markdown';
import { formatBytes, formatDateDivider, formatTime, isSameDay } from '../../utils/format';
import { getTopRoleColor, hasPermission } from '../../utils/permissions';
import { shouldBlurAttachment } from '../../services/safetyEngine';
import { decryptDmMessage } from '../../services/cryptoE2EE';

const QUICK_EMOJIS = ['🔥', '❤️', '😂', '🚀', '🛡️', '👀', '👏', '⚡'];

interface MessageListProps {
  channelId: string;
  server?: Server;
  isDm?: boolean;
  dmPeerPublicKeyJwk?: JsonWebKey;
  messages: Message[];
  customEmojis: CustomEmoji[];
  onReply: (message: Message) => void;
}

export const MessageList: React.FC<MessageListProps> = ({
  channelId,
  server,
  isDm = false,
  dmPeerPublicKeyJwk,
  messages,
  customEmojis,
  onReply,
}) => {
  const users = useAppStore((s) => s.users);
  const members = useAppStore((s) => s.members);
  const roles = useAppStore((s) => s.roles);
  const threads = useAppStore((s) => s.threads);
  const messagesByThread = useAppStore((s) => s.messagesByThread);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const blockedUserIds = useAppStore((s) => s.blockedUserIds);
  const safetyPrefs = useAppStore((s) => s.safetyPrefs);
  const editMessage = useAppStore((s) => s.editMessage);
  const deleteMessage = useAppStore((s) => s.deleteMessage);
  const togglePinMessage = useAppStore((s) => s.togglePinMessage);
  const toggleReaction = useAppStore((s) => s.toggleReaction);
  const votePoll = useAppStore((s) => s.votePoll);
  const createThread = useAppStore((s) => s.createThread);

  const density = useUIStore((s) => s.density);
  const setPendingExternalUrl = useUIStore((s) => s.setPendingExternalUrl);
  const setProfilePopoverUserId = useUIStore((s) => s.setProfilePopoverUserId);
  const setReportDraft = useUIStore((s) => s.setReportDraft);
  const setActiveThreadId = useUIStore((s) => s.setActiveThreadId);
  const showToast = useUIStore((s) => s.showToast);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [pickerForMsgId, setPickerForMsgId] = useState<string | null>(null);
  const [revealedAttachments, setRevealedAttachments] = useState<Record<string, boolean>>({});
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const endRef = useRef<HTMLDivElement | null>(null);
  const prevChannelRef = useRef<string>(channelId);

  const canManageMessages = hasPermission(server, currentUserId ?? undefined, 'manage_messages', members, roles);

  // Reset decrypted cache if active sandbox user changes
  useEffect(() => {
    setDecryptedMap({});
  }, [currentUserId]);

  useEffect(() => {
    if (!isDm || !currentUserId) return;
    let cancelled = false;
    (async () => {
      const updates: Record<string, string> = {};
      for (const msg of messages) {
        if (!msg.isEncrypted || !msg.ciphertext || !msg.iv) continue;
        if (decryptedMap[msg.id]) continue;
        const otherKey =
          msg.authorId === currentUserId
            ? dmPeerPublicKeyJwk
            : msg.senderPublicKeyJwk || users[msg.authorId]?.publicKeyJwk;
        if (!otherKey) {
          updates[msg.id] = '[Awaiting peer E2EE public key...]';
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
  }, [messages, isDm, currentUserId, dmPeerPublicKeyJwk, users, decryptedMap]);

  useEffect(() => {
    const switchedChannel = prevChannelRef.current !== channelId;
    prevChannelRef.current = channelId;
    endRef.current?.scrollIntoView({ behavior: switchedChannel ? 'auto' : 'smooth' });
  }, [messages.length, channelId]);

  const visibleMessages = messages.filter((m) => !blockedUserIds.includes(m.authorId));
  const msgById = new Map(messages.map((m) => [m.id, m]));

  const handleLinkClick = (url: string) => {
    if (safetyPrefs.phishingShieldEnabled) setPendingExternalUrl(url);
    else window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (visibleMessages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-hearth-muted">
        <div className="w-14 h-14 rounded-2xl bg-hearth-elevated border border-hearth-border flex items-center justify-center text-2xl mb-3">
          {isDm ? '🔐' : '🔥'}
        </div>
        <h3 className="text-base font-semibold text-hearth-text mb-1">
          {isDm ? 'Start your conversation' : 'No messages yet'}
        </h3>
        <p className="text-xs max-w-sm">
          {isDm
            ? 'Say hello! 1-on-1 messages can be end-to-end encrypted with one click.'
            : 'Send the first message, attach images, or start a poll.'}
        </p>
      </div>
    );
  }

  return (
    <div className={`flex-1 overflow-y-auto px-4 py-4 ${density === 'compact' ? 'space-y-0.5' : 'space-y-1'}`}>
      {visibleMessages.map((msg, index) => {
        const prev = visibleMessages[index - 1];
        const showDateDivider = !prev || !isSameDay(prev.createdAt, msg.createdAt);
        const isGrouped =
          !showDateDivider &&
          prev &&
          prev.authorId === msg.authorId &&
          !msg.replyToId &&
          new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;

        const author = users[msg.authorId];
        const roleColor = server ? getTopRoleColor(server.id, msg.authorId, members, roles) : undefined;
        const replyTarget = msg.replyToId ? msgById.get(msg.replyToId) : undefined;
        const replyAuthor = replyTarget ? users[replyTarget.authorId] : undefined;

        const isMine = msg.authorId === currentUserId;
        const canDelete = isMine || canManageMessages;
        const canPin = isDm || canManageMessages;
        const displayContent = msg.isEncrypted
          ? decryptedMap[msg.id] ?? 'Decrypting...'
          : msg.content;

        const attachedThread = msg.threadId ? threads.find((t) => t.id === msg.threadId) : undefined;
        const threadReplyCount = attachedThread ? (messagesByThread[attachedThread.id] ?? []).length : 0;

        return (
          <React.Fragment key={msg.id}>
            {showDateDivider && (
              <div className="flex items-center gap-3 py-3 select-none">
                <div className="flex-1 h-px bg-hearth-border" />
                <span className="text-[11px] font-medium text-hearth-muted px-2.5 py-0.5 rounded-full bg-hearth-elevated border border-hearth-border">
                  {formatDateDivider(msg.createdAt)}
                </span>
                <div className="flex-1 h-px bg-hearth-border" />
              </div>
            )}

            <div
              className={`group relative rounded-xl px-2.5 transition hover:bg-hearth-hover/65 ${
                isGrouped ? 'py-0.5' : density === 'compact' ? 'pt-1 pb-0.5' : 'pt-2 pb-1.5 mt-1'
              } ${msg.pinned ? 'border-l-2 border-amber-400/70 bg-amber-500/[0.03]' : ''}`}
            >
              {replyTarget && (
                <div className="flex items-center gap-2 text-xs text-hearth-muted ml-11 mb-1">
                  <CornerUpLeft className="w-3.5 h-3.5 text-hearth-accent shrink-0" />
                  <span className="font-medium text-hearth-text">{replyAuthor?.displayName || 'Unknown'}</span>
                  <span className="truncate max-w-md opacity-80">
                    {replyTarget.isEncrypted
                      ? decryptedMap[replyTarget.id] || 'Encrypted message'
                      : replyTarget.content || '[Attachment]'}
                  </span>
                </div>
              )}

              <div className="flex items-start gap-3">
                {isGrouped ? (
                  <div className="w-9 shrink-0 text-[10px] text-hearth-faint opacity-0 group-hover:opacity-100 text-right pt-1 font-mono select-none">
                    {formatTime(msg.createdAt)}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setProfilePopoverUserId(msg.authorId)}
                    className="shrink-0 mt-0.5"
                  >
                    <Avatar user={author} size={density === 'compact' ? 'sm' : 'md'} />
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  {!isGrouped && (
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <button
                        type="button"
                        onClick={() => setProfilePopoverUserId(msg.authorId)}
                        className="font-semibold text-sm hover:underline"
                        style={{ color: roleColor || undefined }}
                      >
                        {author?.displayName || 'Unknown User'}
                      </button>
                      {author?.isBot && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-hearth-accent/20 text-hearth-accent font-bold">
                          BOT
                        </span>
                      )}
                      {msg.isEncrypted && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-400 font-medium">
                          <Lock className="w-2.5 h-2.5" />
                          E2EE
                        </span>
                      )}
                      {msg.pinned && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-400">
                          <Pin className="w-2.5 h-2.5" />
                          Pinned
                        </span>
                      )}
                      <span className="text-[11px] text-hearth-faint">{formatTime(msg.createdAt)}</span>
                    </div>
                  )}

                  {editingId === msg.id ? (
                    <div className="space-y-2 my-1">
                      <textarea
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        rows={2}
                        className="w-full rounded-lg bg-hearth-input border border-hearth-accent px-3 py-2 text-sm text-hearth-text focus:outline-none"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            if (editDraft.trim()) editMessage(channelId, msg.id, editDraft.trim(), isDm);
                            setEditingId(null);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                      />
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (editDraft.trim()) editMessage(channelId, msg.id, editDraft.trim(), isDm);
                            setEditingId(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-hearth-accent text-white font-medium"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-hearth-hover text-hearth-muted"
                        >
                          <X className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    displayContent && (
                      <div className="text-hearth-text">
                        <MarkdownContent
                          content={displayContent}
                          customEmojis={customEmojis}
                          onExternalLinkClick={handleLinkClick}
                          phishingShieldEnabled={safetyPrefs.phishingShieldEnabled}
                        />
                        {msg.editedAt && <span className="text-[10px] text-hearth-faint ml-1">(edited)</span>}
                      </div>
                    )
                  )}

                  {/* Interactive Poll */}
                  {msg.poll && (
                    <div className="mt-2 p-3.5 rounded-2xl bg-hearth-elevated border border-hearth-border max-w-md space-y-2.5">
                      <div className="font-bold text-xs flex items-center gap-1.5">
                        <BarChart3 className="w-4 h-4 text-hearth-accent" />
                        {msg.poll.question}
                      </div>
                      {(() => {
                        const totalVotes = msg.poll!.options.reduce((acc, o) => acc + o.voterIds.length, 0);
                        return (
                          <div className="space-y-1.5">
                            {msg.poll!.options.map((opt) => {
                              const voted = currentUserId ? opt.voterIds.includes(currentUserId) : false;
                              const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => votePoll(channelId, msg.id, opt.id, isDm)}
                                  className={`w-full relative overflow-hidden rounded-xl border px-3 py-2 text-left text-xs transition ${
                                    voted
                                      ? 'border-hearth-accent bg-hearth-accentSoft/40 font-semibold'
                                      : 'border-hearth-border bg-hearth-input hover:border-hearth-accent/50'
                                  }`}
                                >
                                  <div
                                    className="absolute inset-y-0 left-0 bg-hearth-accent/20 transition-all duration-300"
                                    style={{ width: `${pct}%` }}
                                  />
                                  <div className="relative z-10 flex items-center justify-between gap-2">
                                    <span>{opt.text}</span>
                                    <span className="font-mono text-[11px] text-hearth-muted">
                                      {opt.voterIds.length} ({pct}%)
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                            <div className="text-[10px] text-hearth-faint">
                              {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Attachments */}
                  {msg.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {msg.attachments.map((att) => {
                        const isImage = att.type.startsWith('image/');
                        const shield = shouldBlurAttachment(author, currentUserId || '', safetyPrefs, att.isSpoiler);
                        const isBlurred = shield.blur && !revealedAttachments[att.id];

                        if (isImage) {
                          return (
                            <div
                              key={att.id}
                              className="relative rounded-xl overflow-hidden border border-hearth-border max-w-sm bg-black/30"
                            >
                              <img
                                src={att.url}
                                alt={att.name}
                                className={`max-h-64 w-auto object-contain transition duration-300 ${
                                  isBlurred ? 'blur-2xl scale-105 brightness-50' : ''
                                }`}
                              />
                              {isBlurred ? (
                                <button
                                  type="button"
                                  onClick={() => setRevealedAttachments((p) => ({ ...p, [att.id]: true }))}
                                  className="absolute inset-0 flex flex-col items-center justify-center p-4 bg-black/50 text-white text-center gap-1.5 hover:bg-black/40 transition"
                                >
                                  <span className="px-2.5 py-1 rounded-full bg-black/70 border border-white/20 text-xs font-semibold inline-flex items-center gap-1.5">
                                    <Eye className="w-3.5 h-3.5" />
                                    Click to Reveal
                                  </span>
                                  <span className="text-[11px] text-white/80 max-w-[240px]">{shield.reason}</span>
                                </button>
                              ) : (
                                shield.blur && (
                                  <button
                                    type="button"
                                    onClick={() => setRevealedAttachments((p) => ({ ...p, [att.id]: false }))}
                                    title="Hide again"
                                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/65 text-white/90 hover:bg-black/85"
                                  >
                                    <EyeOff className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          );
                        }

                        return (
                          <a
                            key={att.id}
                            href={att.url}
                            download={att.name}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border hover:border-hearth-accent/60 transition max-w-xs"
                          >
                            <FileText className="w-5 h-5 text-hearth-accent shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-medium truncate">{att.name}</div>
                              <div className="text-[10px] text-hearth-muted">{formatBytes(att.size)}</div>
                            </div>
                            <Download className="w-4 h-4 text-hearth-muted shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {/* Reactions */}
                  {msg.reactions.length > 0 && (
                    <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                      {msg.reactions.map((r) => {
                        const reacted = currentUserId ? r.userIds.includes(currentUserId) : false;
                        return (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={() => toggleReaction(channelId, msg.id, r.emoji, isDm, r.emojiImageUrl)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition ${
                              reacted
                                ? 'bg-hearth-accentSoft border-hearth-accent text-hearth-text font-medium'
                                : 'bg-hearth-elevated border-hearth-border text-hearth-muted hover:border-hearth-accent/50'
                            }`}
                          >
                            {r.emojiImageUrl ? (
                              <img src={r.emojiImageUrl} alt={r.emoji} className="w-4 h-4 rounded" />
                            ) : (
                              <span>{r.emoji}</span>
                            )}
                            <span>{r.userIds.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Thread Link */}
                  {attachedThread && (
                    <button
                      type="button"
                      onClick={() => setActiveThreadId(attachedThread.id)}
                      className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-hearth-elevated border border-hearth-border hover:border-hearth-accent text-xs transition"
                    >
                      <MessageSquareText className="w-3.5 h-3.5 text-hearth-accent" />
                      <span className="font-semibold text-hearth-text">{attachedThread.name}</span>
                      <span className="text-hearth-muted">
                        {threadReplyCount} repl{threadReplyCount === 1 ? 'y' : 'ies'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Minimal Apple Glass Hover Action Bar */}
              <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition absolute -top-3.5 right-3 flex items-center gap-0.5 p-1 rounded-full apple-glass border border-hearth-border shadow-apple z-10">
                <button
                  type="button"
                  onClick={() => setPickerForMsgId((prevId) => (prevId === msg.id ? null : msg.id))}
                  title="React"
                  className="p-1.5 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
                >
                  <SmilePlus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onReply(msg)}
                  title="Reply"
                  className="p-1.5 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
                >
                  <CornerUpLeft className="w-3.5 h-3.5" />
                </button>
                {!isDm && server && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (msg.threadId) {
                        setActiveThreadId(msg.threadId);
                      } else {
                        const thr = await createThread({
                          serverId: server.id,
                          channelId,
                          parentMessageId: msg.id,
                          name: (msg.content || 'Thread').slice(0, 40),
                        });
                        if (thr) {
                          setActiveThreadId(thr.id);
                          showToast('Thread started.', 'success');
                        }
                      }
                    }}
                    title="Thread"
                    className="p-1.5 rounded-lg text-hearth-muted hover:text-hearth-accent hover:bg-hearth-hover"
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                  </button>
                )}
                {isMine && !msg.isEncrypted && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(msg.id);
                      setEditDraft(msg.content);
                    }}
                    title="Edit"
                    className="p-1.5 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                {canPin && (
                  <button
                    type="button"
                    onClick={() => togglePinMessage(channelId, msg.id, isDm, server?.id)}
                    title={msg.pinned ? 'Unpin' : 'Pin'}
                    className={`p-1.5 rounded-lg hover:bg-hearth-hover ${
                      msg.pinned ? 'text-amber-400' : 'text-hearth-muted hover:text-hearth-text'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                )}
                {!isMine && server && (
                  <button
                    type="button"
                    onClick={() =>
                      setReportDraft({
                        serverId: server.id,
                        targetUserId: msg.authorId,
                        messageId: msg.id,
                        messageSnippet: displayContent.slice(0, 140),
                      })
                    }
                    title="Report"
                    className="p-1.5 rounded-lg text-hearth-muted hover:text-amber-400 hover:bg-hearth-hover"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => deleteMessage(channelId, msg.id, isDm, server?.id)}
                    title="Delete"
                    className="p-1.5 rounded-lg text-hearth-muted hover:text-red-400 hover:bg-hearth-hover"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {pickerForMsgId === msg.id && (
                <div className="absolute top-6 right-3 p-2 rounded-xl bg-hearth-elevated border border-hearth-border shadow-2xl z-20 flex flex-wrap gap-1 max-w-[240px] animate-fade-in">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        toggleReaction(channelId, msg.id, em, isDm);
                        setPickerForMsgId(null);
                      }}
                      className="w-8 h-8 rounded-lg hover:bg-hearth-hover flex items-center justify-center text-base"
                    >
                      {em}
                    </button>
                  ))}
                  {customEmojis.map((ce) => (
                    <button
                      key={ce.id}
                      type="button"
                      title={`:${ce.name}:`}
                      onClick={() => {
                        toggleReaction(channelId, msg.id, `:${ce.name}:`, isDm, ce.imageUrl);
                        setPickerForMsgId(null);
                      }}
                      className="w-8 h-8 rounded-lg hover:bg-hearth-hover flex items-center justify-center"
                    >
                      <img src={ce.imageUrl} alt={ce.name} className="w-5 h-5 rounded" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </React.Fragment>
        );
      })}
      <div ref={endRef} />
    </div>
  );
};
