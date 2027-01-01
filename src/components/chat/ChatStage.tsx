import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Clock,
  Hash,
  KeyRound,
  Lock,
  LockOpen,
  Pin,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { Channel, DmThread, Message, Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { MessageList } from './MessageList';
import { MessageComposer } from './MessageComposer';
import { SearchDrawer } from './SearchDrawer';
import { PinsDrawer } from './PinsDrawer';
import { ThreadDrawer } from './ThreadDrawer';
import { Avatar } from '../common/Avatar';
import { formatRelativeTime } from '../../utils/format';

interface ChatStageProps {
  server?: Server;
  channel?: Channel;
  dmThread?: DmThread;
}

const DISAPPEARING_PRESETS = [
  { seconds: 0, label: 'Off' },
  { seconds: 30, label: '30s' },
  { seconds: 86400, label: '24h' },
  { seconds: 604800, label: '7d' },
];

export const ChatStage: React.FC<ChatStageProps> = ({ server, channel, dmThread }) => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const messagesByChannel = useAppStore((s) => s.messagesByChannel);
  const dmMessagesByThread = useAppStore((s) => s.dmMessagesByThread);
  const typingByChannel = useAppStore((s) => s.typingByChannel);
  const toggleDmE2EE = useAppStore((s) => s.toggleDmE2EE);
  const setDmDisappearing = useAppStore((s) => s.setDmDisappearing);
  const markMessagesRead = useAppStore((s) => s.markMessagesRead);

  const showPinsDrawer = useUIStore((s) => s.showPinsDrawer);
  const showSearchDrawer = useUIStore((s) => s.showSearchDrawer);
  const activeThreadId = useUIStore((s) => s.activeThreadId);
  const wallpaper = useUIStore((s) => s.wallpaper);
  const customWallpaperUrl = useUIStore((s) => s.customWallpaperUrl);
  const setShowPinsDrawer = useUIStore((s) => s.setShowPinsDrawer);
  const setShowSearchDrawer = useUIStore((s) => s.setShowSearchDrawer);
  const setActiveThreadId = useUIStore((s) => s.setActiveThreadId);
  const toggleMemberDrawer = useUIStore((s) => s.toggleMemberDrawer);
  const showMemberDrawer = useUIStore((s) => s.showMemberDrawer);
  const mobileDrawer = useUIStore((s) => s.mobileDrawer);
  const setMobileDrawer = useUIStore((s) => s.setMobileDrawer);
  const openModal = useUIStore((s) => s.openModal);
  const showToast = useUIStore((s) => s.showToast);

  const [replyTo, setReplyTo] = useState<Message | null>(null);

  const isDm = Boolean(dmThread);
  const isGroupDm = Boolean(dmThread && (dmThread.name || dmThread.participantIds.length > 2));
  const channelId = dmThread?.id || channel?.id || '';
  const messages = isDm
    ? dmMessagesByThread[channelId] ?? []
    : messagesByChannel[channelId] ?? [];

  const dmPeerId = !isGroupDm ? dmThread?.participantIds.find((id) => id !== currentUserId) : undefined;
  const dmPeer = dmPeerId ? users[dmPeerId] : undefined;

  // Mark incoming messages as read for live WhatsApp Read Receipts
  useEffect(() => {
    if (!channelId || !currentUserId || !isDm) return;
    const hasUnread = messages.some(
      (m) => m.authorId !== currentUserId && !(m.readByIds ?? []).includes(currentUserId)
    );
    if (hasUnread) {
      markMessagesRead(channelId, true);
    }
  }, [channelId, messages.length, currentUserId, isDm, markMessagesRead]);

  const typingUserIds = (typingByChannel[channelId] ?? []).filter((id) => id !== currentUserId);
  const typingNames = typingUserIds.map((id) => users[id]?.displayName || 'Someone');
  const customEmojis = server?.emojis ?? [];

  const currentDisappearing = dmThread?.disappearingSeconds ?? 0;
  const disappearingLabel =
    DISAPPEARING_PRESETS.find((p) => p.seconds === currentDisappearing)?.label ??
    `${currentDisappearing}s`;

  const cycleDisappearing = async () => {
    if (!dmThread) return;
    const idx = DISAPPEARING_PRESETS.findIndex((p) => p.seconds === currentDisappearing);
    const next = DISAPPEARING_PRESETS[(idx + 1) % DISAPPEARING_PRESETS.length];
    await setDmDisappearing(dmThread.id, next.seconds);
    showToast(
      next.seconds > 0
        ? `Vanish Timer set to ${next.label}.`
        : 'Vanish Timer turned off.',
      'info'
    );
  };

  if (!channel && !dmThread) {
    return (
      <div className="flex-1 flex items-center justify-center text-hearth-muted text-sm">
        Select a channel or chat to start messaging.
      </div>
    );
  }

  const wallpaperClass =
    wallpaper === 'aurora'
      ? 'urchat-wallpaper-aurora'
      : wallpaper === 'dots'
      ? 'urchat-wallpaper-dots'
      : wallpaper === 'waves'
      ? 'urchat-wallpaper-waves'
      : wallpaper === 'mesh'
      ? 'urchat-wallpaper-mesh'
      : '';

  return (
    <div
      className={`flex-1 flex min-w-0 h-full bg-hearth-stage relative ${wallpaperClass}`}
      style={
        wallpaper === 'custom' && customWallpaperUrl
          ? {
              backgroundImage: `url(${customWallpaperUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : undefined
      }
    >
      {wallpaper === 'custom' && customWallpaperUrl && (
        <div className="pointer-events-none absolute inset-0 bg-hearth-stage/60 backdrop-blur-[2px]" />
      )}
      <div className="flex-1 flex flex-col min-w-0 h-full relative z-10">
        {/* Clean Apple Vibrancy Header */}
        <header className="h-14 px-3 sm:px-5 border-b border-hearth-border apple-header flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {isDm ? (
              <>
                {isGroupDm ? (
                  <div className="w-8 h-8 rounded-full bg-hearth-accentSoft text-hearth-accent flex items-center justify-center shrink-0 text-base">
                    {dmThread?.iconEmoji || <Users className="w-4 h-4" />}
                  </div>
                ) : (
                  <Avatar user={dmPeer} size="sm" showStatus />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-[15px] tracking-[-0.015em] truncate flex items-center gap-2">
                    <span>{dmThread?.name || dmPeer?.displayName || 'Private Chat'}</span>
                    {!isGroupDm && dmThread?.e2eeEnabled && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-semibold">
                        <Lock className="w-3 h-3" />
                        E2EE
                      </span>
                    )}
                    {currentDisappearing > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ff9f0a]/15 text-[#ff9f0a] text-[10px] font-semibold">
                        <Clock className="w-2.5 h-2.5" />
                        {disappearingLabel}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-hearth-muted truncate">
                    {isGroupDm
                      ? `${dmThread?.participantIds.length} members`
                      : dmPeer?.status === 'online'
                      ? 'Online'
                      : dmPeer?.lastSeenAt
                      ? `Last seen ${formatRelativeTime(dmPeer.lastSeenAt)}`
                      : `@${dmPeer?.username}`}
                  </div>
                </div>
              </>
            ) : (
              <>
                <Hash className="w-5 h-5 text-hearth-muted shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-[15px] tracking-[-0.015em] truncate flex items-center gap-2">
                    <span>{channel?.name}</span>
                    {channel && channel.slowmodeSeconds > 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-medium">
                        Cooldown {channel.slowmodeSeconds}s
                      </span>
                    )}
                  </div>
                  {channel?.topic && (
                    <div className="text-[11px] text-hearth-muted truncate">{channel.topic}</div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Essential Controls */}
          <div className="flex items-center gap-1 shrink-0">
            {isDm && dmThread && (
              <button
                type="button"
                onClick={cycleDisappearing}
                title="Vanish Timer (click to cycle Off / 30s / 24h / 7d)"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium apple-press ${
                  currentDisappearing > 0
                    ? 'bg-[#ff9f0a]/15 text-[#ff9f0a] hover:bg-[#ff9f0a]/25'
                    : 'bg-hearth-elevated text-hearth-muted hover:text-hearth-text'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {currentDisappearing > 0 ? disappearingLabel : 'Vanish'}
                </span>
              </button>
            )}

            {isDm && !isGroupDm && dmThread && (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    const next = !dmThread.e2eeEnabled;
                    await toggleDmE2EE(dmThread.id, next);
                    showToast(
                      next ? 'End-to-End Encryption turned ON.' : 'End-to-End Encryption turned OFF.',
                      next ? 'success' : 'info'
                    );
                  }}
                  title={dmThread.e2eeEnabled ? 'Disable E2EE' : 'Enable E2EE'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    dmThread.e2eeEnabled
                      ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                      : 'bg-hearth-elevated text-hearth-muted hover:text-hearth-text'
                  }`}
                >
                  {dmThread.e2eeEnabled ? <Lock className="w-3.5 h-3.5" /> : <LockOpen className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">E2EE</span>
                </button>
                <button
                  type="button"
                  onClick={() => openModal('e2ee-verify')}
                  title="Verify Safety Number"
                  className="p-2 rounded-lg text-hearth-muted hover:text-emerald-400 hover:bg-hearth-hover transition"
                >
                  <KeyRound className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => openModal('starred-messages')}
              title="Saved Bookmarks"
              aria-label="Saved Bookmarks"
              className="p-2 rounded-lg text-hearth-muted hover:text-[#ff9f0a] hover:bg-hearth-hover transition"
            >
              <Bookmark className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowPinsDrawer(!showPinsDrawer)}
              title="Pinned Messages"
              className={`p-2 rounded-lg transition ${
                showPinsDrawer
                  ? 'bg-hearth-active text-amber-400'
                  : 'text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              <Pin className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowSearchDrawer(!showSearchDrawer)}
              title="Search Messages"
              className={`p-2 rounded-lg transition ${
                showSearchDrawer
                  ? 'bg-hearth-active text-hearth-accent'
                  : 'text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>

            {!isDm && (
              <>
                <button
                  type="button"
                  onClick={() => setMobileDrawer(mobileDrawer === 'right' ? 'none' : 'right')}
                  title="Toggle Members"
                  aria-label="Toggle Members"
                  className={`hidden md:flex xl:hidden p-2 rounded-lg transition ${
                    mobileDrawer === 'right'
                      ? 'bg-hearth-active text-hearth-text'
                      : 'text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
                  }`}
                >
                  <Users className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleMemberDrawer}
                  title="Toggle Members"
                  aria-label="Toggle Members"
                  className={`hidden xl:flex p-2 rounded-lg transition ${
                    showMemberDrawer
                      ? 'bg-hearth-active text-hearth-text'
                      : 'text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
                  }`}
                >
                  <Users className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {server?.raidLockdown && (
          <div className="px-4 py-2 bg-red-500/15 border-b border-red-500/30 text-red-300 text-xs flex items-center gap-2 shrink-0">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              <strong>Shield Lock Active:</strong> Invites are paused and a 15-second cooldown is enabled.
            </span>
          </div>
        )}

        <MessageList
          channelId={channelId}
          server={server}
          isDm={isDm}
          isGroupDm={isGroupDm}
          dmPeerPublicKeyJwk={dmPeer?.publicKeyJwk}
          messages={messages}
          customEmojis={customEmojis}
          onReply={(m) => setReplyTo(m)}
        />

        <div className="h-5 px-5 flex items-center text-[11px] text-hearth-muted shrink-0">
          {typingNames.length > 0 && (
            <span className="flex items-center gap-1.5 animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-hearth-accent" />
              {typingNames.join(', ')} {typingNames.length === 1 ? 'is' : 'are'} typing...
            </span>
          )}
        </div>

        <MessageComposer
          channelId={channelId}
          channel={channel}
          server={server}
          isDm={isDm}
          e2eeActive={Boolean(!isGroupDm && dmThread?.e2eeEnabled)}
          placeholder={
            isDm
              ? `Message ${dmThread?.name || dmPeer?.displayName || 'friend'}...`
              : `Message #${channel?.name || 'channel'}...`
          }
          customEmojis={customEmojis}
          replyTo={replyTo}
          onClearReply={() => setReplyTo(null)}
        />
      </div>

      {showSearchDrawer && <SearchDrawer messages={messages} onClose={() => setShowSearchDrawer(false)} />}
      {showPinsDrawer && (
        <PinsDrawer
          channelId={channelId}
          serverId={server?.id}
          isDm={isDm}
          messages={messages}
          onClose={() => setShowPinsDrawer(false)}
        />
      )}
      {activeThreadId && (
        <ThreadDrawer threadId={activeThreadId} server={server} onClose={() => setActiveThreadId(null)} />
      )}
    </div>
  );
};
