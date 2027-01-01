import React from 'react';
import { Cloud, MessageCircle, Plus, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';

interface ServerRailProps {
  activeServerId: string | null;
  onSelectHome: () => void;
  onSelectServer: (serverId: string) => void;
}

export const ServerRail: React.FC<ServerRailProps> = ({
  activeServerId,
  onSelectHome,
  onSelectServer,
}) => {
  const servers = useAppStore((s) => s.servers);
  const channels = useAppStore((s) => s.channels);
  const members = useAppStore((s) => s.members);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const mode = useAppStore((s) => s.mode);
  const openModal = useUIStore((s) => s.openModal);

  const visibleServers = servers.filter((srv) =>
    members.some((m) => m.serverId === srv.id && m.userId === currentUserId)
  );

  return (
    <nav
      aria-label="Communities"
      className="w-[58px] sm:w-[62px] xl:w-[68px] shrink-0 bg-hearth-rail border-r border-hearth-border flex flex-col items-center py-2.5 sm:py-3 gap-2 sm:gap-2.5 select-none overflow-y-auto safe-top safe-bottom"
    >
      {/* Home & DMs */}
      <div className="relative group">
        <span
          className={`absolute -left-3 top-1/2 -translate-y-1/2 w-1 rounded-r-full bg-hearth-accent transition-all ${
            activeServerId === null ? 'h-9' : 'h-0 group-hover:h-4'
          }`}
        />
        <button
          type="button"
          onClick={onSelectHome}
          title="Friends & Chats"
          className={`w-11 h-11 rounded-[14px] flex items-center justify-center apple-press ${
            activeServerId === null
              ? 'bg-hearth-accent text-white shadow-glow'
              : 'bg-hearth-elevated border border-hearth-border text-hearth-text hover:bg-hearth-accent hover:text-white hover:border-transparent'
          }`}
        >
          <MessageCircle className="w-5 h-5" />
        </button>
      </div>

      <div className="w-7 h-px bg-hearth-border my-0.5" />

      {/* Servers */}
      <div className="flex flex-col items-center gap-2.5 flex-1">
        {visibleServers.map((srv) => {
          const isActive = activeServerId === srv.id;
          const srvChannels = channels.filter((c) => c.serverId === srv.id);
          const unread = srvChannels.reduce((acc, ch) => acc + (ch.unreadCount || 0), 0);
          const isImageIcon = srv.iconUrl.startsWith('http') || srv.iconUrl.startsWith('data:');

          return (
            <div key={srv.id} className="relative group">
              <span
                className={`absolute -left-3 top-1/2 -translate-y-1/2 w-1 rounded-r-full transition-all ${
                  isActive
                    ? 'h-9 bg-hearth-accent'
                    : unread > 0
                    ? 'h-2.5 bg-hearth-text group-hover:h-5'
                    : 'h-0 bg-hearth-text group-hover:h-4'
                }`}
              />
              <button
                type="button"
                onClick={() => onSelectServer(srv.id)}
                title={srv.name}
                className={`w-11 h-11 rounded-[14px] flex items-center justify-center text-lg font-semibold overflow-hidden apple-press border ${
                  isActive
                    ? 'border-hearth-accent shadow-glow bg-hearth-elevated ring-2 ring-hearth-accent/30'
                    : 'border-hearth-border bg-hearth-elevated hover:border-hearth-accent/50'
                }`}
              >
                {isImageIcon ? (
                  <img src={srv.iconUrl} alt={srv.name} className="w-full h-full object-cover" />
                ) : (
                  <span>{srv.iconUrl || srv.name[0]?.toUpperCase()}</span>
                )}
              </button>

              {srv.raidLockdown && (
                <span
                  title="Shield Lock Active"
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-hearth-rail"
                >
                  !
                </span>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => openModal('create-join-server')}
          title="Create or Join Community"
          className="w-11 h-11 rounded-[14px] bg-hearth-elevated border border-dashed border-hearth-border hover:border-hearth-accent hover:text-hearth-accent text-hearth-muted flex items-center justify-center apple-press"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Safety & Cloud */}
      <div className="flex flex-col items-center gap-2 pt-2.5 border-t border-hearth-border w-full">
        <button
          type="button"
          onClick={() => openModal('safety-center')}
          title="Safety Settings"
          className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 flex items-center justify-center transition"
        >
          <ShieldCheck className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => openModal('connect-live')}
          title={mode === 'supabase' ? 'Connected to Supabase Cloud' : 'Connect Live Cloud Server'}
          className={`w-11 h-11 rounded-xl flex items-center justify-center transition relative ${
            mode === 'supabase'
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-hearth-elevated text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
          }`}
        >
          <Cloud className="w-5 h-5" />
          <span
            className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
              mode === 'supabase' ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
        </button>
      </div>
    </nav>
  );
};
