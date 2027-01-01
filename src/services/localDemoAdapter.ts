import type {
  AuditLogEntry,
  AutoModConfig,
  Channel,
  ChannelType,
  CustomEmoji,
  DmThread,
  ForumPost,
  FriendRequest,
  HearthSnapshot,
  Invite,
  Message,
  MessageAttachment,
  ModReport,
  PollData,
  Role,
  Server,
  SignalPacket,
  SoundboardClip,
  StatusUpdate,
  Thread,
  UserProfile,
  UserSafetyPrefs,
  VoiceNoteData,
} from '../types';
import type { AdapterEvent, AdapterListener, DataAdapter } from './adapter';
import { createSeedSnapshot, DEFAULT_SOUNDBOARD } from './seedData';
import { ensureUserE2EEKeyPair } from './cryptoE2EE';
import { generateVerificationCode, hashSecret, verifySecret } from './authSecurity';
import { generateFriendCode, generateInviteCode, uid } from '../utils/format';

const STORAGE_KEY = 'urchat_sandbox_snapshot_v2';
const USER_SESSION_KEY = 'urchat_active_user_v2';
const CHANNEL_NAME = 'urchat_sync_v2';

export class LocalDemoAdapter implements DataAdapter {
  readonly mode = 'local' as const;
  private snapshot: HearthSnapshot;
  private currentUserId: string | null;
  private listeners = new Set<AdapterListener>();
  private bc: BroadcastChannel | null = null;
  private tabId = uid('tab');

  constructor() {
    this.snapshot = this.loadSnapshot();
    const savedTabUser = sessionStorage.getItem(USER_SESSION_KEY);
    this.currentUserId =
      savedTabUser && this.snapshot.users[savedTabUser] ? savedTabUser : null;
  }

