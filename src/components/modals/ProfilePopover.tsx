import React, { useState } from 'react';
import {
  BadgeCheck,
  Ban,
  Clock,
  Flag,
  MessageSquare,
  ShieldAlert,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import type { Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { getMemberRoles, hasPermission } from '../../utils/permissions';
import { daysSince } from '../../utils/format';
import { Avatar } from '../common/Avatar';

interface ProfilePopoverProps {
  activeServer?: Server;
  onOpenDm: (threadId: string) => void;
}

export const ProfilePopover: React.FC<ProfilePopoverProps> = ({ activeServer, onOpenDm }) => {
  const userId = useUIStore((s) => s.profilePopoverUserId);
  const setProfilePopoverUserId = useUIStore((s) => s.setProfilePopoverUserId);
  const setReportDraft = useUIStore((s) => s.setReportDraft);
  const showToast = useUIStore((s) => s.showToast);

  const users = useAppStore((s) => s.users);
  const servers = useAppStore((s) => s.servers);
  const members = useAppStore((s) => s.members);
  const roles = useAppStore((s) => s.roles);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const blockedUserIds = useAppStore((s) => s.blockedUserIds);
  const friendsByUser = useAppStore((s) => s.friendsByUser);

  const openOrCreateDm = useAppStore((s) => s.openOrCreateDm);
  const toggleBlockUser = useAppStore((s) => s.toggleBlockUser);
  const sendFriendRequest = useAppStore((s) => s.sendFriendRequest);
  const removeFriend = useAppStore((s) => s.removeFriend);
  const moderateMember = useAppStore((s) => s.moderateMember);

  const [modReason, setModReason] = useState('');

  if (!userId) return null;
  const user = users[userId];
  if (!user) return null;

  const isMe = userId === currentUserId;
  const isBlocked = blockedUserIds.includes(userId);
  const isFriend = currentUserId ? (friendsByUser[currentUserId] ?? []).includes(userId) : false;

  const canModerate =
    !isMe &&
    !user.isBot &&
    activeServer &&
    activeServer.ownerId !== userId &&
    hasPermission(activeServer, currentUserId ?? undefined, 'moderate_members', members, roles);

  const memberRoles = activeServer
    ? getMemberRoles(activeServer.id, userId, members, roles)
    : [];

  // Mutual servers
  const myServerIds = new Set(
    members.filter((m) => m.userId === currentUserId).map((m) => m.serverId)
  );
  const mutualServers = servers.filter(
    (s) =>
      myServerIds.has(s.id) &&
      members.some((m) => m.serverId === s.id && m.userId === userId)
  );

  const handleQuickDm = async () => {
    const res = await openOrCreateDm(userId);
    if (res.error) {
      showToast(res.error, 'danger');
      return;
    }
    if (res.thread) {
      setProfilePopoverUserId(null);
      onOpenDm(res.thread.id);
    }
  };

  const runModAction = async (action: 'timeout' | 'kick' | 'ban', durationMinutes?: number) => {
    if (!activeServer) return;
    await moderateMember({
      serverId: activeServer.id,
      targetUserId: userId,
      action,
      durationMinutes,
      reason: modReason.trim() || `Moderator action: ${action}`,
    });
    showToast(
      action === 'timeout'
        ? `Timed out ${user.displayName} for ${durationMinutes}m (logged to Audit Log).`
        : `${action === 'kick' ? 'Kicked' : 'Banned'} ${user.displayName} (logged to Audit Log).`,
      'info'
    );
    setModReason('');
    if (action !== 'timeout') setProfilePopoverUserId(null);
  };

  return (
    <div
      onClick={() => setProfilePopoverUserId(null)}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm apple-modal overflow-hidden animate-fade-in"
      >
        {/* Banner */}
        <div
          className={`h-24 relative ${user.bannerAnimated ? 'hearth-animated-banner' : ''}`}
          style={{ background: user.bannerStyle }}
        >
          <button
            type="button"
            onClick={() => setProfilePopoverUserId(null)}
            aria-label="Close profile"
            className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pb-5">
          <div className="-mt-9 mb-3 flex items-end justify-between">
            <Avatar user={user} size="xl" showStatus />
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-hearth-input border border-hearth-border text-hearth-muted">
              Account age: {Math.floor(daysSince(user.createdAt))}d
            </span>
          </div>

          <div className="space-y-0.5">
            <div className="font-bold text-base flex items-center gap-1.5">
              <span>{user.displayName}</span>
              {user.emailVerified && !user.isBot && (
                <span title="Verified Email">
                  <BadgeCheck className="w-4 h-4 text-[#30d158]" />
                </span>
              )}
              {user.isBot && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-hearth-accent/20 text-hearth-accent font-bold">
                  SAFETY BOT
                </span>
              )}
            </div>
            <div className="text-xs text-hearth-muted">
              @{user.username} {user.customStatus ? `• ${user.customStatus}` : ''}
            </div>
            {user.friendCode && !user.isBot && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(user.friendCode).catch(() => {});
                  showToast(`Copied Friend Code ${user.friendCode}`, 'success');
                }}
                className="inline-flex items-center gap-1.5 mt-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-hearth-input border border-hearth-border text-hearth-accent hover:border-hearth-accent"
              >
                {user.friendCode}
              </button>
            )}
          </div>

          {user.bio && (
            <p className="mt-3 text-xs text-hearth-text/90 leading-relaxed bg-hearth-input border border-hearth-border rounded-xl p-3">
              {user.bio}
            </p>
          )}

          {memberRoles.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {memberRoles.map((r) => (
                <span
                  key={r.id}
                  className="text-[11px] px-2 py-0.5 rounded-full border font-medium"
                  style={{
                    color: r.color,
                    borderColor: `${r.color}55`,
                    backgroundColor: `${r.color}18`,
                  }}
                >
                  {r.name}
                </span>
              ))}
            </div>
          )}

          {!isMe && mutualServers.length > 0 && (
            <div className="mt-3 text-[11px] text-hearth-muted">
              Shared communities: {mutualServers.map((s) => s.name).join(', ')}
            </div>
          )}

          {/* User Actions */}
          {!isMe && !user.isBot && (
            <div className="mt-4 space-y-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleQuickDm}
                  className="flex-1 py-2 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Private Chat (E2EE)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (isFriend) {
                      await removeFriend(userId);
                      showToast(`Removed ${user.displayName} from Friends.`, 'info');
                    } else {
                      const res = await sendFriendRequest(user.friendCode || user.username);
                      if (!res.ok) showToast(res.error || 'Could not add friend.', 'danger');
                      else if (res.autoAccepted) showToast(`Added ${user.displayName} as a Friend!`, 'success');
                      else showToast(`Sent Friend Request to ${user.displayName}!`, 'success');
                    }
                  }}
                  title={isFriend ? 'Remove Friend' : 'Add Friend'}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 ${
                    isFriend
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                      : 'border-hearth-border bg-hearth-input text-hearth-text hover:bg-hearth-hover'
                  }`}
                >
                  {isFriend ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await toggleBlockUser(userId);
                    showToast(
                      isBlocked
                        ? `Unblocked ${user.displayName}.`
                        : `Blocked ${user.displayName} (messages & DMs hidden immediately).`,
                      'info'
                    );
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-hearth-input border border-hearth-border text-xs text-hearth-muted hover:text-red-400 inline-flex items-center justify-center gap-1.5 transition"
                >
                  <UserX className="w-3.5 h-3.5" />
                  {isBlocked ? 'Unblock' : 'Block'}
                </button>
                {activeServer && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfilePopoverUserId(null);
                      setReportDraft({ serverId: activeServer.id, targetUserId: userId });
                    }}
                    className="flex-1 py-1.5 rounded-xl bg-hearth-input border border-hearth-border text-xs text-hearth-muted hover:text-amber-400 inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Report
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Moderator Toolkit */}
          {canModerate && (
            <div className="mt-4 pt-4 border-t border-hearth-border space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Moderator Actions
              </div>
              <input
                value={modReason}
                onChange={(e) => setModReason(e.target.value)}
                placeholder="Reason (recorded in transparent Audit Log)..."
                className="w-full px-3 py-1.5 rounded-lg bg-hearth-input border border-hearth-border text-xs"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 10, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => runModAction('timeout', m)}
                    className="py-1.5 rounded-lg bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <Clock className="w-3 h-3" />
                    {m === 60 ? '1h' : `${m}m`}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => runModAction('kick')}
                  className="py-1.5 rounded-lg bg-orange-500/15 text-orange-300 hover:bg-orange-500/25 text-xs font-semibold inline-flex items-center justify-center gap-1"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  Kick
                </button>
                <button
                  type="button"
                  onClick={() => runModAction('ban')}
                  className="py-1.5 rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/35 text-xs font-semibold inline-flex items-center justify-center gap-1"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Ban
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
