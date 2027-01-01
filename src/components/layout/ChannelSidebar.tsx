import React, { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  Clock,
  Hash,
  Headphones,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Settings,
  ShieldAlert,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useVoiceStore } from '../../store/useVoiceStore';
import { useUIStore } from '../../store/useUIStore';
import { webrtcManager } from '../../services/webrtcManager';
import { hasPermission } from '../../utils/permissions';
import { Avatar } from '../common/Avatar';
import type { PresenceStatus } from '../../types';

interface ChannelSidebarProps {
  activeServerId: string | null;
  activeChannelId: string | null;
  activeDmThreadId: string | null;
  onSelectChannel: (serverId: string, channelId: string) => void;
  onJoinVoice: (serverId: string, channelId: string) => void;
  onSelectDm: (threadId: string) => void;
  onSelectDmHome: () => void;
  voiceBarSlot?: React.ReactNode;
}

const STATUS_OPTIONS: { id: PresenceStatus; label: string; dot: string }[] = [
  { id: 'online', label: 'Online', dot: 'bg-emerald-500' },
  { id: 'idle', label: 'Idle', dot: 'bg-amber-400' },
  { id: 'dnd', label: 'Do Not Disturb', dot: 'bg-red-500' },
  { id: 'offline', label: 'Offline', dot: 'bg-slate-500' },
];