  private loadSnapshot(): HearthSnapshot {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HearthSnapshot;
        if (parsed && parsed.servers && parsed.users) {
          return { ...createSeedSnapshot(), ...parsed };
        }
      }
    } catch {
      // Fall back to fresh seed data
    }
    const seed = createSeedSnapshot();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }

  private persistAndBroadcast(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.snapshot));
    } catch (err) {
      console.warn('[HEARTH] localStorage quota exceeded:', err);
    }
    this.emitLocal({ type: 'snapshot:sync', snapshot: structuredClone(this.snapshot) });
    this.bc?.postMessage({ senderTab: this.tabId, event: { type: 'snapshot:sync', snapshot: this.snapshot } });
  }

  private emitLocal(event: AdapterEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  async initialize(): Promise<{ snapshot: HearthSnapshot; currentUserId: string | null }> {
    let mutated = false;
    for (const userId of Object.keys(this.snapshot.users)) {
      const user = this.snapshot.users[userId];
      if (!user.isBot && !user.publicKeyJwk) {
        const { publicKeyJwk } = await ensureUserE2EEKeyPair(userId);
        user.publicKeyJwk = publicKeyJwk;
        mutated = true;
      }
    }
    if (mutated) localStorage.setItem(STORAGE_KEY, JSON.stringify(this.snapshot));

    if (typeof BroadcastChannel !== 'undefined' && !this.bc) {
      this.bc = new BroadcastChannel(CHANNEL_NAME);
      this.bc.onmessage = (msg: MessageEvent<{ senderTab: string; event: AdapterEvent }>) => {
        if (!msg.data || msg.data.senderTab === this.tabId) return;
        const { event } = msg.data;
        if (event.type === 'snapshot:sync') this.snapshot = event.snapshot;
        this.emitLocal(event);
      };
    }

    window.addEventListener('storage', this.handleStorageEvent);
    return { snapshot: structuredClone(this.snapshot), currentUserId: this.currentUserId };
  }

  private handleStorageEvent = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        this.snapshot = JSON.parse(e.newValue) as HearthSnapshot;
        this.emitLocal({ type: 'snapshot:sync', snapshot: structuredClone(this.snapshot) });
      } catch {
        // ignore
      }
    }
  };

  subscribe(listener: AdapterListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    window.removeEventListener('storage', this.handleStorageEvent);
    this.bc?.close();
    this.bc = null;
    this.listeners.clear();
  }

  getCurrentUserId(): string | null {
    return this.currentUserId;
  }

  async registerLocalAccount(input: {
    username: string;
    displayName: string;
    email: string;
    password: string;
    emailVerified?: boolean;
    avatarUrl: string;
    avatarAnimated: boolean;
    bannerStyle: string;
    bannerAnimated: boolean;
    bio: string;
    customStatus?: string;
    accentColor?: string;
  }): Promise<{ ok: boolean; userId?: string; verificationCode?: string; error?: string }> {
    const clean = input.username.trim().toLowerCase().replace(/^@+/, '');
    const cleanEmail = input.email.trim().toLowerCase();
    const exists = Object.values(this.snapshot.users).some(
      (u) => u.username.toLowerCase() === clean
    );
    if (exists) return { ok: false, error: `Username @${clean} is already taken.` };

    const emailTaken = Object.values(this.snapshot.users).some(
      (u) => u.email && u.email.toLowerCase() === cleanEmail
    );
    if (emailTaken) return { ok: false, error: `An account with ${cleanEmail} already exists.` };

    if (!input.password || input.password.length < 8) {
      return { ok: false, error: 'Password must be at least 8 characters.' };
    }

    const userId = uid('usr');
    const [{ publicKeyJwk }, pwHashed] = await Promise.all([
      ensureUserE2EEKeyPair(userId),
      hashSecret(input.password),
    ]);

    const nowIso = new Date().toISOString();
    let verificationCode: string | undefined;
    let pendingVerification = null;

    if (!input.emailVerified) {
      verificationCode = generateVerificationCode();
      const codeHashed = await hashSecret(verificationCode);
      pendingVerification = {
        email: cleanEmail,
        codeHash: codeHashed.hash,
        codeSalt: codeHashed.salt,
        sentAt: nowIso,
        expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      };
    }

    const profile: UserProfile = {
      id: userId,
      username: clean,
      displayName: input.displayName.trim(),
      friendCode: generateFriendCode(),
      email: cleanEmail,
      emailVerified: Boolean(input.emailVerified),
      emailVerifiedAt: input.emailVerified ? nowIso : undefined,
      hasPassword: true,
      passwordHash: pwHashed.hash,
      passwordSalt: pwHashed.salt,
      pendingVerification,
      avatarUrl: input.avatarUrl || '🦊',
      avatarAnimated: input.avatarAnimated,
      bannerStyle: input.bannerStyle,
      bannerAnimated: input.bannerAnimated,
      bio: input.bio,
      status: 'online',
      lastSeenAt: nowIso,
      customStatus: input.customStatus || 'Online on UrChat',
      accentColor: input.accentColor,
      createdAt: nowIso,
      publicKeyJwk,
    };

    this.snapshot.users[userId] = profile;
    this.snapshot.friendsByUser[userId] = [];

    this.currentUserId = userId;
    sessionStorage.setItem(USER_SESSION_KEY, userId);
    this.persistAndBroadcast();
    return { ok: true, userId, verificationCode };
  }

  async loginLocalAccount(
    identifier: string,
    password?: string,
    allowDemoBypass = false
  ): Promise<{ ok: boolean; userId?: string; error?: string }> {
    const q = identifier.trim().toLowerCase().replace(/^@+/, '');
    const match = Object.values(this.snapshot.users).find(
      (u) =>
        !u.isBot &&
        (u.username.toLowerCase() === q ||
          (u.email && u.email.toLowerCase() === q) ||
          u.displayName.toLowerCase() === q)
    );
    if (!match) {
      return { ok: false, error: 'No account found with that username or email.' };
    }

    const isDemoProfile = ['usr_alex', 'usr_maya', 'usr_kai'].includes(match.id);
    if (match.passwordHash && match.passwordSalt) {
      if (!password) {
        return { ok: false, error: 'Please enter your password to sign in.' };
      }
      const valid = await verifySecret(password, match.passwordHash, match.passwordSalt);
      if (!valid) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }
    } else if (!allowDemoBypass && !isDemoProfile) {
      return { ok: false, error: 'Password required.' };
    }

    this.currentUserId = match.id;
    sessionStorage.setItem(USER_SESSION_KEY, match.id);
    if (!match.publicKeyJwk) {
      const { publicKeyJwk } = await ensureUserE2EEKeyPair(match.id);
      match.publicKeyJwk = publicKeyJwk;
      this.persistAndBroadcast();
    }
    return { ok: true, userId: match.id };
  }

  async sendEmailVerification(
    userId: string,
    newEmail?: string
  ): Promise<{ ok: boolean; sandboxCode?: string; email?: string; error?: string }> {
    const user = this.snapshot.users[userId];
    if (!user) return { ok: false, error: 'Account not found.' };

    const targetEmail = (newEmail ?? user.email ?? '').trim().toLowerCase();
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }

    const takenByOther = Object.values(this.snapshot.users).some(
      (u) => u.id !== userId && u.email && u.email.toLowerCase() === targetEmail
    );
    if (takenByOther) {
      return { ok: false, error: 'That email is already linked to another account.' };
    }

    const code = generateVerificationCode();
    const hashed = await hashSecret(code);
    const nowIso = new Date().toISOString();

    const emailChanged = user.email?.toLowerCase() !== targetEmail;
    this.snapshot.users[userId] = {
      ...user,
      email: targetEmail,
      emailVerified: emailChanged ? false : user.emailVerified,
      emailVerifiedAt: emailChanged ? undefined : user.emailVerifiedAt,
      pendingVerification: {
        email: targetEmail,
        codeHash: hashed.hash,
        codeSalt: hashed.salt,
        sentAt: nowIso,
        expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      },
    };
    this.persistAndBroadcast();
    return { ok: true, sandboxCode: code, email: targetEmail };
  }

  async verifyEmailCode(userId: string, code: string): Promise<{ ok: boolean; error?: string }> {
    const user = this.snapshot.users[userId];
    if (!user) return { ok: false, error: 'Account not found.' };
    const pending = user.pendingVerification;
    if (!pending) return { ok: false, error: 'No verification code requested. Click Send Code first.' };
    if (Date.now() > new Date(pending.expiresAt).getTime()) {
      return { ok: false, error: 'Verification code expired. Please request a new code.' };
    }

    const cleanCode = code.replace(/\s+/g, '');
    const valid = await verifySecret(cleanCode, pending.codeHash, pending.codeSalt);
    if (!valid) {
      return { ok: false, error: 'Invalid 6-digit verification code. Check your code and try again.' };
    }

    const nowIso = new Date().toISOString();
    this.snapshot.users[userId] = {
      ...user,
      email: pending.email,
      emailVerified: true,
      emailVerifiedAt: nowIso,
      pendingVerification: null,
    };
    this.persistAndBroadcast();
    return { ok: true };
  }

  async changeAccountPassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> {
    const user = this.snapshot.users[userId];
    if (!user) return { ok: false, error: 'Account not found.' };
    if (newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters.' };
    }

    if (user.passwordHash && user.passwordSalt) {
      const ok = await verifySecret(currentPassword, user.passwordHash, user.passwordSalt);
      if (!ok) return { ok: false, error: 'Current password is incorrect.' };
    }

    const hashed = await hashSecret(newPassword);
    this.snapshot.users[userId] = {
      ...user,
      hasPassword: true,
      passwordHash: hashed.hash,
      passwordSalt: hashed.salt,
    };
    this.persistAndBroadcast();
    return { ok: true };
  }

  async logoutLocalAccount(): Promise<void> {
    this.currentUserId = null;
    sessionStorage.removeItem(USER_SESSION_KEY);
  }

  async switchSandboxUser(userId: string): Promise<string> {
    if (this.snapshot.users[userId]) {
      this.currentUserId = userId;
      sessionStorage.setItem(USER_SESSION_KEY, userId);
      const { publicKeyJwk } = await ensureUserE2EEKeyPair(userId);
      if (!this.snapshot.users[userId].publicKeyJwk) {
        this.snapshot.users[userId].publicKeyJwk = publicKeyJwk;
        this.persistAndBroadcast();
      }
    }
    return this.currentUserId || '';
  }

  async updateProfile(userId: string, patch: Partial<UserProfile>): Promise<void> {
    const existing = this.snapshot.users[userId];
    if (!existing) return;
    this.snapshot.users[userId] = { ...existing, ...patch };
    this.persistAndBroadcast();
  }

  async updateSafetyPrefs(prefs: UserSafetyPrefs): Promise<void> {
    this.snapshot.safetyPrefs = { ...prefs };
    this.persistAndBroadcast();
  }

  async toggleBlockUser(targetUserId: string): Promise<void> {
    const exists = this.snapshot.blockedUserIds.includes(targetUserId);
    this.snapshot.blockedUserIds = exists
      ? this.snapshot.blockedUserIds.filter((id) => id !== targetUserId)
      : [...this.snapshot.blockedUserIds, targetUserId];
    this.persistAndBroadcast();
  }

  async createServer(input: {
    name: string;
    description: string;
    iconUrl: string;
    bannerStyle: string;
    ownerId: string;
  }): Promise<Server> {
    const serverId = uid('srv');
    const server: Server = {
      id: serverId,
      name: input.name.trim(),
      description: input.description.trim() || 'A brand new community.',
      iconUrl: input.iconUrl || '🔥',
      bannerStyle: input.bannerStyle || 'linear-gradient(125deg, #6366f1, #ec4899)',
      ownerId: input.ownerId,
      raidLockdown: false,
      createdAt: new Date().toISOString(),
      emojis: [],
      soundboard: DEFAULT_SOUNDBOARD.map((c) => ({ ...c, id: uid('snd'), serverId })),
      bannedUserIds: [],
    };
    const adminRole: Role = {
      id: uid('role'),
      serverId,
      name: 'Owner',
      color: '#f97316',
      position: 100,
      permissions: ['admin', 'manage_channels', 'manage_messages', 'moderate_members', 'manage_roles', 'create_invites'],
    };
    const textChannel: Channel = {
      id: uid('ch'),
      serverId,
      name: 'general',
      type: 'text',
      category: 'Text Channels',
      topic: `Welcome to ${server.name}!`,
      slowmodeSeconds: 0,
      position: 0,
    };
    const voiceChannel: Channel = {
      id: uid('ch'),
      serverId,
      name: 'Voice Lounge',
      type: 'voice',
      category: 'Voice Channels',
      topic: 'HD voice, video & 1080p/60fps screen share.',
      slowmodeSeconds: 0,
      position: 1,
    };

    this.snapshot.servers.push(server);
    this.snapshot.roles.push(adminRole);
    this.snapshot.members.push({
      serverId,
      userId: input.ownerId,
      roleIds: [adminRole.id],
      joinedAt: new Date().toISOString(),
    });
    this.snapshot.channels.push(textChannel, voiceChannel);
    this.snapshot.messagesByChannel[textChannel.id] = [
      {
        id: uid('msg'),
        channelId: textChannel.id,
        serverId,
        authorId: 'usr_sentinel',
        content: `Welcome to **${server.name}**! Invite friends from Community Settings → Invites.`,
        attachments: [],
        reactions: [{ emoji: '🎉', userIds: [input.ownerId] }],
        pinned: true,
        createdAt: new Date().toISOString(),
        systemNotice: true,
      },
    ];
    this.snapshot.automodByServer[serverId] = {
      serverId,
      enabled: true,
      blockedWords: [],
      blockedRegex: [],
      blockInvites: false,
      rateLimitMaxMessages: 6,
      rateLimitWindowSeconds: 10,
      action: 'block',
    };
    this.snapshot.auditLogsByServer[serverId] = [
      { id: uid('aud'), serverId, actorId: input.ownerId, action: 'SERVER_CREATE', reason: `Created "${server.name}"`, createdAt: new Date().toISOString() },
    ];
    this.snapshot.reportsByServer[serverId] = [];
    this.persistAndBroadcast();
    return server;
  }

  async updateServer(serverId: string, patch: Partial<Server>, actorId: string): Promise<void> {
    const idx = this.snapshot.servers.findIndex((s) => s.id === serverId);
    if (idx === -1) return;
    this.snapshot.servers[idx] = { ...this.snapshot.servers[idx], ...patch };
    this.pushAudit(serverId, actorId, 'SERVER_UPDATE', 'Updated server settings');
    this.persistAndBroadcast();
  }

  async createChannel(input: {
    serverId: string;
    name: string;
    type: ChannelType;
    category: string;
    topic?: string;
    slowmodeSeconds?: number;
  }): Promise<Channel> {
    const serverChannels = this.snapshot.channels.filter((c) => c.serverId === input.serverId);
    const channel: Channel = {
      id: uid('ch'),
      serverId: input.serverId,
      name: input.type === 'voice' ? input.name.trim() : input.name.trim().toLowerCase().replace(/\s+/g, '-'),
      type: input.type,
      category: input.category.trim() || (input.type === 'voice' ? 'Voice Channels' : 'Text Channels'),
      topic: input.topic?.trim(),
      slowmodeSeconds: input.slowmodeSeconds ?? 0,
      position: serverChannels.length,
    };
    this.snapshot.channels.push(channel);
    if (channel.type === 'text') this.snapshot.messagesByChannel[channel.id] = [];
    this.pushAudit(input.serverId, this.currentUserId || 'usr_sentinel', 'CHANNEL_CREATE', `Created ${channel.type} channel #${channel.name}`);
    this.persistAndBroadcast();
    return channel;
  }

  async updateChannel(channelId: string, patch: Partial<Channel>): Promise<void> {
    const idx = this.snapshot.channels.findIndex((c) => c.id === channelId);
    if (idx === -1) return;
    this.snapshot.channels[idx] = { ...this.snapshot.channels[idx], ...patch };
    this.persistAndBroadcast();
  }

  async deleteChannel(channelId: string, serverId: string, actorId: string): Promise<void> {
    const target = this.snapshot.channels.find((c) => c.id === channelId);
    this.snapshot.channels = this.snapshot.channels.filter((c) => c.id !== channelId);
    delete this.snapshot.messagesByChannel[channelId];
    if (target) this.pushAudit(serverId, actorId, 'CHANNEL_DELETE', `Deleted #${target.name}`);
    this.persistAndBroadcast();
  }

  async addCustomEmoji(serverId: string, emoji: Omit<CustomEmoji, 'id' | 'serverId'>): Promise<CustomEmoji> {
    const srv = this.snapshot.servers.find((s) => s.id === serverId);
    const created: CustomEmoji = {
      id: uid('emoji'),
      serverId,
      name: emoji.name.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
      imageUrl: emoji.imageUrl,
      animated: emoji.animated,
    };
    if (srv) {
      srv.emojis.push(created);
      this.pushAudit(serverId, this.currentUserId || 'usr_sentinel', 'EMOJI_ADD', `Added :${created.name}:`);
      this.persistAndBroadcast();
    }
    return created;
  }

  async deleteCustomEmoji(serverId: string, emojiId: string): Promise<void> {
    const srv = this.snapshot.servers.find((s) => s.id === serverId);
    if (!srv) return;
    srv.emojis = srv.emojis.filter((e) => e.id !== emojiId);
    this.persistAndBroadcast();
  }

  async addSoundboardClip(serverId: string, clip: Omit<SoundboardClip, 'id' | 'serverId'>): Promise<SoundboardClip> {
    const srv = this.snapshot.servers.find((s) => s.id === serverId);
    const created: SoundboardClip = { ...clip, id: uid('snd'), serverId };
    if (srv) {
      srv.soundboard = [...(srv.soundboard ?? []), created];
      this.persistAndBroadcast();
    }
    return created;
  }

  async deleteSoundboardClip(serverId: string, clipId: string): Promise<void> {
    const srv = this.snapshot.servers.find((s) => s.id === serverId);
    if (!srv) return;
    srv.soundboard = (srv.soundboard ?? []).filter((c) => c.id !== clipId);
    this.persistAndBroadcast();
  }

  async upsertRole(serverId: string, roleInput: Omit<Role, 'id' | 'serverId'> & { id?: string }): Promise<Role> {
    if (roleInput.id) {
      const idx = this.snapshot.roles.findIndex((r) => r.id === roleInput.id);
      if (idx !== -1) {
        const updated: Role = { ...this.snapshot.roles[idx], ...roleInput, serverId };
        this.snapshot.roles[idx] = updated;
        this.pushAudit(serverId, this.currentUserId || 'usr_sentinel', 'ROLE_UPDATE', `Updated role "${updated.name}"`);
        this.persistAndBroadcast();
        return updated;
      }
    }
    const created: Role = {
      id: uid('role'),
      serverId,
      name: roleInput.name.trim(),
      color: roleInput.color || '#818cf8',
      position: roleInput.position,
      permissions: roleInput.permissions,
    };
    this.snapshot.roles.push(created);
    this.pushAudit(serverId, this.currentUserId || 'usr_sentinel', 'ROLE_CREATE', `Created role "${created.name}"`);
    this.persistAndBroadcast();
    return created;
  }

  async deleteRole(serverId: string, roleId: string): Promise<void> {
    this.snapshot.roles = this.snapshot.roles.filter((r) => r.id !== roleId);
    this.snapshot.members = this.snapshot.members.map((m) =>
      m.serverId === serverId ? { ...m, roleIds: m.roleIds.filter((id) => id !== roleId) } : m
    );
    this.persistAndBroadcast();
  }

  async assignMemberRoles(serverId: string, userId: string, roleIds: string[], actorId: string): Promise<void> {
    const member = this.snapshot.members.find((m) => m.serverId === serverId && m.userId === userId);
    if (!member) return;
    member.roleIds = roleIds;
    this.pushAudit(serverId, actorId, 'ROLE_ASSIGN', 'Updated member roles', userId);
    this.persistAndBroadcast();
  }

  async createInvite(input: { serverId: string; creatorId: string; maxUses: number | null; expiresInHours: number | null }): Promise<Invite> {
    const invite: Invite = {
      code: generateInviteCode(),
      serverId: input.serverId,
      creatorId: input.creatorId,
      maxUses: input.maxUses,
      uses: 0,
      expiresAt: input.expiresInHours ? new Date(Date.now() + input.expiresInHours * 3_600_000).toISOString() : null,
      createdAt: new Date().toISOString(),
    };
    this.snapshot.invites.unshift(invite);
    this.pushAudit(input.serverId, input.creatorId, 'INVITE_CREATE', `Created invite ${invite.code}`);
    this.persistAndBroadcast();
    return invite;
  }

  async revokeInvite(code: string, serverId: string, actorId: string): Promise<void> {
    const inv = this.snapshot.invites.find((i) => i.code === code);
    if (!inv) return;
    inv.revoked = true;
    this.pushAudit(serverId, actorId, 'INVITE_REVOKE', `Revoked invite ${code}`);
    this.persistAndBroadcast();
  }

  async joinServerByInvite(code: string, userId: string): Promise<{ ok: boolean; serverId?: string; error?: string }> {
    const cleaned = code.trim().toUpperCase().replace(/^.*\/INVITE\//, '');
    const inv = this.snapshot.invites.find((i) => i.code.toUpperCase() === cleaned && !i.revoked);
    if (!inv) return { ok: false, error: 'Invite code not found or revoked.' };
    if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) return { ok: false, error: 'Invite expired.' };
    if (inv.maxUses !== null && inv.uses >= inv.maxUses) return { ok: false, error: 'Invite reached max uses.' };
    const server = this.snapshot.servers.find((s) => s.id === inv.serverId);
    if (!server) return { ok: false, error: 'Server no longer exists.' };
    if (server.raidLockdown) return { ok: false, error: 'Server is in Raid Lockdown (invites paused).' };
    if (server.bannedUserIds.includes(userId)) return { ok: false, error: 'You are banned from this server.' };

    const already = this.snapshot.members.some((m) => m.serverId === server.id && m.userId === userId);
    if (!already) {
      this.snapshot.members.push({ serverId: server.id, userId, roleIds: [], joinedAt: new Date().toISOString() });
      inv.uses += 1;
      this.pushAudit(server.id, userId, 'MEMBER_JOIN', `Joined via invite ${inv.code}`, userId);
      this.persistAndBroadcast();
    }
    return { ok: true, serverId: server.id };
  }

  async sendMessage(input: {
    channelId: string;
    serverId?: string;
    authorId: string;
    content: string;
    attachments?: MessageAttachment[];
    replyToId?: string | null;
    poll?: PollData | null;
    voiceNote?: VoiceNoteData | null;
    forwarded?: boolean;
    expiresAt?: string | null;
    isDm?: boolean;
    isThread?: boolean;
    encryptedPayload?: { ciphertext: string; iv: string; senderPublicKeyJwk: JsonWebKey };
  }): Promise<Message> {
    const nowIso = new Date().toISOString();
    let computedExpiresAt = input.expiresAt ?? null;
    if (input.isDm && !computedExpiresAt) {
      const dm = this.snapshot.dmThreads.find((t) => t.id === input.channelId);
      if (dm?.disappearingSeconds && dm.disappearingSeconds > 0) {
        computedExpiresAt = new Date(Date.now() + dm.disappearingSeconds * 1000).toISOString();
      }
    }

    const message: Message = {
      id: uid('msg'),
      channelId: input.channelId,
      serverId: input.serverId,
      authorId: input.authorId,
      content: input.encryptedPayload ? '' : input.content,
      attachments: input.attachments ?? [],
      reactions: [],
      replyToId: input.replyToId ?? null,
      poll: input.poll ?? null,
      voiceNote: input.voiceNote ?? null,
      forwarded: Boolean(input.forwarded),
      readByIds: [input.authorId],
      expiresAt: computedExpiresAt,
      pinned: false,
      createdAt: nowIso,
      isEncrypted: Boolean(input.encryptedPayload),
      ciphertext: input.encryptedPayload?.ciphertext,
      iv: input.encryptedPayload?.iv,
      senderPublicKeyJwk: input.encryptedPayload?.senderPublicKeyJwk,
    };

    if (this.snapshot.users[input.authorId]) {
      this.snapshot.users[input.authorId].lastSeenAt = nowIso;
    }

    if (input.isThread) {
      const list = this.snapshot.messagesByThread[input.channelId] ?? [];
      this.snapshot.messagesByThread[input.channelId] = [...list, message];
    } else if (input.isDm) {
      const list = this.snapshot.dmMessagesByThread[input.channelId] ?? [];
      this.snapshot.dmMessagesByThread[input.channelId] = [...list, message];
      const thread = this.snapshot.dmThreads.find((t) => t.id === input.channelId);
      if (thread) thread.lastMessageAt = message.createdAt;
    } else {
      const list = this.snapshot.messagesByChannel[input.channelId] ?? [];
      this.snapshot.messagesByChannel[input.channelId] = [...list, message];
    }

    this.persistAndBroadcast();
    return message;
  }

  async markMessagesRead(channelId: string, userId: string, isDm?: boolean): Promise<void> {
    const map = isDm ? this.snapshot.dmMessagesByThread : this.snapshot.messagesByChannel;
    const list = map[channelId];
    if (!list) return;
    let changed = false;
    map[channelId] = list.map((m) => {
      const readers = m.readByIds ?? [m.authorId];
      if (!readers.includes(userId)) {
        changed = true;
        return { ...m, readByIds: [...readers, userId] };
      }
      return m;
    });
    if (changed) this.persistAndBroadcast();
  }

  async toggleStarMessage(messageId: string): Promise<void> {
    const list = this.snapshot.starredMessageIds ?? [];
    this.snapshot.starredMessageIds = list.includes(messageId)
      ? list.filter((id) => id !== messageId)
      : [messageId, ...list];
    this.persistAndBroadcast();
  }

  private getMap(isDm?: boolean, isThread?: boolean): Record<string, Message[]> {
    if (isThread) return this.snapshot.messagesByThread;
    if (isDm) return this.snapshot.dmMessagesByThread;
    return this.snapshot.messagesByChannel;
  }

  async editMessage(channelId: string, messageId: string, content: string, isDm?: boolean, isThread?: boolean): Promise<void> {
    const map = this.getMap(isDm, isThread);
    const list = map[channelId];
    if (!list) return;
    map[channelId] = list.map((m) => (m.id === messageId ? { ...m, content, editedAt: new Date().toISOString() } : m));
    this.persistAndBroadcast();
  }

  async deleteMessage(channelId: string, messageId: string, isDm?: boolean, actorId?: string, serverId?: string, isThread?: boolean): Promise<void> {
    const map = this.getMap(isDm, isThread);
    const list = map[channelId];
    if (!list) return;
    const target = list.find((m) => m.id === messageId);
    map[channelId] = list.filter((m) => m.id !== messageId);
    if (serverId && actorId && target && target.authorId !== actorId) {
      this.pushAudit(serverId, actorId, 'MESSAGE_DELETE', 'Moderator deleted a message', target.authorId);
    }
    this.persistAndBroadcast();
  }

  async togglePinMessage(channelId: string, messageId: string, isDm?: boolean, actorId?: string, serverId?: string): Promise<void> {
    const map = this.getMap(isDm, false);
    const list = map[channelId];
    if (!list) return;
    let nextPinned = false;
    map[channelId] = list.map((m) => {
      if (m.id === messageId) {
        nextPinned = !m.pinned;
        return { ...m, pinned: nextPinned };
      }
      return m;
    });
    if (serverId && actorId) {
      this.pushAudit(serverId, actorId, nextPinned ? 'MESSAGE_PIN' : 'MESSAGE_UNPIN', 'Toggled pinned message');
    }
    this.persistAndBroadcast();
  }

  async toggleReaction(channelId: string, messageId: string, emoji: string, userId: string, isDm?: boolean, emojiImageUrl?: string, isThread?: boolean): Promise<void> {
    const map = this.getMap(isDm, isThread);
    const list = map[channelId];
    if (!list) return;
    map[channelId] = list.map((m) => {
      if (m.id !== messageId) return m;
      const existing = m.reactions.find((r) => r.emoji === emoji);
      let nextReactions = m.reactions;
      if (existing) {
        const has = existing.userIds.includes(userId);
        const userIds = has ? existing.userIds.filter((id) => id !== userId) : [...existing.userIds, userId];
        nextReactions =
          userIds.length === 0
            ? m.reactions.filter((r) => r.emoji !== emoji)
            : m.reactions.map((r) => (r.emoji === emoji ? { ...r, userIds } : r));
      } else {
        nextReactions = [...m.reactions, { emoji, emojiImageUrl, userIds: [userId] }];
      }
      return { ...m, reactions: nextReactions };
    });
    this.persistAndBroadcast();
  }

  async votePoll(channelId: string, messageId: string, optionId: string, userId: string, isDm?: boolean): Promise<void> {
    const map = this.getMap(isDm, false);
    const list = map[channelId];
    if (!list) return;
    map[channelId] = list.map((m) => {
      if (m.id !== messageId || !m.poll) return m;
      const poll = m.poll;
      const nextOptions = poll.options.map((opt) => {
        if (opt.id === optionId) {
          const already = opt.voterIds.includes(userId);
          return { ...opt, voterIds: already ? opt.voterIds.filter((id) => id !== userId) : [...opt.voterIds, userId] };
        }
        return poll.multiSelect ? opt : { ...opt, voterIds: opt.voterIds.filter((id) => id !== userId) };
      });
      return { ...m, poll: { ...poll, options: nextOptions } };
    });
    this.persistAndBroadcast();
  }

  async createThread(input: { serverId: string; channelId: string; parentMessageId?: string; name: string; creatorId: string }): Promise<Thread> {
    const thread: Thread = {
      id: uid('thr'),
      serverId: input.serverId,
      channelId: input.channelId,
      parentMessageId: input.parentMessageId,
      name: input.name.trim(),
      creatorId: input.creatorId,
      archived: false,
      locked: false,
      createdAt: new Date().toISOString(),
    };
    this.snapshot.threads.unshift(thread);
    this.snapshot.messagesByThread[thread.id] = [];
    if (input.parentMessageId) {
      const list = this.snapshot.messagesByChannel[input.channelId] ?? [];
      this.snapshot.messagesByChannel[input.channelId] = list.map((m) =>
        m.id === input.parentMessageId ? { ...m, threadId: thread.id } : m
      );
    }
    this.persistAndBroadcast();
    return thread;
  }

  async toggleThreadLock(threadId: string): Promise<void> {
    this.snapshot.threads = this.snapshot.threads.map((t) => (t.id === threadId ? { ...t, locked: !t.locked } : t));
    this.persistAndBroadcast();
  }

  async createForumPost(input: { serverId: string; channelId: string; title: string; body: string; tags: string[]; authorId: string }): Promise<ForumPost> {
    const threadId = uid('thr');
    const nowIso = new Date().toISOString();
    this.snapshot.threads.unshift({
      id: threadId,
      serverId: input.serverId,
      channelId: input.channelId,
      name: input.title.trim(),
      creatorId: input.authorId,
      archived: false,
      locked: false,
      createdAt: nowIso,
    });
    this.snapshot.messagesByThread[threadId] = [];
    const post: ForumPost = {
      id: uid('post'),
      serverId: input.serverId,
      channelId: input.channelId,
      title: input.title.trim(),
      body: input.body.trim(),
      authorId: input.authorId,
      tags: input.tags,
      upvoteUserIds: [input.authorId],
      pinned: false,
      locked: false,
      threadId,
      createdAt: nowIso,
    };
    this.snapshot.forumPosts.unshift(post);
    this.persistAndBroadcast();
    return post;
  }

  async toggleForumUpvote(postId: string, userId: string): Promise<void> {
    this.snapshot.forumPosts = this.snapshot.forumPosts.map((p) => {
      if (p.id !== postId) return p;
      const has = p.upvoteUserIds.includes(userId);
      return { ...p, upvoteUserIds: has ? p.upvoteUserIds.filter((id) => id !== userId) : [...p.upvoteUserIds, userId] };
    });
    this.persistAndBroadcast();
  }

  async sendFriendRequest(
    fromUserId: string,
    codeOrUsername: string
  ): Promise<{ ok: boolean; autoAccepted?: boolean; targetName?: string; error?: string }> {
    const raw = codeOrUsername.trim();
    const cleanHandle = raw.toLowerCase().replace(/^@+/, '');
    const cleanCode = raw.toUpperCase().replace(/\s+/g, '');

    const target = Object.values(this.snapshot.users).find(
      (u) =>
        !u.isBot &&
        (u.friendCode.toUpperCase() === cleanCode ||
          u.friendCode.replace(/-/g, '').toUpperCase() === cleanCode.replace(/-/g, '') ||
          u.username.toLowerCase() === cleanHandle)
    );
    if (!target) {
      return { ok: false, error: 'No user found with that Friend Code or username.' };
    }
    if (target.id === fromUserId) {
      return { ok: false, error: 'That is your own Friend Code!' };
    }

    const myFriends = this.snapshot.friendsByUser[fromUserId] ?? [];
    if (myFriends.includes(target.id)) {
      return { ok: false, error: `You are already friends with ${target.displayName}.` };
    }

    // Check if they already sent us a request -> accept immediately!
    const reversePending = this.snapshot.friendRequests.find(
      (r) => r.fromUserId === target.id && r.toUserId === fromUserId && r.status === 'pending'
    );
    const isSeedDemoPeer = ['usr_maya', 'usr_kai', 'usr_alex'].includes(target.id);

    if (reversePending || isSeedDemoPeer) {
      if (reversePending) reversePending.status = 'accepted';
      this.addFriendshipPair(fromUserId, target.id);
      this.persistAndBroadcast();
      return { ok: true, autoAccepted: true, targetName: target.displayName };
    }

    const alreadyPending = this.snapshot.friendRequests.find(
      (r) => r.fromUserId === fromUserId && r.toUserId === target.id && r.status === 'pending'
    );
    if (alreadyPending) {
      return { ok: false, error: `Friend request already sent to ${target.displayName}.` };
    }

    const req: FriendRequest = {
      id: uid('freq'),
      fromUserId,
      toUserId: target.id,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.snapshot.friendRequests.unshift(req);
    this.persistAndBroadcast();
    return { ok: true, autoAccepted: false, targetName: target.displayName };
  }

  private addFriendshipPair(a: string, b: string): void {
    const aList = this.snapshot.friendsByUser[a] ?? [];
    const bList = this.snapshot.friendsByUser[b] ?? [];
    this.snapshot.friendsByUser[a] = Array.from(new Set([...aList, b]));
    this.snapshot.friendsByUser[b] = Array.from(new Set([...bList, a]));
    this.snapshot.safetyPrefs.friendIds = Array.from(
      new Set([...this.snapshot.safetyPrefs.friendIds, a, b])
    );
  }

  async respondFriendRequest(requestId: string, accept: boolean): Promise<void> {
    const req = this.snapshot.friendRequests.find((r) => r.id === requestId);
    if (!req) return;
    req.status = accept ? 'accepted' : 'declined';
    if (accept) {
      this.addFriendshipPair(req.fromUserId, req.toUserId);
    }
    this.persistAndBroadcast();
  }

  async removeFriend(userId: string, friendId: string): Promise<void> {
    this.snapshot.friendsByUser[userId] = (this.snapshot.friendsByUser[userId] ?? []).filter(
      (id) => id !== friendId
    );
    this.snapshot.friendsByUser[friendId] = (this.snapshot.friendsByUser[friendId] ?? []).filter(
      (id) => id !== userId
    );
    this.snapshot.safetyPrefs.friendIds = this.snapshot.safetyPrefs.friendIds.filter(
      (id) => id !== friendId
    );
    this.persistAndBroadcast();
  }

  async postStatusUpdate(input: {
    authorId: string;
    text: string;
    backgroundStyle: string;
    imageUrl?: string;
  }): Promise<StatusUpdate> {
    const nowMs = Date.now();
    const status: StatusUpdate = {
      id: uid('st'),
      authorId: input.authorId,
      text: input.text.trim(),
      backgroundStyle: input.backgroundStyle,
      imageUrl: input.imageUrl,
      viewedByIds: [input.authorId],
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + 24 * 3_600_000).toISOString(),
    };
    this.snapshot.statusUpdates = [status, ...(this.snapshot.statusUpdates ?? [])];
    this.persistAndBroadcast();
    return status;
  }

  async markStatusViewed(statusId: string, userId: string): Promise<void> {
    let changed = false;
    this.snapshot.statusUpdates = (this.snapshot.statusUpdates ?? []).map((st) => {
      if (st.id === statusId && !st.viewedByIds.includes(userId)) {
        changed = true;
        return { ...st, viewedByIds: [...st.viewedByIds, userId] };
      }
      return st;
    });
    if (changed) this.persistAndBroadcast();
  }

  async deleteStatusUpdate(statusId: string): Promise<void> {
    this.snapshot.statusUpdates = (this.snapshot.statusUpdates ?? []).filter(
      (st) => st.id !== statusId
    );
    this.persistAndBroadcast();
  }

  async getOrCreateDmThread(userA: string, userB: string): Promise<DmThread> {
    const existing = this.snapshot.dmThreads.find(
      (t) => t.participantIds.length === 2 && t.participantIds.includes(userA) && t.participantIds.includes(userB)
    );
    if (existing) return existing;
    const thread: DmThread = {
      id: uid('dm'),
      participantIds: [userA, userB],
      e2eeEnabled: true,
      disappearingSeconds: 0,
      createdAt: new Date().toISOString(),
      lastMessageAt: new Date().toISOString(),
    };
    this.snapshot.dmThreads.unshift(thread);
    this.snapshot.dmMessagesByThread[thread.id] = [];
    this.persistAndBroadcast();
    return thread;
  }

  async createGroupDm(name: string, participantIds: string[], iconEmoji?: string): Promise<DmThread> {
    const unique = Array.from(new Set(participantIds));
    const thread: DmThread = {
      id: uid('gdm'),
      name: name.trim() || 'Group Chat',
      iconEmoji: iconEmoji || '💬',
      participantIds: unique,
      e2eeEnabled: false,
      disappearingSeconds: 0,
      createdAt: new Date().toISOString(),
      lastMessageAt: new Date().toISOString(),
    };
    this.snapshot.dmThreads.unshift(thread);
    this.snapshot.dmMessagesByThread[thread.id] = [];
    this.persistAndBroadcast();
    return thread;
  }

  async toggleDmE2EE(threadId: string, enabled: boolean): Promise<void> {
    const thread = this.snapshot.dmThreads.find((t) => t.id === threadId);
    if (!thread) return;
    thread.e2eeEnabled = enabled;
    this.persistAndBroadcast();
  }

  async setDmDisappearing(threadId: string, seconds: number): Promise<void> {
    const thread = this.snapshot.dmThreads.find((t) => t.id === threadId);
    if (!thread) return;
    thread.disappearingSeconds = seconds;
    this.persistAndBroadcast();
  }

  async updateAutoMod(config: AutoModConfig, actorId: string): Promise<void> {
    this.snapshot.automodByServer[config.serverId] = { ...config };
    this.pushAudit(config.serverId, actorId, 'AUTOMOD_UPDATE', 'Updated AutoMod settings');
    this.persistAndBroadcast();
  }

  async toggleRaidLockdown(serverId: string, enabled: boolean, actorId: string): Promise<void> {
    const srv = this.snapshot.servers.find((s) => s.id === serverId);
    if (!srv) return;
    srv.raidLockdown = enabled;
    this.snapshot.channels = this.snapshot.channels.map((ch) =>
      ch.serverId === serverId && ch.type === 'text'
        ? { ...ch, slowmodeSeconds: enabled ? Math.max(ch.slowmodeSeconds, 15) : 0 }
        : ch
    );
    this.pushAudit(serverId, actorId, enabled ? 'RAID_LOCKDOWN_ON' : 'RAID_LOCKDOWN_OFF', enabled ? 'Paused invites + 15s slowmode' : 'Lifted Raid Lockdown');
    this.persistAndBroadcast();
  }

  async moderateMember(input: { serverId: string; actorId: string; targetUserId: string; action: 'timeout' | 'kick' | 'ban' | 'unban'; durationMinutes?: number; reason: string }): Promise<void> {
    const srv = this.snapshot.servers.find((s) => s.id === input.serverId);
    if (!srv) return;
    if (input.action === 'timeout') {
      const mins = input.durationMinutes ?? 10;
      const until = new Date(Date.now() + mins * 60_000).toISOString();
      this.snapshot.members = this.snapshot.members.map((m) =>
        m.serverId === input.serverId && m.userId === input.targetUserId ? { ...m, timeoutUntil: until } : m
      );
      this.pushAudit(input.serverId, input.actorId, `MEMBER_TIMEOUT_${mins}M`, input.reason, input.targetUserId);
    } else if (input.action === 'kick') {
      this.snapshot.members = this.snapshot.members.filter((m) => !(m.serverId === input.serverId && m.userId === input.targetUserId));
      this.pushAudit(input.serverId, input.actorId, 'MEMBER_KICK', input.reason, input.targetUserId);
    } else if (input.action === 'ban') {
      this.snapshot.members = this.snapshot.members.filter((m) => !(m.serverId === input.serverId && m.userId === input.targetUserId));
      if (!srv.bannedUserIds.includes(input.targetUserId)) srv.bannedUserIds.push(input.targetUserId);
      this.pushAudit(input.serverId, input.actorId, 'MEMBER_BAN', input.reason, input.targetUserId);
    } else if (input.action === 'unban') {
      srv.bannedUserIds = srv.bannedUserIds.filter((id) => id !== input.targetUserId);
      this.pushAudit(input.serverId, input.actorId, 'MEMBER_UNBAN', input.reason, input.targetUserId);
    }
    this.persistAndBroadcast();
  }

  async submitReport(reportInput: Omit<ModReport, 'id' | 'status' | 'createdAt'>): Promise<ModReport> {
    const report: ModReport = { ...reportInput, id: uid('rep'), status: 'open', createdAt: new Date().toISOString() };
    const list = this.snapshot.reportsByServer[report.serverId] ?? [];
    this.snapshot.reportsByServer[report.serverId] = [report, ...list];
    this.pushAudit(report.serverId, report.reporterId, 'REPORT_SUBMIT', report.reason, report.targetUserId);
    this.persistAndBroadcast();
    return report;
  }

  async resolveReport(serverId: string, reportId: string, status: 'resolved' | 'dismissed', actorId: string): Promise<void> {
    const list = this.snapshot.reportsByServer[serverId] ?? [];
    this.snapshot.reportsByServer[serverId] = list.map((r) => (r.id === reportId ? { ...r, status, resolvedBy: actorId } : r));
    this.pushAudit(serverId, actorId, `REPORT_${status.toUpperCase()}`, `Marked report ${status}`);
    this.persistAndBroadcast();
  }

  async addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<void> {
    this.pushAudit(entry.serverId, entry.actorId, entry.action, entry.reason, entry.targetId);
    this.persistAndBroadcast();
  }

  private pushAudit(serverId: string, actorId: string, action: string, reason: string, targetId?: string): void {
    const list = this.snapshot.auditLogsByServer[serverId] ?? [];
    this.snapshot.auditLogsByServer[serverId] = [
      { id: uid('aud'), serverId, actorId, targetId, action, reason, createdAt: new Date().toISOString() },
      ...list,
    ].slice(0, 200);
  }

  broadcastTyping(channelId: string, userId: string, isTyping: boolean): void {
    this.bc?.postMessage({ senderTab: this.tabId, event: { type: 'typing', channelId, userId, isTyping } });
  }

  sendSignal(packet: SignalPacket): void {
    this.bc?.postMessage({ senderTab: this.tabId, event: { type: 'signal', packet } });
  }
}
