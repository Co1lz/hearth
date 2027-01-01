import React, { useState } from 'react';
import { Bot, ShieldAlert, Timer, UserCheck, X } from 'lucide-react';
import type { AutoModConfig, Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { AppleSwitch } from '../common/AppleSwitch';

interface ServerSafetyModalProps {
  server: Server;
}

export const ServerSafetyModal: React.FC<ServerSafetyModalProps> = ({ server }) => {
  const automodByServer = useAppStore((s) => s.automodByServer);
  const channels = useAppStore((s) => s.channels);
  const users = useAppStore((s) => s.users);
  const updateAutoMod = useAppStore((s) => s.updateAutoMod);
  const toggleRaidLockdown = useAppStore((s) => s.toggleRaidLockdown);
  const updateChannel = useAppStore((s) => s.updateChannel);
  const moderateMember = useAppStore((s) => s.moderateMember);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const existing: AutoModConfig = automodByServer[server.id] ?? {
    serverId: server.id,
    enabled: true,
    blockedWords: [],
    blockedRegex: [],
    blockInvites: false,
    rateLimitMaxMessages: 6,
    rateLimitWindowSeconds: 10,
    action: 'block',
  };

  const [enabled, setEnabled] = useState(existing.enabled);
  const [wordsText, setWordsText] = useState(existing.blockedWords.join(', '));
  const [regexText, setRegexText] = useState(existing.blockedRegex.join('\n'));
  const [blockInvites, setBlockInvites] = useState(existing.blockInvites);
  const [maxMsgs, setMaxMsgs] = useState(existing.rateLimitMaxMessages);
  const [windowSecs, setWindowSecs] = useState(existing.rateLimitWindowSeconds);
  const [action, setAction] = useState<'block' | 'flag'>(existing.action);

  const textChannels = channels.filter((c) => c.serverId === server.id && c.type === 'text');

  const handleSaveAutoMod = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateAutoMod({
      serverId: server.id,
      enabled,
      blockedWords: wordsText
        .split(',')
        .map((w) => w.trim())
        .filter(Boolean),
      blockedRegex: regexText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean),
      blockInvites,
      rateLimitMaxMessages: Math.max(1, maxMsgs),
      rateLimitWindowSeconds: Math.max(1, windowSecs),
      action,
    });
    showToast('Chat Guard rules saved & logged.', 'success');
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto apple-modal animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-hearth-border flex items-center justify-between">
          <div className="font-semibold text-sm flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-400" />
            {server.name} — Community Shield &amp; Chat Guard
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close Community Shield"
            className="p-1.5 rounded-full text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* 1-Click Raid Lockdown */}
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              server.raidLockdown
                ? 'bg-red-500/15 border-red-500/40'
                : 'bg-hearth-input border-hearth-border'
            }`}
          >
            <div className="space-y-1">
              <div className="font-semibold text-sm flex items-center gap-2 text-red-400">
                <ShieldAlert className="w-4 h-4" />
                1-Click Shield Lock
              </div>
              <p className="text-xs text-hearth-muted">
                Instantly pauses all invite joins and enforces a 15-second cooldown across every
                text channel in this community.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const next = !server.raidLockdown;
                await toggleRaidLockdown(server.id, next);
                showToast(
                  next
                    ? 'Shield Lock engaged: Invites paused + 15s cooldown active.'
                    : 'Shield Lock lifted.',
                  next ? 'danger' : 'success'
                );
              }}
              className={`px-4 py-2.5 rounded-full text-xs font-semibold shrink-0 apple-press ${
                server.raidLockdown
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-red-600 hover:bg-red-500 text-white'
              }`}
            >
              {server.raidLockdown ? 'Lift Shield Lock' : 'Activate Shield Lock'}
            </button>
          </div>

          {/* AutoMod Panel */}
          <form
            onSubmit={handleSaveAutoMod}
            className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="font-bold text-xs uppercase tracking-wider text-hearth-muted flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-hearth-accent" />
                Chat Guard Filters
              </div>
              <div className="flex items-center gap-2 text-xs font-medium">
                <span>Enabled</span>
                <AppleSwitch checked={enabled} onChange={setEnabled} ariaLabel="Enable Chat Guard" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-hearth-muted">
                Blocked Words (comma-separated)
              </label>
              <input
                value={wordsText}
                onChange={(e) => setWordsText(e.target.value)}
                placeholder="scam, malware-drop, phishing-link"
                className="w-full px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-hearth-muted">
                Blocked Regex Patterns (one per line)
              </label>
              <textarea
                value={regexText}
                onChange={(e) => setRegexText(e.target.value)}
                rows={2}
                placeholder="\b(phish-site|scam-gift)\.[a-z]{2,}\b"
                className="w-full px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-hearth-muted">Anti-Spam Max Messages</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={maxMsgs}
                  onChange={(e) => setMaxMsgs(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-hearth-muted">Rate Window (seconds)</label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={windowSecs}
                  onChange={(e) => setWindowSecs(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-hearth-muted">Trigger Action</label>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as 'block' | 'flag')}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                >
                  <option value="block">Block immediately</option>
                  <option value="flag">Allow &amp; Flag to Mod Queue</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={blockInvites}
                onChange={(e) => setBlockInvites(e.target.checked)}
                className="accent-indigo-500"
              />
              Block external community invite links automatically
            </label>

            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold apple-press"
            >
              Save Chat Guard Rules
            </button>
          </form>

          {/* Per-Channel Cooldown */}
          <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-3">
            <div className="font-bold text-xs uppercase tracking-wider text-hearth-muted flex items-center gap-1.5">
              <Timer className="w-4 h-4 text-amber-400" />
              Per-Channel Cooldown
            </div>
            <div className="space-y-2">
              {textChannels.map((ch) => (
                <div key={ch.id} className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium w-32 truncate">#{ch.name}</span>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={ch.slowmodeSeconds}
                    onChange={(e) =>
                      updateChannel(ch.id, { slowmodeSeconds: Number(e.target.value) })
                    }
                    className="flex-1 accent-amber-500"
                  />
                  <span className="font-mono w-12 text-right text-hearth-muted">
                    {ch.slowmodeSeconds === 0 ? 'Off' : `${ch.slowmodeSeconds}s`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Banned Users */}
          {server.bannedUserIds.length > 0 && (
            <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-2">
              <div className="font-bold text-xs uppercase tracking-wider text-hearth-muted">
                Banned Users ({server.bannedUserIds.length})
              </div>
              {server.bannedUserIds.map((uid) => (
                <div
                  key={uid}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-hearth-elevated text-xs"
                >
                  <span>{users[uid]?.displayName || uid}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await moderateMember({
                        serverId: server.id,
                        targetUserId: uid,
                        action: 'unban',
                        reason: 'Unbanned by moderator',
                      });
                      showToast('User unbanned.', 'success');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Unban
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
