import type { PermissionKey, Role, Server, ServerMember } from '../types';

export const ALL_PERMISSIONS: { key: PermissionKey; label: string; description: string }[] = [
  {
    key: 'admin',
    label: 'Administrator',
    description: 'Full access to all channels, settings, roles, and moderation actions.',
  },
  {
    key: 'manage_channels',
    label: 'Manage Channels',
    description: 'Create, edit, configure slowmode, and delete text or voice channels.',
  },
  {
    key: 'manage_messages',
    label: 'Manage Messages',
    description: 'Pin or delete messages from other members and review reports.',
  },
  {
    key: 'moderate_members',
    label: 'Moderate Members',
    description: 'Timeout, kick, ban members, toggle Raid Lockdown, and edit AutoMod.',
  },
  {
    key: 'manage_roles',
    label: 'Manage Roles',
    description: 'Create, assign, and modify server roles and custom emojis.',
  },
  {
    key: 'create_invites',
    label: 'Create Invites',
    description: 'Generate invite links with expiration and max-use controls.',
  },
];

export function getMemberRoles(
  serverId: string,
  userId: string,
  members: ServerMember[],
  roles: Role[]
): Role[] {
  const member = members.find((m) => m.serverId === serverId && m.userId === userId);
  if (!member) return [];
  return roles
    .filter((r) => r.serverId === serverId && member.roleIds.includes(r.id))
    .sort((a, b) => b.position - a.position);
}

export function getTopRoleColor(
  serverId: string,
  userId: string,
  members: ServerMember[],
  roles: Role[]
): string | undefined {
  const memberRoles = getMemberRoles(serverId, userId, members, roles);
  return memberRoles[0]?.color;
}

export function hasPermission(
  server: Server | undefined,
  userId: string | undefined,
  permission: PermissionKey,
  members: ServerMember[],
  roles: Role[]
): boolean {
  if (!server || !userId) return false;
  if (server.ownerId === userId) return true;
  const memberRoles = getMemberRoles(server.id, userId, members, roles);
  return memberRoles.some(
    (r) => r.permissions.includes('admin') || r.permissions.includes(permission)
  );
}

export function isMemberTimedOut(member: ServerMember | undefined): boolean {
  if (!member?.timeoutUntil) return false;
  return new Date(member.timeoutUntil).getTime() > Date.now();
}
