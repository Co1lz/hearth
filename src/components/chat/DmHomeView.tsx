import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  MailWarning,
  MessageSquare,
  Palette,
  Plus,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';
import { StatusStrip } from '../status/StatusStrip';
import { formatRelativeTime } from '../../utils/format';

interface DmHomeViewProps {
  onOpenDm: (threadId: string) => void;
}

export const DmHomeView: React.FC<DmHomeViewProps> = ({ onOpenDm }) => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const friendsByUser = useAppStore((s) => s.friendsByUser);
  const friendRequests = useAppStore((s) => s.friendRequests);
  const blockedUserIds = useAppStore((s) => s.blockedUserIds);
  const starredMessageIds = useAppStore((s) => s.starredMessageIds);

  const openOrCreateDm = useAppStore((s) => s.openOrCreateDm);
  const sendFriendRequest = useAppStore((s) => s.sendFriendRequest);
  const respondFriendRequest = useAppStore((s) => s.respondFriendRequest);
  const removeFriend = useAppStore((s) => s.removeFriend);

  const openModal = useUIStore((s) => s.openModal);
  const openSettingsTab = useUIStore((s) => s.openSettingsTab);
  const setProfilePopoverUserId = useUIStore((s) => s.setProfilePopoverUserId);
  const showToast = useUIStore((s) => s.showToast);

  const [tab, setTab] = useState<'friends' | 'requests' | 'add'>('friends');
  const [codeInput, setCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const me = currentUserId ? users[currentUserId] : undefined;

  const myFriends = useMemo(() => {
    const ids = currentUserId ? friendsByUser[currentUserId] ?? [] : [];
    return ids
      .filter((id) => !blockedUserIds.includes(id) && Boolean(users[id]))
      .map((id) => users[id]);
  }, [friendsByUser, currentUserId, blockedUserIds, users]);

  const incomingRequests = useMemo(
    () =>
      friendRequests.filter(
        (r) => r.toUserId === currentUserId && r.status === 'pending' && Boolean(users[r.fromUserId])
      ),
    [friendRequests, currentUserId, users]
  );

  const outgoingRequests = useMemo(
    () =>
      friendRequests.filter(
        (r) => r.fromUserId === currentUserId && r.status === 'pending' && Boolean(users[r.toUserId])
      ),
    [friendRequests, currentUserId, users]
  );

  const demoSuggestions = useMemo(() => {
    const friendSet = new Set(myFriends.map((f) => f.id));
    return ['usr_maya', 'usr_kai', 'usr_alex']
      .filter((id) => id !== currentUserId && !friendSet.has(id) && Boolean(users[id]))
      .map((id) => users[id]);
  }, [myFriends, currentUserId, users]);

  const handleCopyCode = () => {
    if (!me?.friendCode) return;
    navigator.clipboard?.writeText(me.friendCode).catch(() => {});
    setCopiedCode(true);
    showToast(`Copied Friend Code ${me.friendCode}`, 'success');
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const res = await sendFriendRequest(codeInput.trim());
    if (!res.ok) {
      showToast(res.error || 'Could not send friend request.', 'danger');
      return;
    }
    setCodeInput('');
    if (res.autoAccepted) {
      showToast(`You and ${res.targetName} are now friends!`, 'success');
      setTab('friends');
    } else {
      showToast(`Friend request sent to ${res.targetName}!`, 'success');
      setTab('requests');
    }
  };

  const handleStartDm = async (userId: string) => {
    const res = await openOrCreateDm(userId);
    if (res.error) {
      showToast(res.error, 'danger');
      return;
    }
    if (res.thread) onOpenDm(res.thread.id);
  };

  if (!me) return null;

  return (
    <div className="flex-1 flex flex-col bg-hearth-stage overflow-y-auto">
      {/* Apple Glass Top Header */}
      <div className="h-14 px-3.5 sm:px-5 border-b border-hearth-border apple-header flex items-center justify-between gap-2 sm:gap-3 shrink-0 sticky top-0 z-10">
        <div>
          <h2 className="font-semibold text-[15px] tracking-[-0.015em]">Friends &amp; Chats</h2>
          <p className="text-[11px] text-hearth-muted hidden sm:block">
            Private by default — add people with Friend Codes, create Groups or Communities.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openSettingsTab('appearance')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-hearth-input border border-hearth-border hover:bg-hearth-hover text-xs font-medium apple-press"
            title="UrChat Studio (Themes, Wallpapers & Fonts)"
          >
            <Palette className="w-3.5 h-3.5 text-hearth-accent" />
            <span className="hidden md:inline">Studio</span>
          </button>
          <button
            type="button"
            onClick={() => openModal('starred-messages')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-hearth-input border border-hearth-border hover:bg-hearth-hover text-xs font-medium apple-press"
            title="Saved Bookmarks"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#ff9f0a]" />
            <span className="hidden md:inline">Bookmarks</span>
            {starredMessageIds.length > 0 && (
              <span className="text-[10px] px-1.5 rounded-full bg-hearth-accentSoft text-hearth-accent font-semibold">
                {starredMessageIds.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => openModal('create-group-dm')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-hearth-input border border-hearth-border hover:bg-hearth-hover text-xs font-medium apple-press"
          >
            <Users className="w-3.5 h-3.5 text-hearth-accent" />
            <span className="hidden sm:inline">New Group</span>
          </button>
          <button
            type="button"
            onClick={() => openModal('create-join-server')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold apple-press shadow-glow"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Community</span>
          </button>
        </div>
      </div>

      <div className="p-3.5 sm:p-5 max-w-4xl w-full mx-auto space-y-5 sm:space-y-6">
        {/* Unverified Email Reminder Banner */}
        {!me.emailVerified && (
          <div className="rounded-2xl px-4 py-3 border border-[#ff9f0a]/35 bg-[#ff9f0a]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 text-xs">
              <MailWarning className="w-4 h-4 text-[#ff9f0a] shrink-0" />
              <span>
                Verify your email{' '}
                {me.email ? <strong className="font-mono">{me.email}</strong> : ''} to secure your
                UrChat account.
              </span>
            </div>
            <button
              type="button"
              onClick={() => openSettingsTab('security')}
              className="px-3.5 py-1.5 rounded-full bg-[#ff9f0a] hover:opacity-90 text-black text-xs font-semibold shrink-0 apple-press"
            >
              Verify Now
            </button>
          </div>
        )}

        {/* Personal Friend Code Card */}
        <div className="rounded-[22px] p-4 sm:p-5 border border-hearth-border apple-glass flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar user={me} size="lg" showStatus />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                Your Friend Code
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tracking-wider text-hearth-text mt-0.5">
                {me.friendCode}
              </div>
              <div className="text-xs text-hearth-muted truncate">
                Share this code or <span className="text-hearth-text">@{me.username}</span> to connect
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold apple-press shrink-0 shadow-glow"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode ? 'Copied Code' : 'Copy Friend Code'}
          </button>
        </div>

        {/* 24-Hour WhatsApp Status Strip */}
        <StatusStrip onOpenDm={onOpenDm} />

        {/* Apple Segmented Control */}
        <div className="apple-segmented flex gap-1 max-w-md">
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`flex-1 py-2 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 apple-press ${
              tab === 'friends'
                ? 'bg-hearth-elevated text-hearth-text shadow-sm'
                : 'text-hearth-muted hover:text-hearth-text'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Friends ({myFriends.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`flex-1 py-2 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 apple-press ${
              tab === 'requests'
                ? 'bg-hearth-elevated text-hearth-text shadow-sm'
                : 'text-hearth-muted hover:text-hearth-text'
            }`}
          >
            Requests
            {incomingRequests.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#ff453a] text-white text-[10px]">
                {incomingRequests.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('add')}
            className={`flex-1 py-2 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 apple-press ${
              tab === 'add'
                ? 'bg-hearth-elevated text-hearth-text shadow-sm'
                : 'text-hearth-muted hover:text-hearth-text'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Friend
          </button>
        </div>

        {/* Friends List */}
        {tab === 'friends' && (
          <div className="space-y-3">
            {myFriends.length === 0 ? (
              <div className="rounded-[22px] p-8 border border-hearth-border bg-hearth-elevated text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-hearth-accentSoft text-hearth-accent flex items-center justify-center mx-auto">
                  <UserPlus className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="font-semibold text-sm">No friends added yet</div>
                  <p className="text-xs text-hearth-muted max-w-sm mx-auto">
                    UrChat keeps your space personal — no global communities forced on you. Add a
                    friend by Friend Code or start your own Community.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setTab('add')}
                    className="px-4 py-2 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold apple-press"
                  >
                    Add Friend by Code
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal('create-join-server')}
                    className="px-4 py-2 rounded-full bg-hearth-input border border-hearth-border hover:bg-hearth-hover text-xs font-semibold apple-press"
                  >
                    Create Community
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {myFriends.map((friend) => (
                  <div
                    key={friend.id}
                    className="p-3.5 rounded-2xl bg-hearth-elevated border border-hearth-border flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setProfilePopoverUserId(friend.id)}
                      className="flex items-center gap-3 min-w-0 text-left"
                    >
                      <Avatar user={friend} size="md" showStatus />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{friend.displayName}</div>
                        <div className="text-[11px] text-hearth-muted truncate">
                          {friend.status === 'online'
                            ? friend.customStatus || 'Online'
                            : friend.lastSeenAt
                            ? `Last seen ${formatRelativeTime(friend.lastSeenAt)}`
                            : `@${friend.username}`}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartDm(friend.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold apple-press"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Chat
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await removeFriend(friend.id);
                          showToast(`Removed ${friend.displayName} from friends.`, 'info');
                        }}
                        title="Remove Friend"
                        className="p-2 rounded-full text-hearth-muted hover:text-[#ff453a] hover:bg-red-500/10 apple-press"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Friend Requests Tab */}
        {tab === 'requests' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                Incoming Requests ({incomingRequests.length})
              </h4>
              {incomingRequests.length === 0 ? (
                <div className="p-5 rounded-2xl border border-hearth-border bg-hearth-elevated text-xs text-hearth-muted text-center">
                  No incoming friend requests right now.
                </div>
              ) : (
                incomingRequests.map((req) => {
                  const sender = users[req.fromUserId];
                  if (!sender) return null;
                  return (
                    <div
                      key={req.id}
                      className="p-3.5 rounded-2xl bg-hearth-elevated border border-hearth-border flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar user={sender} size="md" showStatus />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{sender.displayName}</div>
                          <div className="text-[11px] text-hearth-muted font-mono">
                            @{sender.username} • {sender.friendCode}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await respondFriendRequest(req.id, true);
                            showToast(`Accepted ${sender.displayName}'s friend request!`, 'success');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#30d158] hover:opacity-90 text-white text-xs font-semibold apple-press"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await respondFriendRequest(req.id, false);
                            showToast('Declined request.', 'info');
                          }}
                          className="p-1.5 rounded-full bg-hearth-input border border-hearth-border text-hearth-muted hover:text-[#ff453a]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {outgoingRequests.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                  Sent Requests ({outgoingRequests.length})
                </h4>
                {outgoingRequests.map((req) => {
                  const target = users[req.toUserId];
                  if (!target) return null;
                  return (
                    <div
                      key={req.id}
                      className="p-3 rounded-2xl bg-hearth-elevated border border-hearth-border flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar user={target} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-xs truncate">{target.displayName}</div>
                          <div className="text-[11px] text-hearth-muted">Pending acceptance</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => respondFriendRequest(req.id, false)}
                        className="text-xs text-hearth-muted hover:text-[#ff453a] px-2.5 py-1 rounded-full bg-hearth-input"
                      >
                        Cancel
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Add Friend by Friend Code Tab */}
        {tab === 'add' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddFriend}
              className="rounded-[22px] p-5 border border-hearth-border bg-hearth-elevated space-y-3"
            >
              <div>
                <h3 className="font-semibold text-sm">Add by Friend Code or @Username</h3>
                <p className="text-xs text-hearth-muted mt-0.5">
                  Enter a friend&apos;s code like <span className="font-mono text-hearth-text">UC-MAYA-4821</span> or their username.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="UC-XXXX-XXXX or @username"
                  autoFocus
                  className="flex-1 px-4 py-2.5 rounded-full bg-hearth-input border border-hearth-border text-sm font-mono focus:outline-none focus:border-hearth-accent"
                />
                <button
                  type="submit"
                  disabled={!codeInput.trim()}
                  className="px-5 py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-40 text-white text-xs font-semibold apple-press shadow-glow shrink-0"
                >
                  Send Request
                </button>
              </div>
            </form>

            {demoSuggestions.length > 0 && (
              <div className="rounded-2xl p-4 border border-hearth-border bg-hearth-sidebar/60 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                  Try Local Demo Friend Codes
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {demoSuggestions.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setCodeInput(u.friendCode)}
                      className="p-2.5 rounded-xl bg-hearth-input border border-hearth-border hover:border-hearth-accent text-left flex items-center gap-2.5 apple-press"
                    >
                      <Avatar user={u} size="xs" showStatus />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{u.displayName}</div>
                        <div className="text-[10px] font-mono text-hearth-accent truncate">
                          {u.friendCode}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
