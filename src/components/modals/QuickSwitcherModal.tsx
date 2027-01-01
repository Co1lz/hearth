import React, { useMemo, useState } from 'react';
import { Hash, MessageSquare, Search, ShieldCheck, Volume2, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';

interface QuickSwitcherModalProps {
  onSelectChannel: (serverId: string, channelId: string) => void;
  onSelectDm: (threadId: string) => void;
}

interface SwitchItem {
  id: string;
  label: string;
  sublabel: string;
  kind: string;
  icon: React.ReactNode;
  run: () => void;
}

export const QuickSwitcherModal: React.FC<QuickSwitcherModalProps> = ({
  onSelectChannel,
  onSelectDm,
}) => {
  const servers = useAppStore((s) => s.servers);
  const channels = useAppStore((s) => s.channels);
  const dmThreads = useAppStore((s) => s.dmThreads);
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const closeModal = useUIStore((s) => s.closeModal);
  const openModal = useUIStore((s) => s.openModal);

  const [query, setQuery] = useState('');

  const items = useMemo<SwitchItem[]>(() => {
    const out: SwitchItem[] = [];

    for (const ch of channels) {
      const srv = servers.find((s) => s.id === ch.serverId);
      if (!srv) continue;
      out.push({
        id: `ch_${ch.id}`,
        label: ch.name,
        sublabel: srv.name,
        kind: ch.type,
        icon:
          ch.type === 'voice' ? (
            <Volume2 className="w-4 h-4 text-emerald-400" />
          ) : ch.type === 'forum' ? (
            <MessageSquare className="w-4 h-4 text-hearth-accent" />
          ) : (
            <Hash className="w-4 h-4 text-hearth-muted" />
          ),
        run: () => {
          closeModal();
          onSelectChannel(srv.id, ch.id);
        },
      });
    }

    for (const dm of dmThreads) {
      const others = dm.participantIds
        .filter((id) => id !== currentUserId)
        .map((id) => users[id]?.displayName || id);
      out.push({
        id: `dm_${dm.id}`,
        label: dm.name || others.join(', ') || 'Private Chat',
        sublabel: dm.name ? 'Group Chat' : dm.e2eeEnabled ? 'Encrypted Chat' : 'Private Chat',
        kind: 'Chat',
        icon: <MessageSquare className="w-4 h-4 text-emerald-400" />,
        run: () => {
          closeModal();
          onSelectDm(dm.id);
        },
      });
    }

    out.push({
      id: 'act_safety',
      label: 'Safety Settings',
      sublabel: 'DM privacy, Phishing shield & Media blur',
      kind: 'Settings',
      icon: <ShieldCheck className="w-4 h-4 text-emerald-400" />,
      run: () => openModal('safety-center'),
    });

    const q = query.trim().toLowerCase();
    if (!q) return out.slice(0, 10);
    return out.filter(
      (i) => i.label.toLowerCase().includes(q) || i.sublabel.toLowerCase().includes(q)
    );
  }, [channels, servers, dmThreads, currentUserId, users, query, closeModal, onSelectChannel, onSelectDm, openModal]);

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-start justify-center pt-20 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-modal overflow-hidden animate-fade-in"
      >
        <div className="px-4 py-3 border-b border-hearth-border flex items-center gap-2.5">
          <Search className="w-4 h-4 text-hearth-accent shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            placeholder="Quick Jump to a channel, chat, or setting..."
            onKeyDown={(e) => {
              if (e.key === 'Escape') closeModal();
              if (e.key === 'Enter' && items[0]) items[0].run();
            }}
            className="flex-1 bg-transparent text-sm text-hearth-text focus:outline-none"
          />
          <button type="button" onClick={closeModal} aria-label="Close Quick Jump" className="text-hearth-muted hover:text-hearth-text">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-6 text-center text-xs text-hearth-muted">No results found.</div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.run}
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-hearth-hover transition text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.icon}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    <div className="text-[11px] text-hearth-muted truncate">{item.sublabel}</div>
                  </div>
                </div>
                <span className="text-[10px] text-hearth-faint capitalize">{item.kind}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