export const ChannelSidebar: React.FC<ChannelSidebarProps> = ({
  activeServerId,
  activeChannelId,
  activeDmThreadId,
  onSelectChannel,
  onJoinVoice,
  onSelectDm,
  onSelectDmHome,
  voiceBarSlot,
}) => {
  const servers = useAppStore((s) => s.servers);
  const channels = useAppStore((s) => s.channels);
  const dmThreads = useAppStore((s) => s.dmThreads);
  const friendRequests = useAppStore((s) => s.friendRequests);
  const starredMessageIds = useAppStore((s) => s.starredMessageIds);
  const users = useAppStore((s) => s.users);
  const members = useAppStore((s) => s.members);
  const roles = useAppStore((s) => s.roles);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const blockedUserIds = useAppStore((s) => s.blockedUserIds);
  const updateMyProfile = useAppStore((s) => s.updateMyProfile);

  const activeVoiceChannelId = useVoiceStore((s) => s.activeVoiceChannelId);
  const participants = useVoiceStore((s) => s.participants);
  const speakingMap = useVoiceStore((s) => s.speakingMap);
  const muted = useVoiceStore((s) => s.muted);
  const deafened = useVoiceStore((s) => s.deafened);
  const setMuted = useVoiceStore((s) => s.setMuted);
  const setDeafened = useVoiceStore((s) => s.setDeafened);

  const openModal = useUIStore((s) => s.openModal);

  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  const currentUser = currentUserId ? users[currentUserId] : undefined;
  const activeServer = servers.find((s) => s.id === activeServerId);
  const canManageChannels = hasPermission(activeServer, currentUserId ?? undefined, 'manage_channels', members, roles);
  const canModerate = hasPermission(activeServer, currentUserId ?? undefined, 'moderate_members', members, roles);

  const serverChannels = channels
    .filter((c) => c.serverId === activeServerId)
    .sort((a, b) => a.position - b.position);
  const categories = Array.from(new Set(serverChannels.map((c) => c.category)));

  const myDms = dmThreads
    .filter((t) => currentUserId && t.participantIds.includes(currentUserId))
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());

  const incomingRequestCount = friendRequests.filter(
    (r) => r.toUserId === currentUserId && r.status === 'pending'
  ).length;

  return (
    <aside className="w-[220px] lg:w-[238px] xl:w-[252px] shrink-0 bg-hearth-sidebar border-r border-hearth-border flex flex-col h-full select-none safe-top">
      {/* Header */}
      {activeServer ? (
        <div className="shrink-0 border-b border-hearth-border">
          <div
            className="h-14 px-4 flex items-center justify-between gap-2 relative overflow-hidden"
            style={{ background: activeServer.bannerStyle }}
          >
            <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
            <div className="relative z-10 min-w-0 flex-1">
              <div className="font-semibold text-[15px] tracking-[-0.015em] text-white truncate drop-shadow-sm">
                {activeServer.name}
              </div>
            </div>
            <div className="relative z-10 flex items-center gap-1">
              {canModerate && (
                <button
                  type="button"
                  onClick={() => openModal('server-safety')}
                  title="Community Shield & Shield Lock"
                  className={`p-1.5 rounded-lg transition ${
                    activeServer.raidLockdown
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-black/35 text-white/90 hover:bg-black/55'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => openModal('server-settings')}
                title="Community Settings"
                className="p-1.5 rounded-lg bg-black/35 text-white/90 hover:bg-black/55 transition"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {activeServer.raidLockdown && (
            <div className="px-3 py-1.5 bg-red-500/15 border-t border-red-500/30 text-red-400 text-[11px] font-medium flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              Shield Lock Active
            </div>
          )}
        </div>
      ) : (
        <div className="h-14 px-4 border-b border-hearth-border flex items-center justify-between shrink-0">
          <h1 className="font-semibold text-[15px] tracking-[-0.015em]">Friends &amp; Chats</h1>
        </div>
      )}

      {/* Channel / DM List */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
        {activeServer ? (
          <>
            {categories.map((cat) => {
              const catChannels = serverChannels.filter((c) => c.category === cat);
              const isCollapsed = !!collapsedCategories[cat];
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between px-1.5 mb-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }))
                      }
                      className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-hearth-muted hover:text-hearth-text transition"
                    >
                      {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      {cat}
                    </button>
                    {canManageChannels && (
                      <button
                        type="button"
                        onClick={() => openModal('create-channel')}
                        title="Create Channel"
                        className="p-0.5 rounded text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {!isCollapsed && (
                    <div className="space-y-0.5">
                      {catChannels.map((ch) => {
                        const isSelected = activeChannelId === ch.id;
                        const isVoiceJoined = activeVoiceChannelId === ch.id;
                        const voiceMembers = Object.values(participants).filter(
                          (p) => p.channelId === ch.id
                        );

                        return (
                          <div key={ch.id}>
                            <button
                              type="button"
                              onClick={() =>
                                ch.type === 'voice'
                                  ? onJoinVoice(activeServer.id, ch.id)
                                  : onSelectChannel(activeServer.id, ch.id)
                              }
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm transition ${
                                isSelected || isVoiceJoined
                                  ? 'bg-hearth-active text-hearth-text font-medium'
                                  : 'text-hearth-muted hover:bg-hearth-hover hover:text-hearth-text'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                {ch.type === 'voice' ? (
                                  <Volume2
                                    className={`w-4 h-4 shrink-0 ${
                                      isVoiceJoined ? 'text-emerald-400' : 'opacity-75'
                                    }`}
                                  />
                                ) : ch.type === 'forum' ? (
                                  <MessageSquare className="w-4 h-4 shrink-0 opacity-80 text-hearth-accent" />
                                ) : (
                                  <Hash className="w-4 h-4 shrink-0 opacity-75" />
                                )}
                                <span className="truncate">{ch.name}</span>
                              </span>
                              {ch.type === 'voice' && voiceMembers.length > 0 && (
                                <span className="text-[10px] px-1.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold">
                                  {voiceMembers.length}
                                </span>
                              )}
                            </button>

                            {ch.type === 'voice' && voiceMembers.length > 0 && (
                              <div className="pl-7 pr-2 py-1 space-y-1">
                                {voiceMembers.map((vp) => {
                                  const u = users[vp.userId];
                                  const isSpeaking = (speakingMap[vp.userId] ?? 0) > 0.05;
                                  return (
                                    <div
                                      key={vp.userId}
                                      className="flex items-center justify-between text-xs text-hearth-muted"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <Avatar user={u} size="xs" speaking={isSpeaking} />
                                        <span className={`truncate ${isSpeaking ? 'text-emerald-400 font-medium' : ''}`}>
                                          {u?.displayName || vp.userId}
                                        </span>
                                      </div>
                                      {vp.muted && <MicOff className="w-3 h-3 text-red-400 shrink-0" />}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onSelectDmHome}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition ${
                activeDmThreadId === null
                  ? 'bg-hearth-active text-hearth-text'
                  : 'text-hearth-muted hover:bg-hearth-hover hover:text-hearth-text'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4" />
                Friends &amp; Moments
              </span>
              {incomingRequestCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#ff453a] text-white text-[10px] font-bold">
                  {incomingRequestCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => openModal('starred-messages')}
              className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-hearth-muted hover:bg-hearth-hover hover:text-hearth-text transition"
            >
              <span className="flex items-center gap-2.5">
                <Bookmark className="w-4 h-4 text-[#ff9f0a]" />
                Saved Bookmarks
              </span>
              {starredMessageIds.length > 0 && (
                <span className="text-[11px] text-hearth-muted font-mono">
                  {starredMessageIds.length}
                </span>
              )}
            </button>

            <div className="px-2 pt-2 text-[11px] font-semibold uppercase tracking-wider text-hearth-muted flex items-center justify-between">
              <span>Chats &amp; Groups</span>
              <button
                type="button"
                onClick={() => openModal('create-group-dm')}
                title="New Group Chat"
                className="p-0.5 rounded hover:bg-hearth-hover text-hearth-muted hover:text-hearth-text"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-0.5">
              {myDms.map((thread) => {
                const isGroup = Boolean(thread.name || thread.participantIds.length > 2);
                const peerId = !isGroup
                  ? thread.participantIds.find((id) => id !== currentUserId)
                  : undefined;
                if (peerId && blockedUserIds.includes(peerId)) return null;
                const peer = peerId ? users[peerId] : undefined;
                const isActive = activeDmThreadId === thread.id;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => onSelectDm(thread.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl transition ${
                      isActive
                        ? 'bg-hearth-active text-hearth-text'
                        : 'text-hearth-muted hover:bg-hearth-hover hover:text-hearth-text'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isGroup ? (
                        <div className="w-8 h-8 rounded-full bg-hearth-accentSoft text-hearth-accent flex items-center justify-center shrink-0 text-sm">
                          {thread.iconEmoji || <Users className="w-4 h-4" />}
                        </div>
                      ) : (
                        <Avatar user={peer} size="sm" showStatus />
                      )}
                      <div className="min-w-0 text-left">
                        <div className="text-sm font-medium truncate">
                          {thread.name || peer?.displayName || 'Private Chat'}
                        </div>
                        <div className="text-[11px] text-hearth-muted truncate">
                          {isGroup ? `${thread.participantIds.length} members` : peer?.customStatus || `@${peer?.username}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {thread.disappearingSeconds && thread.disappearingSeconds > 0 ? (
                        <Clock className="w-3 h-3 text-[#ff9f0a]" />
                      ) : null}
                      {!isGroup && thread.e2eeEnabled && (
                        <Lock className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {voiceBarSlot}

      {/* User Status Footer */}
      {currentUser && (
        <div className="p-2.5 border-t border-hearth-border bg-hearth-rail/60 relative shrink-0">
          {statusMenuOpen && (
            <div className="absolute bottom-full left-2 right-2 mb-2 p-1.5 rounded-xl bg-hearth-elevated border border-hearth-border shadow-2xl z-30 animate-fade-in">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    updateMyProfile({ status: opt.id });
                    setStatusMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition ${
                    currentUser.status === opt.id
                      ? 'bg-hearth-active text-hearth-text font-medium'
                      : 'text-hearth-muted hover:bg-hearth-hover hover:text-hearth-text'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setStatusMenuOpen((v) => !v)}
              className="flex items-center gap-2 min-w-0 flex-1 p-1 rounded-lg hover:bg-hearth-hover transition text-left"
              title="Change status"
            >
              <Avatar user={currentUser} size="sm" showStatus />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{currentUser.displayName}</div>
                <div className="text-[11px] text-hearth-muted truncate">
                  {currentUser.customStatus || `@${currentUser.username}`}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMuted(!muted);
                  webrtcManager.broadcastMyState();
                }}
                title={muted ? 'Unmute' : 'Mute'}
                className={`p-1.5 rounded-lg apple-press ${
                  muted ? 'bg-red-500/15 text-red-400' : 'text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
                }`}
              >
                {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeafened(!deafened);
                  webrtcManager.broadcastMyState();
                }}
                title={deafened ? 'Undeafen' : 'Deafen'}
                className={`p-1.5 rounded-lg apple-press ${
                  deafened ? 'bg-red-500/15 text-red-400' : 'text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
                }`}
              >
                {deafened ? <VolumeX className="w-4 h-4" /> : <Headphones className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => openModal('user-settings')}
                title="Studio & Settings"
                className="p-1.5 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover apple-press"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
