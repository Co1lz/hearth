import React from 'react';
import { Lock, MessageSquare, ShieldCheck, UserPlus, UserCheck } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';

interface DmHomeViewProps {
  onOpenDm: (threadId: string) => void;
}

export const DmHomeView: React.FC<DmHomeViewProps> = ({ onOpenDm }) => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const safetyPrefs = useAppStore((s) => s.safetyPrefs);
  const blockedUserIds = useAppStore((s) => s.blockedUserIds);
  const openOrCreateDm = useAppStore((s) => s.openOrCreateDm);
  const updateSafetyPrefs = useAppStore((s) => s.updateSafetyPrefs);
  const showToast = useUIStore((s) => s.showToast);

  const otherUsers = Object.values(users).filter(
    (u) => u.id !== currentUserId && !u.isBot && !blockedUserIds.includes(u.id)
  );

  const handleStartDm = async (userId: string) => {
    const res = await openOrCreateDm(userId);
    if (res.error) {
      showToast(res.error, 'danger');
      return;
    }
    if (res.thread) {
      onOpenDm(res.thread.id);
    }
  };

  const toggleFriend = async (userId: string) => {
    const exists = safetyPrefs.friendIds.includes(userId);
    const friendIds = exists
      ? safetyPrefs.friendIds.filter((id) => id !== userId)
      : [...safetyPrefs.friendIds, userId];
    await updateSafetyPrefs({ ...safetyPrefs, friendIds });
    showToast(exists ? 'Removed from Friends.' : 'Added to Friends (unblurred media & DMs).', 'success');
  };

  return (
    <div className="flex-1 flex flex-col bg-hearth-stage overflow-y-auto">
      <div className="h-14 px-5 border-b border-hearth-border flex items-center justify-between shrink-0">
        <div>
          <h2 className="font-bold text-base">Friends &amp; Direct Messages</h2>
          <p className="text-xs text-hearth-muted">
            Safety-first DMs — mutuals/friends only by default with optional Web Crypto E2EE.
          </p>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-medium">
          <ShieldCheck className="w-4 h-4" />
          {safetyPrefs.dmsFromMutualsOnly ? 'Mutuals-Only DMs Active' : 'Open DMs'}
        </span>
      </div>

      <div className="p-5 max-w-4xl w-full mx-auto space-y-6">
        <div className="rounded-2xl p-5 border border-hearth-border bg-gradient-to-br from-hearth-elevated to-hearth-sidebar flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-hearth-accent">
              <Lock className="w-3.5 h-3.5" />
              Zero-Nitro Philosophy
            </div>
            <h3 className="text-lg font-bold">Every feature unlocked for everyone.</h3>
            <p className="text-xs text-hearth-muted max-w-xl">
              1080p/60fps screen share, high-bitrate voice, animated banners &amp; avatars, custom
              server emoji, 100 MB+ P2P file transfers, and browser-native ECDH + AES-GCM E2EE DMs.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
            Community People ({otherUsers.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {otherUsers.map((user) => {
              const isFriend = safetyPrefs.friendIds.includes(user.id);
              return (
                <div
                  key={user.id}
                  className="p-3.5 rounded-2xl bg-hearth-elevated border border-hearth-border flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar user={user} size="md" showStatus />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{user.displayName}</div>
                      <div className="text-xs text-hearth-muted truncate">
                        @{user.username} {isFriend ? '• Friend' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleFriend(user.id)}
                      title={isFriend ? 'Remove Friend' : 'Add Friend'}
                      className={`p-2 rounded-xl border transition ${
                        isFriend
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : 'bg-hearth-input border-hearth-border text-hearth-muted hover:text-hearth-text'
                      }`}
                    >
                      {isFriend ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartDm(user.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-medium transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Message
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
