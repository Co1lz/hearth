import React from 'react';
import { CheckCircle2, ClipboardList, Flag, ShieldAlert, Users, XCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { getMemberRoles, hasPermission, isMemberTimedOut } from '../../utils/permissions';
import { formatTime } from '../../utils/format';
import { Avatar } from '../common/Avatar';
import type { PresenceStatus } from '../../types';

interface MemberDrawerProps {
  activeServerId: string | null;
}

const STATUS_GROUPS: { key: PresenceStatus; label: string }[] = [
  { key: 'online', label: 'Online' },
  { key: 'idle', label: 'Idle' },
  { key: 'dnd', label: 'Do Not Disturb' },
  { key: 'offline', label: 'Offline' },
];

export const MemberDrawer: React.FC<MemberDrawerProps> = ({ activeServerId }) => {
  const servers = useAppStore((s) => s.servers);
  const members = useAppStore((s) => s.members);
  const roles = useAppStore((s) => s.roles);
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const auditLogsByServer = useAppStore((s) => s.auditLogsByServer);
  const reportsByServer = useAppStore((s) => s.reportsByServer);
  const resolveReport = useAppStore((s) => s.resolveReport);

  const rightDrawerTab = useUIStore((s) => s.rightDrawerTab);
  const setRightDrawerTab = useUIStore((s) => s.setRightDrawerTab);
  const setProfilePopoverUserId = useUIStore((s) => s.setProfilePopoverUserId);
  const showToast = useUIStore((s) => s.showToast);

  const activeServer = servers.find((s) => s.id === activeServerId);
  const canModerate = hasPermission(
    activeServer,
    currentUserId ?? undefined,
    'moderate_members',
    members,
    roles
  );

  if (!activeServer) {
    return (
      <aside className="w-[248px] xl:w-[264px] shrink-0 bg-hearth-sidebar border-l border-hearth-border flex flex-col p-4 select-none">
        <div className="text-xs font-semibold uppercase tracking-wider text-hearth-muted mb-3">
          Safety-First Status
        </div>
        <div className="rounded-2xl bg-hearth-elevated border border-hearth-border p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#30d158] font-semibold">
            <ShieldAlert className="w-4 h-4" />
            Private &amp; All-Free
          </div>
          <p className="text-hearth-muted leading-relaxed">
            1-on-1 chats support native Web Crypto E2EE (ECDH P-256 + AES-GCM 256) with verifiable
            safety numbers and Vanish Timer.
          </p>
        </div>
      </aside>
    );
  }

  const serverMembers = members.filter((m) => m.serverId === activeServer.id);
  const auditLogs = auditLogsByServer[activeServer.id] ?? [];
  const reports = reportsByServer[activeServer.id] ?? [];
  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  return (
    <aside className="w-[256px] xl:w-[272px] shrink-0 bg-hearth-sidebar border-l border-hearth-border flex flex-col h-full select-none">
      {/* Apple Segmented Control Tabs */}
      <div className="h-14 px-3 border-b border-hearth-border flex items-center shrink-0">
        <div className="apple-segmented flex items-center w-full gap-0.5">
          <button
            type="button"
            onClick={() => setRightDrawerTab('members')}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-[9px] text-xs font-medium apple-press ${
              rightDrawerTab === 'members'
                ? 'bg-hearth-elevated text-hearth-text shadow-sm'
                : 'text-hearth-muted hover:text-hearth-text'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            People
          </button>
          <button
            type="button"
            onClick={() => setRightDrawerTab('audit')}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-[9px] text-xs font-medium apple-press ${
              rightDrawerTab === 'audit'
                ? 'bg-hearth-elevated text-hearth-text shadow-sm'
                : 'text-hearth-muted hover:text-hearth-text'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Log
          </button>
          <button
            type="button"
            onClick={() => setRightDrawerTab('reports')}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-[9px] text-xs font-medium apple-press ${
              rightDrawerTab === 'reports'
                ? 'bg-hearth-elevated text-hearth-text shadow-sm'
                : 'text-hearth-muted hover:text-hearth-text'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            Queue
            {openReportsCount > 0 && (
              <span className="ml-0.5 px-1.5 rounded-full text-[10px] bg-[#ff453a] text-white font-semibold tabular-nums">
                {openReportsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {rightDrawerTab === 'members' && (
          <>
            {STATUS_GROUPS.map((group) => {
              const items = serverMembers.filter((m) => {
                const u = users[m.userId];
                return u && u.status === group.key;
              });
              if (items.length === 0) return null;

              return (
                <div key={group.key} className="space-y-1">
                  <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                    {group.label} — {items.length}
                  </div>
                  {items.map((member) => {
                    const user = users[member.userId];
                    if (!user) return null;
                    const memberRoles = getMemberRoles(activeServer.id, user.id, members, roles);
                    const topRole = memberRoles[0];
                    const timedOut = isMemberTimedOut(member);

                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => setProfilePopoverUserId(user.id)}
                        className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-hearth-hover transition text-left group"
                      >
                        <Avatar user={user} size="sm" showStatus />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-sm font-medium truncate"
                              style={{ color: topRole?.color || undefined }}
                            >
                              {user.displayName}
                            </span>
                            {user.isBot && (
                              <span className="text-[9px] px-1 py-0.2 rounded bg-hearth-accent/20 text-hearth-accent font-bold uppercase">
                                GUARD
                              </span>
                            )}
                            {timedOut && (
                              <span className="text-[9px] px-1 rounded bg-amber-500/20 text-amber-400 font-bold">
                                MUTED
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 flex-wrap mt-0.5">
                            {memberRoles.slice(0, 2).map((role) => (
                              <span
                                key={role.id}
                                className="text-[10px] px-1.5 py-0.2 rounded-full border"
                                style={{
                                  color: role.color,
                                  borderColor: `${role.color}44`,
                                  backgroundColor: `${role.color}18`,
                                }}
                              >
                                {role.name}
                              </span>
                            ))}
                            {memberRoles.length === 0 && user.customStatus && (
                              <span className="text-[11px] text-hearth-muted truncate">
                                {user.customStatus}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </>
        )}

        {rightDrawerTab === 'audit' && (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted px-1">
              Transparent Audit Log ({auditLogs.length})
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-hearth-muted px-1">No moderation events logged yet.</p>
            ) : (
              auditLogs.map((entry) => {
                const actor = users[entry.actorId];
                const target = entry.targetId ? users[entry.targetId] : undefined;
                return (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-xl bg-hearth-elevated border border-hearth-border text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-hearth-accentSoft text-hearth-accent font-semibold">
                        {entry.action}
                      </span>
                      <span className="text-[10px] text-hearth-faint">
                        {formatTime(entry.createdAt)}
                      </span>
                    </div>
                    <div className="text-hearth-text">
                      <span className="font-medium">{actor?.displayName || entry.actorId}</span>
                      {target && (
                        <>
                          <span className="text-hearth-muted"> → </span>
                          <span className="font-medium">{target.displayName}</span>
                        </>
                      )}
                    </div>
                    <p className="text-hearth-muted text-[11px]">{entry.reason}</p>
                  </div>
                );
              })
            )}
          </div>
        )}

        {rightDrawerTab === 'reports' && (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted px-1">
              Community Queue ({openReportsCount} open)
            </div>
            {reports.length === 0 ? (
              <p className="text-xs text-hearth-muted px-1">
                Queue is clean. Reported messages appear here for moderators.
              </p>
            ) : (
              reports.map((rep) => {
                const reporter = users[rep.reporterId];
                const target = users[rep.targetUserId];
                return (
                  <div
                    key={rep.id}
                    className="p-2.5 rounded-xl bg-hearth-elevated border border-hearth-border text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          rep.status === 'open'
                            ? 'bg-red-500/20 text-red-400'
                            : rep.status === 'resolved'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-slate-500/20 text-slate-400'
                        }`}
                      >
                        {rep.status}
                      </span>
                      <span className="text-[10px] text-hearth-faint">
                        {formatTime(rep.createdAt)}
                      </span>
                    </div>
                    <div>
                      <span className="text-hearth-muted">Target: </span>
                      <span className="font-semibold">{target?.displayName || rep.targetUserId}</span>
                    </div>
                    <div className="text-hearth-muted text-[11px]">
                      Reported by {reporter?.displayName || rep.reporterId}: {rep.reason}
                    </div>
                    {rep.messageSnippet && (
                      <div className="p-2 rounded bg-hearth-input border border-hearth-border text-[11px] italic text-hearth-muted line-clamp-2">
                        &ldquo;{rep.messageSnippet}&rdquo;
                      </div>
                    )}
                    {rep.status === 'open' && canModerate && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await resolveReport(activeServer.id, rep.id, 'resolved');
                            showToast('Report marked resolved and logged.', 'success');
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-medium transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await resolveReport(activeServer.id, rep.id, 'dismissed');
                            showToast('Report dismissed.', 'info');
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg bg-hearth-hover text-hearth-muted hover:text-hearth-text font-medium transition"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
