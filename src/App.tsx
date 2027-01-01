import React, { useEffect, useRef } from 'react';
import { Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { registerSignalHandler, useAppStore } from './store/useAppStore';
import { useUIStore } from './store/useUIStore';
import { useVoiceStore } from './store/useVoiceStore';
import { ServerRail } from './components/layout/ServerRail';
import { ChannelSidebar } from './components/layout/ChannelSidebar';
import { MemberDrawer } from './components/layout/MemberDrawer';
import { MobileNav } from './components/layout/MobileNav';
import { ChatStage } from './components/chat/ChatStage';
import { ForumStage } from './components/chat/ForumStage';
import { DmHomeView } from './components/chat/DmHomeView';
import { VoiceStage } from './components/voice/VoiceStage';
import { VoiceControlBar } from './components/voice/VoiceControlBar';
import { AuthOnboarding } from './components/auth/AuthOnboarding';
import { CreateJoinServerModal } from './components/modals/CreateJoinServerModal';
import { CreateChannelModal } from './components/modals/CreateChannelModal';
import { UserSettingsModal } from './components/modals/UserSettingsModal';
import { ConnectLiveModal } from './components/modals/ConnectLiveModal';
import { ServerSettingsModal } from './components/modals/ServerSettingsModal';
import { ProfilePopover } from './components/modals/ProfilePopover';
import { QuickSwitcherModal } from './components/modals/QuickSwitcherModal';
import { CreateGroupDmModal } from './components/modals/CreateGroupDmModal';
import { ForwardMessageModal } from './components/modals/ForwardMessageModal';
import { StarredMessagesModal } from './components/modals/StarredMessagesModal';
import { ExternalLinkModal } from './components/safety/ExternalLinkModal';
import { SafetyCenterModal } from './components/safety/SafetyCenterModal';
import { ServerSafetyModal } from './components/safety/ServerSafetyModal';
import { E2EEVerifyModal } from './components/safety/E2EEVerifyModal';
import { ReportModal } from './components/safety/ReportModal';
import { webrtcManager } from './services/webrtcManager';
import { playSoundboardClip } from './services/soundboardEngine';
import { hasSupabaseConfig } from './services/supabaseClient';
import { SupabaseAdapter } from './services/supabaseAdapter';
import { LocalDemoAdapter } from './services/localDemoAdapter';
import type { SoundboardClip } from './types';

function InviteRouteHandler() {
  const { code } = useParams();
  const navigate = useNavigate();
  const joinServerByInvite = useAppStore((s) => s.joinServerByInvite);
  const initialized = useAppStore((s) => s.initialized);
  const channels = useAppStore((s) => s.channels);
  const showToast = useUIStore((s) => s.showToast);

  useEffect(() => {
    if (!initialized || !code) return;
    (async () => {
      const res = await joinServerByInvite(code);
      if (res.ok && res.serverId) {
        showToast(`Joined via invite ${code}!`, 'success');
        const firstText = channels.find((c) => c.serverId === res.serverId && c.type === 'text');
        navigate(firstText ? `/channels/${res.serverId}/${firstText.id}` : '/home', { replace: true });
      } else {
        showToast(res.error || 'Invite invalid.', 'danger');
        navigate('/home', { replace: true });
      }
    })();
  }, [initialized, code, joinServerByInvite, channels, navigate, showToast]);

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-hearth-stage text-hearth-muted text-sm">
      Joining server...
    </div>
  );
}

function DefaultRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate('/home', { replace: true });
  }, [navigate]);

  return null;
}

