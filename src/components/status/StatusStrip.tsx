import React, { useMemo, useState } from 'react';
import { Eye, Image as ImageIcon, Plus, Send, Trash2, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';
import { formatRelativeTime } from '../../utils/format';
import type { StatusUpdate } from '../../types';

interface StatusStripProps {
  onOpenDm: (threadId: string) => void;
}

const STATUS_GRADIENTS = [
  'linear-gradient(135deg, #0a84ff, #5e5ce6)',
  'linear-gradient(135deg, #30d158, #0a84ff)',
  'linear-gradient(135deg, #ff375f, #ff9f0a)',
  'linear-gradient(135deg, #bf5af2, #5e5ce6)',
  'linear-gradient(135deg, #1c1c1e, #3a3a3c)',
];

export const StatusStrip: React.FC<StatusStripProps> = ({ onOpenDm }) => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const friendsByUser = useAppStore((s) => s.friendsByUser);
  const statusUpdates = useAppStore((s) => s.statusUpdates);
  const postStatusUpdate = useAppStore((s) => s.postStatusUpdate);
  const markStatusViewed = useAppStore((s) => s.markStatusViewed);
  const deleteStatusUpdate = useAppStore((s) => s.deleteStatusUpdate);
  const openOrCreateDm = useAppStore((s) => s.openOrCreateDm);
  const sendMessage = useAppStore((s) => s.sendMessage);
  const showToast = useUIStore((s) => s.showToast);

  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState('');
  const [bg, setBg] = useState(STATUS_GRADIENTS[0]);
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);

  const [viewing, setViewing] = useState<StatusUpdate | null>(null);
  const [replyText, setReplyText] = useState('');

  const me = currentUserId ? users[currentUserId] : undefined;
  const myFriends = useMemo(
    () => new Set(currentUserId ? friendsByUser[currentUserId] ?? [] : []),
    [friendsByUser, currentUserId]
  );

  // Active non-expired status updates from me & my friends
  const activeStatuses = useMemo(() => {
    const now = Date.now();
    return statusUpdates
      .filter(
        (st) =>
          new Date(st.expiresAt).getTime() > now &&
          (st.authorId === currentUserId || myFriends.has(st.authorId))
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [statusUpdates, currentUserId, myFriends]);

  const myStatus = activeStatuses.find((s) => s.authorId === currentUserId);
  const friendStatuses = activeStatuses.filter((s) => s.authorId !== currentUserId);

  const handleOpenStatus = (status: StatusUpdate) => {
    setViewing(status);
    setReplyText('');
    if (status.authorId !== currentUserId) {
      markStatusViewed(status.id);
    }
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !imageUrl) return;
    await postStatusUpdate({ text: text.trim(), backgroundStyle: bg, imageUrl });
    setText('');
    setImageUrl(undefined);
    setComposerOpen(false);
    showToast('24-hour Moment shared!', 'success');
  };

  const handlePhotoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleReplyToStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewing || !replyText.trim()) return;
    const res = await openOrCreateDm(viewing.authorId);
    if (res.error || !res.thread) {
      showToast(res.error || 'Could not send status reply.', 'danger');
      return;
    }
    await sendMessage({
      channelId: res.thread.id,
      content: `> **Replied to Moment:** ${viewing.text || '📷 Photo Moment'}\n${replyText.trim()}`,
      isDm: true,
    });
    const threadId = res.thread.id;
    setViewing(null);
    setReplyText('');
    showToast('Reply sent!', 'success');
    onOpenDm(threadId);
  };

  if (!me) return null;

  return (
    <>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
            Moments (24h)
          </h3>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="text-xs font-medium text-hearth-accent hover:underline"
          >
            + Share Moment
          </button>
        </div>

        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          {/* My Status Tile */}
          <div className="flex flex-col items-center gap-1.5 shrink-0 w-16">
            <button
              type="button"
              onClick={() => (myStatus ? handleOpenStatus(myStatus) : setComposerOpen(true))}
              className="relative group apple-press"
            >
              <div
                className={`p-[2.5px] rounded-full ${
                  myStatus
                    ? 'bg-gradient-to-tr from-[#30d158] to-[#0a84ff]'
                    : 'border border-dashed border-hearth-muted/50'
                }`}
              >
                <div className="p-[2px] rounded-full bg-hearth-stage">
                  <Avatar user={me} size="md" />
                </div>
              </div>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  setComposerOpen(true);
                }}
                title="Share new Moment"
                className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-hearth-accent text-white border-2 border-hearth-stage flex items-center justify-center shadow"
              >
                <Plus className="w-3 h-3" />
              </span>
            </button>
            <span className="text-[11px] text-hearth-muted truncate w-full text-center">
              My Moment
            </span>
          </div>

          {/* Friends' Status Tiles */}
          {friendStatuses.map((st) => {
            const author = users[st.authorId];
            if (!author) return null;
            const seen = currentUserId ? st.viewedByIds.includes(currentUserId) : false;
            return (
              <div key={st.id} className="flex flex-col items-center gap-1.5 shrink-0 w-16">
                <button
                  type="button"
                  onClick={() => handleOpenStatus(st)}
                  className="apple-press"
                >
                  <div
                    className={`p-[2.5px] rounded-full ${
                      seen
                        ? 'bg-hearth-border'
                        : 'bg-gradient-to-tr from-[#30d158] via-[#32ade6] to-[#0a84ff]'
                    }`}
                  >
                    <div className="p-[2px] rounded-full bg-hearth-stage">
                      <Avatar user={author} size="md" />
                    </div>
                  </div>
                </button>
                <span className="text-[11px] text-hearth-text truncate w-full text-center">
                  {author.displayName.split(' ')[0]}
                </span>
              </div>
            );
          })}

          {friendStatuses.length === 0 && (
            <div className="text-xs text-hearth-muted pl-1">
              Add friends with their Friend Code to see their 24h Moments here.
            </div>
          )}
        </div>
      </div>

      {/* Post Status Modal */}
      {composerOpen && (
        <div
          onClick={() => setComposerOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handlePost}
            className="w-full max-w-md apple-modal overflow-hidden animate-fade-in"
          >
            <div className="px-5 py-3.5 border-b border-hearth-border flex items-center justify-between">
              <div className="font-semibold text-sm">Share a 24-Hour Moment</div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close Moment composer"
                className="p-1 rounded-full text-hearth-muted hover:text-hearth-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div
                className="h-52 rounded-2xl p-5 flex flex-col items-center justify-center text-center relative overflow-hidden"
                style={{ background: bg }}
              >
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Status preview"
                    className="absolute inset-0 w-full h-full object-cover opacity-85"
                  />
                )}
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Share what you're up to..."
                  maxLength={220}
                  rows={3}
                  autoFocus
                  className="relative z-10 w-full bg-transparent text-white placeholder-white/75 text-center text-lg font-semibold resize-none focus:outline-none drop-shadow"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {STATUS_GRADIENTS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        setBg(g);
                        setImageUrl(undefined);
                      }}
                      style={{ background: g }}
                      className={`w-7 h-7 rounded-full border-2 apple-press ${
                        bg === g && !imageUrl ? 'border-white scale-110' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-hearth-input border border-hearth-border text-xs font-medium cursor-pointer hover:bg-hearth-hover">
                  <ImageIcon className="w-3.5 h-3.5 text-hearth-accent" />
                  Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handlePhotoUpload(e.target.files[0])}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={!text.trim() && !imageUrl}
                className="w-full py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-40 text-white text-sm font-semibold apple-press shadow-glow"
              >
                Share Moment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Status Viewer Modal */}
      {viewing && (() => {
        const author = users[viewing.authorId];
        if (!author) return null;
        const isOwn = viewing.authorId === currentUserId;
        return (
          <div
            onClick={() => setViewing(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[28px] overflow-hidden shadow-2xl border border-white/15 flex flex-col relative animate-fade-in"
              style={{ background: viewing.backgroundStyle, minHeight: '480px' }}
            >
              {viewing.imageUrl && (
                <img
                  src={viewing.imageUrl}
                  alt="Status"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/65 pointer-events-none" />

              {/* Progress bar + Header */}
              <div className="relative z-10 p-4 space-y-3">
                <div className="h-1 rounded-full bg-white/30 overflow-hidden">
                  <div className="h-full w-full bg-white rounded-full" />
                </div>
                <div className="flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar user={author} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{author.displayName}</div>
                      <div className="text-[11px] text-white/75">
                        {formatRelativeTime(viewing.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {isOwn && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteStatusUpdate(viewing.id);
                          setViewing(null);
                          showToast('Moment deleted.', 'info');
                        }}
                        title="Delete Moment"
                        aria-label="Delete Moment"
                        className="p-1.5 rounded-full bg-black/35 hover:bg-red-500/70 text-white"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewing(null)}
                      aria-label="Close Moment viewer"
                      className="p-1.5 rounded-full bg-black/35 hover:bg-black/60 text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Body Text */}
              <div className="relative z-10 flex-1 flex items-center justify-center p-6 text-center">
                {viewing.text && (
                  <p className="text-white text-xl font-semibold leading-snug drop-shadow-md">
                    {viewing.text}
                  </p>
                )}
              </div>

              {/* Footer: Viewer count or Quick Reply */}
              <div className="relative z-10 p-4">
                {isOwn ? (
                  <div className="flex items-center justify-center gap-1.5 text-xs text-white/90 font-medium bg-black/35 backdrop-blur-md py-2 px-4 rounded-full w-fit mx-auto">
                    <Eye className="w-3.5 h-3.5" />
                    Viewed by {viewing.viewedByIds.filter((id) => id !== currentUserId).length}
                  </div>
                ) : (
                  <form onSubmit={handleReplyToStatus} className="flex items-center gap-2">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={`Reply to ${author.displayName.split(' ')[0]}...`}
                      className="flex-1 px-4 py-2.5 rounded-full bg-black/45 backdrop-blur-md border border-white/25 text-white placeholder-white/70 text-xs focus:outline-none focus:border-white"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim()}
                      className="p-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-40 text-white apple-press"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
