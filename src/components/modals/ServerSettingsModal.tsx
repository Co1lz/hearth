import React, { useState } from 'react';
import {
  Copy,
  Link2,
  Plus,
  Settings,
  Shield,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import type { PermissionKey, Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { ALL_PERMISSIONS, hasPermission } from '../../utils/permissions';

interface ServerSettingsModalProps {
  server: Server;
}

export const ServerSettingsModal: React.FC<ServerSettingsModalProps> = ({ server }) => {
  const roles = useAppStore((s) => s.roles);
  const members = useAppStore((s) => s.members);
  const users = useAppStore((s) => s.users);
  const invites = useAppStore((s) => s.invites);
  const currentUserId = useAppStore((s) => s.currentUserId);

  const updateServer = useAppStore((s) => s.updateServer);
  const upsertRole = useAppStore((s) => s.upsertRole);
  const deleteRole = useAppStore((s) => s.deleteRole);
  const assignMemberRoles = useAppStore((s) => s.assignMemberRoles);
  const addCustomEmoji = useAppStore((s) => s.addCustomEmoji);
  const deleteCustomEmoji = useAppStore((s) => s.deleteCustomEmoji);
  const createInvite = useAppStore((s) => s.createInvite);
  const revokeInvite = useAppStore((s) => s.revokeInvite);

  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const [tab, setTab] = useState<'overview' | 'roles' | 'emojis' | 'invites'>('overview');

  // Overview state
  const [name, setName] = useState(server.name);
  const [description, setDescription] = useState(server.description);
  const [iconUrl, setIconUrl] = useState(server.iconUrl);
  const [bannerStyle, setBannerStyle] = useState(server.bannerStyle);

  // Roles state
  const serverRoles = roles
    .filter((r) => r.serverId === server.id)
    .sort((a, b) => b.position - a.position);
  const [roleName, setRoleName] = useState('');
  const [roleColor, setRoleColor] = useState('#818cf8');
  const [rolePerms, setRolePerms] = useState<PermissionKey[]>(['create_invites']);
  const [editingRoleId, setEditingRoleId] = useState<string | undefined>(undefined);

  // Emoji state
  const [emojiName, setEmojiName] = useState('');
  const [emojiDataUrl, setEmojiDataUrl] = useState('');
  const [emojiAnimated, setEmojiAnimated] = useState(false);

  // Invites state
  const [maxUses, setMaxUses] = useState<string>('25');
  const [expiresHours, setExpiresHours] = useState<string>('24');

  const canManageRoles = hasPermission(server, currentUserId ?? undefined, 'manage_roles', members, roles);
  const canCreateInvites = hasPermission(server, currentUserId ?? undefined, 'create_invites', members, roles);
  const serverMembers = members.filter((m) => m.serverId === server.id);
  const serverInvites = invites.filter((i) => i.serverId === server.id);

  const handleSaveOverview = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateServer(server.id, { name, description, iconUrl, bannerStyle });
    showToast('Community overview updated.', 'success');
  };

  const togglePerm = (perm: PermissionKey) => {
    setRolePerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) return;
    await upsertRole(server.id, {
      id: editingRoleId,
      name: roleName.trim(),
      color: roleColor,
      position: editingRoleId ? 50 : 30,
      permissions: rolePerms,
    });
    setRoleName('');
    setRolePerms(['create_invites']);
    setEditingRoleId(undefined);
    showToast('Role saved.', 'success');
  };

  const handleEmojiFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEmojiDataUrl(reader.result);
        if (!emojiName) {
          setEmojiName(file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_]/g, '_'));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddEmoji = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emojiName.trim() || !emojiDataUrl) return;
    await addCustomEmoji(server.id, {
      name: emojiName.trim(),
      imageUrl: emojiDataUrl,
      animated: emojiAnimated,
    });
    setEmojiName('');
    setEmojiDataUrl('');
    setEmojiAnimated(false);
    showToast(`Added :${emojiName.trim()}: (usable everywhere free!)`, 'success');
  };

  const handleCreateInvite = async () => {
    const inv = await createInvite({
      serverId: server.id,
      maxUses: maxUses === 'unlimited' ? null : Number(maxUses),
      expiresInHours: expiresHours === 'never' ? null : Number(expiresHours),
    });
    if (inv) {
      const link = `${window.location.origin}${window.location.pathname}#/invite/${inv.code}`;
      navigator.clipboard?.writeText(link).catch(() => undefined);
      showToast(`Created invite ${inv.code} & copied link!`, 'success');
    }
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] apple-modal flex flex-col overflow-hidden animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-hearth-border flex items-center justify-between shrink-0">
          <div className="font-semibold text-sm flex items-center gap-2">
            <Settings className="w-4 h-4 text-hearth-accent" />
            {server.name} — Community Settings
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close Community Settings"
            className="p-1.5 rounded-full text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
          <div className="sm:w-44 border-b sm:border-b-0 sm:border-r border-hearth-border p-2.5 flex sm:flex-col gap-1 shrink-0 overflow-x-auto">
            {[
              { id: 'overview', label: 'Overview', icon: Settings },
              { id: 'roles', label: 'Roles & Perms', icon: Shield },
              { id: 'emojis', label: 'Custom Stickers', icon: Smile },
              { id: 'invites', label: 'Invites', icon: Link2 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                    tab === item.id
                      ? 'bg-hearth-active text-hearth-text'
                      : 'text-hearth-muted hover:bg-hearth-hover hover:text-hearth-text'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {tab === 'overview' && (
              <form onSubmit={handleSaveOverview} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-hearth-muted">Community Name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!canManageRoles}
                    className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-hearth-muted">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={!canManageRoles}
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-hearth-muted">Icon (Emoji or URL)</label>
                    <input
                      value={iconUrl}
                      onChange={(e) => setIconUrl(e.target.value)}
                      disabled={!canManageRoles}
                      className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-hearth-muted">Banner CSS / Gradient</label>
                    <input
                      value={bannerStyle}
                      onChange={(e) => setBannerStyle(e.target.value)}
                      disabled={!canManageRoles}
                      className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
                    />
                  </div>
                </div>
                {canManageRoles && (
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold"
                  >
                    Save Overview
                  </button>
                )}
              </form>
            )}

            {tab === 'roles' && (
              <div className="space-y-5">
                {canManageRoles && (
                  <form
                    onSubmit={handleSaveRole}
                    className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-3"
                  >
                    <div className="text-xs font-semibold">
                      {editingRoleId ? 'Edit Role' : 'Create Role'}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={roleName}
                        onChange={(e) => setRoleName(e.target.value)}
                        placeholder="Role name (e.g. Moderator)"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                      />
                      <input
                        type="color"
                        value={roleColor}
                        onChange={(e) => setRoleColor(e.target.value)}
                        className="w-9 h-8 rounded bg-transparent cursor-pointer"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ALL_PERMISSIONS.map((p) => (
                        <label
                          key={p.key}
                          className="flex items-start gap-2 p-2 rounded-lg bg-hearth-elevated border border-hearth-border text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={rolePerms.includes(p.key)}
                            onChange={() => togglePerm(p.key)}
                            className="mt-0.5 accent-indigo-500"
                          />
                          <span>
                            <span className="font-medium block">{p.label}</span>
                            <span className="text-[10px] text-hearth-muted">{p.description}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-lg bg-hearth-accent text-white text-xs font-semibold"
                      >
                        {editingRoleId ? 'Update Role' : 'Create Role'}
                      </button>
                      {editingRoleId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoleId(undefined);
                            setRoleName('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-hearth-hover text-xs"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                    Existing Roles ({serverRoles.length})
                  </div>
                  {serverRoles.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-xl bg-hearth-input border border-hearth-border flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: r.color }}
                          />
                          <span className="text-xs font-semibold">{r.name}</span>
                        </div>
                        <div className="text-[10px] text-hearth-muted mt-0.5">
                          {r.permissions.join(', ') || 'No elevated permissions'}
                        </div>
                      </div>
                      {canManageRoles && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRoleId(r.id);
                              setRoleName(r.name);
                              setRoleColor(r.color);
                              setRolePerms(r.permissions);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-hearth-hover text-xs"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRole(server.id, r.id)}
                            className="p-1.5 rounded-lg text-hearth-muted hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {canManageRoles && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                      Assign Member Roles
                    </div>
                    {serverMembers.map((m) => {
                      const u = users[m.userId];
                      if (!u) return null;
                      return (
                        <div
                          key={m.userId}
                          className="p-2.5 rounded-xl bg-hearth-input border border-hearth-border flex items-center justify-between gap-2 flex-wrap"
                        >
                          <span className="text-xs font-medium">{u.displayName}</span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {serverRoles.map((r) => {
                              const has = m.roleIds.includes(r.id);
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => {
                                    const next = has
                                      ? m.roleIds.filter((id) => id !== r.id)
                                      : [...m.roleIds, r.id];
                                    assignMemberRoles(server.id, m.userId, next);
                                  }}
                                  className={`text-[10px] px-2 py-0.5 rounded-full border transition ${
                                    has
                                      ? 'font-semibold'
                                      : 'opacity-45 hover:opacity-80 border-hearth-border'
                                  }`}
                                  style={
                                    has
                                      ? {
                                          color: r.color,
                                          borderColor: r.color,
                                          backgroundColor: `${r.color}22`,
                                        }
                                      : undefined
                                  }
                                >
                                  {r.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'emojis' && (
              <div className="space-y-5">
                <form
                  onSubmit={handleAddEmoji}
                  className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Upload Custom Sticker / Emoji (Free Forever)</span>
                    <label className="text-xs text-hearth-accent cursor-pointer hover:underline">
                      Choose Image / GIF / SVG
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && handleEmojiFile(e.target.files[0])}
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-hearth-elevated border border-hearth-border flex items-center justify-center overflow-hidden shrink-0">
                      {emojiDataUrl ? (
                        <img src={emojiDataUrl} alt="Preview" className="w-9 h-9 object-contain" />
                      ) : (
                        <Smile className="w-5 h-5 text-hearth-muted" />
                      )}
                    </div>
                    <input
                      value={emojiName}
                      onChange={(e) => setEmojiName(e.target.value)}
                      placeholder="shortcode_name (used as :shortcode_name:)"
                      className="flex-1 px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs font-mono"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={emojiAnimated}
                        onChange={(e) => setEmojiAnimated(e.target.checked)}
                        className="accent-indigo-500"
                      />
                      Animated pulse effect
                    </label>
                    <button
                      type="submit"
                      disabled={!emojiName.trim() || !emojiDataUrl}
                      className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-hearth-accent disabled:opacity-40 text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Emoji
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {server.emojis.map((em) => (
                    <div
                      key={em.id}
                      className="p-2.5 rounded-xl bg-hearth-input border border-hearth-border flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={em.imageUrl} alt={em.name} className="w-7 h-7 rounded" />
                        <span className="text-xs font-mono truncate">:{em.name}:</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteCustomEmoji(server.id, em.id)}
                        className="p-1 text-hearth-muted hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'invites' && (
              <div className="space-y-4">
                {canCreateInvites && (
                  <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-3">
                    <div className="text-xs font-semibold">Generate Invite Link</div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] text-hearth-muted">Expiration</label>
                        <select
                          value={expiresHours}
                          onChange={(e) => setExpiresHours(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                        >
                          <option value="1">1 Hour</option>
                          <option value="24">24 Hours</option>
                          <option value="168">7 Days</option>
                          <option value="never">Never</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-hearth-muted">Max Uses</label>
                        <select
                          value={maxUses}
                          onChange={(e) => setMaxUses(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                        >
                          <option value="1">1 Use</option>
                          <option value="5">5 Uses</option>
                          <option value="25">25 Uses</option>
                          <option value="100">100 Uses</option>
                          <option value="unlimited">Unlimited</option>
                        </select>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={server.raidLockdown}
                      onClick={handleCreateInvite}
                      className="px-4 py-2 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-40 text-white text-xs font-semibold"
                    >
                      {server.raidLockdown
                        ? 'Invites Paused (Shield Lock Active)'
                        : 'Create & Copy Invite Link'}
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                    Active Invites ({serverInvites.filter((i) => !i.revoked).length})
                  </div>
                  {serverInvites.map((inv) => {
                    const fullUrl = `${window.location.origin}${window.location.pathname}#/invite/${inv.code}`;
                    return (
                      <div
                        key={inv.code}
                        className={`p-3 rounded-xl bg-hearth-input border border-hearth-border flex items-center justify-between gap-2 ${
                          inv.revoked ? 'opacity-45' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-hearth-accent">
                            {inv.code} {inv.revoked ? '(REVOKED)' : ''}
                          </div>
                          <div className="text-[11px] text-hearth-muted">
                            Uses: {inv.uses}/{inv.maxUses ?? '∞'} • Expires:{' '}
                            {inv.expiresAt ? new Date(inv.expiresAt).toLocaleString() : 'Never'}
                          </div>
                        </div>
                        {!inv.revoked && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(fullUrl).catch(() => undefined);
                                showToast('Copied invite link!', 'success');
                              }}
                              className="p-1.5 rounded-lg bg-hearth-hover text-hearth-text"
                              title="Copy Invite URL"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => revokeInvite(inv.code, server.id)}
                              className="p-1.5 rounded-lg text-hearth-muted hover:text-red-400"
                              title="Revoke Invite"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