function WorkspaceShell() {
  const { serverId, channelId, threadId } = useParams();
  const navigate = useNavigate();

  const servers = useAppStore((s) => s.servers);
  const channels = useAppStore((s) => s.channels);
  const dmThreads = useAppStore((s) => s.dmThreads);
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const markChannelRead = useAppStore((s) => s.markChannelRead);

  const showMemberDrawer = useUIStore((s) => s.showMemberDrawer);
  const mobileDrawer = useUIStore((s) => s.mobileDrawer);
  const setMobileDrawer = useUIStore((s) => s.setMobileDrawer);
  const activeModal = useUIStore((s) => s.activeModal);
  const toastMessage = useUIStore((s) => s.toastMessage);

  const touchStartX = useRef<number | null>(null);

  const activeServer = serverId ? servers.find((s) => s.id === serverId) : undefined;
  const activeChannel = channelId ? channels.find((c) => c.id === channelId) : undefined;
  const activeDmThread = threadId ? dmThreads.find((t) => t.id === threadId) : undefined;

  useEffect(() => {
    if (channelId) markChannelRead(channelId);
  }, [channelId, markChannelRead]);

  const dmPeerId =
    activeDmThread && activeDmThread.participantIds.length === 2
      ? activeDmThread.participantIds.find((id) => id !== currentUserId)
      : undefined;
  const dmPeer = dmPeerId ? users[dmPeerId] : undefined;

  const handleSelectServer = (srvId: string) => {
    const latestChannels = useAppStore.getState().channels;
    const firstText =
      latestChannels.find((c) => c.serverId === srvId && c.name === 'general') ||
      latestChannels.find((c) => c.serverId === srvId && c.type === 'text');
    const firstAny = latestChannels.find((c) => c.serverId === srvId);
    const target = firstText || firstAny;
    setMobileDrawer('none');
    if (target) navigate(`/channels/${srvId}/${target.id}`);
    else navigate(`/channels/${srvId}`);
  };

  useEffect(() => {
    if (activeServer && !activeChannel) {
      const target =
        channels.find((c) => c.serverId === activeServer.id && c.name === 'general') ||
        channels.find((c) => c.serverId === activeServer.id && c.type === 'text') ||
        channels.find((c) => c.serverId === activeServer.id);
      if (target) {
        navigate(`/channels/${activeServer.id}/${target.id}`, { replace: true });
      }
    }
  }, [activeServer, activeChannel, channels, navigate]);

  const handleSelectChannel = (srvId: string, chId: string) => {
    setMobileDrawer('none');
    navigate(`/channels/${srvId}/${chId}`);
  };

  const handleJoinVoice = (srvId: string, chId: string) => {
    setMobileDrawer('none');
    navigate(`/channels/${srvId}/${chId}`);
    webrtcManager.joinVoice(srvId, chId);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 65) return;
    if (delta > 0) setMobileDrawer(mobileDrawer === 'right' ? 'none' : 'left');
    else setMobileDrawer(mobileDrawer === 'left' ? 'none' : 'right');
  };

  const mobileTitle = activeChannel
    ? `${activeChannel.type === 'voice' ? '🔊 ' : '#'}${activeChannel.name}`
    : activeDmThread
    ? activeDmThread.name || dmPeer?.displayName || 'Private Chat'
    : 'Friends & Chats';

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="urchat-app-shell flex flex-col bg-hearth-stage text-hearth-text overflow-hidden"
    >
      <MobileNav title={mobileTitle} subtitle={activeServer?.name || 'UrChat'} />

      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {mobileDrawer !== 'none' && (
          <div onClick={() => setMobileDrawer('none')} className="xl:hidden fixed inset-0 bg-black/60 backdrop-blur-[2px] z-30" />
        )}

        {/* Left: Community Rail + Sidebar (permanently docked on tablets & desktops md+) */}
        <div
          className={`flex h-full max-w-[90vw] md:max-w-none z-40 transition-transform duration-200 md:static md:translate-x-0 md:visible md:pointer-events-auto fixed inset-y-0 left-0 ${
            mobileDrawer === 'left'
              ? 'translate-x-0 visible pointer-events-auto'
              : '-translate-x-full invisible pointer-events-none'
          }`}
        >
          <ServerRail
            activeServerId={activeServer?.id ?? null}
            onSelectHome={() => {
              setMobileDrawer('none');
              navigate('/home');
            }}
            onSelectServer={handleSelectServer}
          />
          <ChannelSidebar
            activeServerId={activeServer?.id ?? null}
            activeChannelId={activeChannel?.id ?? null}
            activeDmThreadId={activeDmThread?.id ?? null}
            onSelectChannel={handleSelectChannel}
            onJoinVoice={handleJoinVoice}
            voiceBarSlot={<VoiceControlBar onFocusVoiceStage={handleSelectChannel} />}
            onSelectDm={(tId) => {
              setMobileDrawer('none');
              navigate(`/dm/${tId}`);
            }}
            onSelectDmHome={() => {
              setMobileDrawer('none');
              navigate('/home');
            }}
          />
        </div>

        {/* Center Main Stage */}
        <main className="flex-1 flex min-w-0 min-h-0">
          {activeChannel && activeServer ? (
            activeChannel.type === 'voice' ? (
              <VoiceStage server={activeServer} channel={activeChannel} />
            ) : activeChannel.type === 'forum' ? (
              <ForumStage server={activeServer} channel={activeChannel} />
            ) : (
              <ChatStage server={activeServer} channel={activeChannel} />
            )
          ) : activeDmThread ? (
            <ChatStage dmThread={activeDmThread} />
          ) : (
            <DmHomeView onOpenDm={(tId) => navigate(`/dm/${tId}`)} />
          )}
        </main>

        {/* Right: Member & Safety Drawer (docked on xl+, slide-over on smaller screens) */}
        <div
          className={`h-full max-w-[85vw] xl:max-w-none z-40 transition-transform duration-200 xl:static xl:translate-x-0 fixed inset-y-0 right-0 ${
            mobileDrawer === 'right'
              ? 'translate-x-0 flex'
              : showMemberDrawer
              ? 'hidden xl:flex'
              : 'hidden'
          }`}
        >
          <MemberDrawer activeServerId={activeServer?.id ?? null} />
        </div>
      </div>

      {/* Essential Modals */}
      {activeModal === 'create-join-server' && <CreateJoinServerModal onServerEntered={handleSelectServer} />}
      {activeModal === 'create-channel' && activeServer && (
        <CreateChannelModal
          serverId={activeServer.id}
          onCreated={(chId, type) =>
            type === 'voice'
              ? handleJoinVoice(activeServer.id, chId)
              : handleSelectChannel(activeServer.id, chId)
          }
        />
      )}
      {activeModal === 'server-settings' && activeServer && <ServerSettingsModal server={activeServer} />}
      {activeModal === 'server-safety' && activeServer && <ServerSafetyModal server={activeServer} />}
      {activeModal === 'quick-switcher' && (
        <QuickSwitcherModal onSelectChannel={handleSelectChannel} onSelectDm={(tId) => navigate(`/dm/${tId}`)} />
      )}
      {activeModal === 'create-group-dm' && <CreateGroupDmModal onCreated={(tId) => navigate(`/dm/${tId}`)} />}
      {activeModal === 'starred-messages' && <StarredMessagesModal />}
      {activeModal === 'user-settings' && <UserSettingsModal />}
      {activeModal === 'safety-center' && <SafetyCenterModal />}
      {activeModal === 'connect-live' && <ConnectLiveModal />}
      {activeModal === 'e2ee-verify' && activeDmThread && <E2EEVerifyModal thread={activeDmThread} />}

      <ForwardMessageModal />
      <ProfilePopover activeServer={activeServer} onOpenDm={(tId) => navigate(`/dm/${tId}`)} />
      <ExternalLinkModal />
      <ReportModal />

      {toastMessage && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full border text-xs font-medium shadow-apple apple-glass pointer-events-none animate-fade-in ${
            toastMessage.tone === 'danger'
              ? 'border-red-500/40 text-red-300'
              : toastMessage.tone === 'success'
              ? 'border-[#30d158]/40 text-[#30d158]'
              : 'border-hearth-border text-hearth-text'
          }`}
        >
          {toastMessage.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const bootWithAdapter = useAppStore((s) => s.bootWithAdapter);
  const initialized = useAppStore((s) => s.initialized);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const hydrateTheme = useUIStore((s) => s.hydrateTheme);
  const activeModal = useUIStore((s) => s.activeModal);
  const toastMessage = useUIStore((s) => s.toastMessage);

  useEffect(() => {
    hydrateTheme();
    webrtcManager.init();
    const adapter = hasSupabaseConfig() ? new SupabaseAdapter() : new LocalDemoAdapter();
    bootWithAdapter(adapter);

    const unsubSoundboard = registerSignalHandler((packet) => {
      if (packet.type !== 'soundboard:play' || !packet.payload) return;
      const ui = useUIStore.getState();
      const vs = useVoiceStore.getState();
      if (!ui.soundEffectsEnabled || vs.deafened) return;
      if (vs.activeVoiceChannelId && packet.channelId === vs.activeVoiceChannelId) {
        playSoundboardClip(packet.payload as SoundboardClip);
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const ui = useUIStore.getState();
        if (ui.pendingExternalUrl) {
          ui.setPendingExternalUrl(null);
          return;
        }
        if (ui.reportDraft) {
          ui.setReportDraft(null);
          return;
        }
        if (ui.forwardDraft) {
          ui.setForwardDraft(null);
          return;
        }
        if (ui.profilePopoverUserId) {
          ui.setProfilePopoverUserId(null);
          return;
        }
        if (ui.activeModal) {
          ui.closeModal();
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const ui = useUIStore.getState();
        if (ui.activeModal === 'quick-switcher') ui.closeModal();
        else ui.openModal('quick-switcher');
        return;
      }

      const vs = useVoiceStore.getState();
      if (!vs.pttEnabled || !vs.activeVoiceChannelId || e.code !== vs.pttKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!vs.pttActive) {
        vs.setPttActive(true);
        webrtcManager.broadcastMyState();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const vs = useVoiceStore.getState();
      if (!vs.pttEnabled || e.code !== vs.pttKey) return;
      if (vs.pttActive) {
        vs.setPttActive(false);
        webrtcManager.broadcastMyState();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      unsubSoundboard();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      webrtcManager.destroy();
    };
  }, [hydrateTheme, bootWithAdapter]);

  if (!initialized) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-hearth-stage text-hearth-text gap-3">
        <div className="w-12 h-12 rounded-[16px] bg-gradient-to-br from-[#38bdf8] via-[#0a84ff] to-[#5e5ce6] flex items-center justify-center text-white text-xl shadow-glow animate-pulse">
          💬
        </div>
        <div className="text-sm font-semibold tracking-[-0.01em]">Starting UrChat...</div>
      </div>
    );
  }

  if (!currentUserId) {
    return (
      <>
        <AuthOnboarding />
        {activeModal === 'connect-live' && <ConnectLiveModal />}
        {toastMessage && (
          <div
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full border text-xs font-medium shadow-apple apple-glass animate-fade-in ${
              toastMessage.tone === 'danger'
                ? 'border-red-500/40 text-red-300'
                : toastMessage.tone === 'success'
                ? 'border-[#30d158]/40 text-[#30d158]'
                : 'border-hearth-border text-hearth-text'
            }`}
          >
            {toastMessage.text}
          </div>
        )}
      </>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<DefaultRedirect />} />
      <Route path="/home" element={<WorkspaceShell />} />
      <Route path="/dm/:threadId" element={<WorkspaceShell />} />
      <Route path="/channels/:serverId" element={<WorkspaceShell />} />
      <Route path="/channels/:serverId/:channelId" element={<WorkspaceShell />} />
      <Route path="/invite/:code" element={<InviteRouteHandler />} />
      <Route path="*" element={<DefaultRedirect />} />
    </Routes>
  );
}
