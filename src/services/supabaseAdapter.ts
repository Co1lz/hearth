import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type {
  AuditLogEntry,
  AutoModConfig,
  Channel,
  ChannelType,
  CustomEmoji,
  DmThread,
  ForumPost,
  HearthSnapshot,
  Invite,
  Message,
  MessageAttachment,
  MessageReaction,
  ModReport,
  PermissionKey,
  PollData,
  Role,
  Server,
  ServerMember,
  SignalPacket,
  SoundboardClip,
  StatusUpdate,
  Thread,
  UserProfile,
  UserSafetyPrefs,
  VoiceNoteData,
} from '../types';
import type { AdapterEvent, AdapterListener, DataAdapter } from './adapter';
import { getSupabaseClient } from './supabaseClient';
import { ensureUserE2EEKeyPair } from './cryptoE2EE';
import { generateFriendCode, generateInviteCode, uid } from '../utils/format';

const DEFAULT_SAFETY_PREFS: UserSafetyPrefs = {
  dmsFromMutualsOnly: true,
  phishingShieldEnabled: true,
  mediaSpoilerNonFriends: true,
  mediaSpoilerNewAccountsDays: 7,
  friendIds: [],
};

function emptySnapshot(): HearthSnapshot {
  return {
    users: {},
    friendRequests: [],
    friendsByUser: {},
    statusUpdates: [],
    starredMessageIds: [],
    servers: [],
    members: [],
    roles: [],
    channels: [],
    messagesByChannel: {},
    threads: [],
    messagesByThread: {},
    forumPosts: [],
    dmThreads: [],
    dmMessagesByThread: {},
    invites: [],
    automodByServer: {},
    auditLogsByServer: {},
    reportsByServer: {},
    blockedUserIds: [],
    safetyPrefs: { ...DEFAULT_SAFETY_PREFS },
  };
}

export class SupabaseAdapter implements DataAdapter {
  readonly mode = 'supabase' as const;
  private client: SupabaseClient;
  private listeners = new Set<AdapterListener>();
  private currentUserId: string | null = null;
  private dbChannel: RealtimeChannel | null = null;
  private signalChannel: RealtimeChannel | null = null;
  private refreshTimer: number | null = null;

  constructor() {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase configuration is missing.');
    this.client = client;
  }

  private emit(event: AdapterEvent): void {
    for (const l of this.listeners) l(event);
  }

  async initialize(): Promise<{ snapshot: HearthSnapshot; currentUserId: string | null }> {
    const { data: sessionData } = await this.client.auth.getSession();
    this.currentUserId = sessionData.session?.user?.id ?? null;
    if (this.currentUserId) {
      await this.ensurePublicKeyPublished(this.currentUserId);
      await this.setupRealtime();
    }
    const snapshot = this.currentUserId ? await this.fetchSnapshot() : emptySnapshot();
    return { snapshot, currentUserId: this.currentUserId };
  }

  private async ensurePublicKeyPublished(userId: string): Promise<void> {
    try {
      const { publicKeyJwk } = await ensureUserE2EEKeyPair(userId);
      await this.client.from('profiles').update({ public_key_jwk: publicKeyJwk }).eq('id', userId).is('public_key_jwk', null);
    } catch {
      // ignore
    }
  }

  private scheduleRefresh(): void {
    if (this.refreshTimer) window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(async () => {
      if (!this.currentUserId) return;
      try {
        const snapshot = await this.fetchSnapshot();
        this.emit({ type: 'snapshot:sync', snapshot });
      } catch (err) {
        console.warn('[HEARTH Supabase] Refresh failed:', err);
      }
    }, 180);
  }

  private async setupRealtime(): Promise<void> {
    this.teardownRealtime();
    const tables = [
      'messages', 'dm_messages', 'reactions', 'servers', 'channels',
      'server_members', 'roles', 'dm_threads', 'audit_logs', 'reports',
      'automod_rules', 'threads', 'forum_posts',
    ];
    let ch = this.client.channel('hearth-db-changes');
    for (const table of tables) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => this.scheduleRefresh());
    }
    this.dbChannel = ch.subscribe();

    this.signalChannel = this.client
      .channel('hearth-realtime-bus', { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload?.channelId && payload?.userId) {
          this.emit({ type: 'typing', channelId: payload.channelId, userId: payload.userId, isTyping: Boolean(payload.isTyping) });
        }
      })
      .on('broadcast', { event: 'signal' }, ({ payload }) => {
        if (payload) this.emit({ type: 'signal', packet: payload as SignalPacket });
      })
      .subscribe();
  }

  private teardownRealtime(): void {
    if (this.dbChannel) {
      this.client.removeChannel(this.dbChannel);
      this.dbChannel = null;
    }
    if (this.signalChannel) {
      this.client.removeChannel(this.signalChannel);
      this.signalChannel = null;
    }
  }

  private async fetchSnapshot(): Promise<HearthSnapshot> {
    const [
      profilesRes, serversRes, membersRes, rolesRes, channelsRes,
      messagesRes, reactionsRes, dmThreadsRes, dmMessagesRes, invitesRes,
      automodRes, auditRes, reportsRes, threadsRes, forumPostsRes,
    ] = await Promise.all([
      this.client.from('profiles').select('*'),
      this.client.from('servers').select('*').order('created_at', { ascending: true }),
      this.client.from('server_members').select('*'),
      this.client.from('roles').select('*'),
      this.client.from('channels').select('*').order('position', { ascending: true }),
      this.client.from('messages').select('*').order('created_at', { ascending: true }).limit(500),
      this.client.from('reactions').select('*'),
      this.client.from('dm_threads').select('*').order('last_message_at', { ascending: false }),
      this.client.from('dm_messages').select('*').order('created_at', { ascending: true }).limit(400),
      this.client.from('invites').select('*').order('created_at', { ascending: false }),
      this.client.from('automod_rules').select('*'),
      this.client.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
      this.client.from('reports').select('*').order('created_at', { ascending: false }).limit(100),
      this.client.from('threads').select('*').order('created_at', { ascending: false }),
      this.client.from('forum_posts').select('*').order('created_at', { ascending: false }),
    ]);

    const snap = emptySnapshot();

    for (const row of profilesRes.data ?? []) {
      const profile: UserProfile = {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        friendCode: row.friend_code || `UC-${row.id.slice(0, 4).toUpperCase()}-${row.id.slice(4, 8).toUpperCase()}`,
        avatarUrl: row.avatar_url || '💬',
        avatarAnimated: Boolean(row.avatar_animated),
        bannerStyle: row.banner_style,
        bannerAnimated: Boolean(row.banner_animated),
        bio: row.bio || '',
        status: row.status || 'online',
        customStatus: row.custom_status || undefined,
        accentColor: row.accent_color || undefined,
        createdAt: row.created_at,
        isBot: Boolean(row.is_bot),
        publicKeyJwk: row.public_key_jwk || undefined,
      };
      snap.users[profile.id] = profile;
      if (profile.id === this.currentUserId) {
        snap.safetyPrefs = { ...DEFAULT_SAFETY_PREFS, ...(row.safety_prefs || {}) };
        snap.blockedUserIds = row.blocked_user_ids || [];
      }
    }

    snap.servers = (serversRes.data ?? []).map((r): Server => ({
      id: r.id,
      name: r.name,
      description: r.description || '',
      iconUrl: r.icon_url || '🔥',
      bannerStyle: r.banner_style,
      ownerId: r.owner_id,
      raidLockdown: Boolean(r.raid_lockdown),
      createdAt: r.created_at,
      emojis: (r.emojis as CustomEmoji[]) || [],
      soundboard: (r.soundboard as SoundboardClip[]) || [],
      bannedUserIds: r.banned_user_ids || [],
    }));

    snap.members = (membersRes.data ?? []).map((r): ServerMember => ({
      serverId: r.server_id,
      userId: r.user_id,
      roleIds: r.role_ids || [],
      joinedAt: r.joined_at,
      timeoutUntil: r.timeout_until,
      nickname: r.nickname || undefined,
    }));

    snap.roles = (rolesRes.data ?? []).map((r): Role => ({
      id: r.id,
      serverId: r.server_id,
      name: r.name,
      color: r.color,
      position: r.position,
      permissions: (r.permissions || []) as PermissionKey[],
    }));

    snap.channels = (channelsRes.data ?? []).map((r): Channel => ({
      id: r.id,
      serverId: r.server_id,
      name: r.name,
      type: r.type === 'forum' || r.type === 'voice' ? r.type : 'text',
      category: r.category,
      topic: r.topic || undefined,
      slowmodeSeconds: r.slowmode_seconds || 0,
      position: r.position || 0,
    }));

    const rxnByMsg = new Map<string, MessageReaction[]>();
    for (const r of reactionsRes.data ?? []) {
      const list = rxnByMsg.get(r.message_id) ?? [];
      const existing = list.find((item) => item.emoji === r.emoji);
      if (existing) {
        if (!existing.userIds.includes(r.user_id)) existing.userIds.push(r.user_id);
      } else {
        list.push({ emoji: r.emoji, emojiImageUrl: r.emoji_image_url || undefined, userIds: [r.user_id] });
      }
      rxnByMsg.set(r.message_id, list);
    }

    for (const r of messagesRes.data ?? []) {
      const msg: Message = {
        id: r.id,
        channelId: r.channel_id,
        serverId: r.server_id,
        authorId: r.author_id,
        content: r.content || '',
        attachments: (r.attachments as MessageAttachment[]) || [],
        reactions: rxnByMsg.get(r.id) ?? [],
        replyToId: r.reply_to_id,
        threadId: r.thread_id || null,
        poll: r.poll || null,
        pinned: Boolean(r.pinned),
        editedAt: r.edited_at,
        createdAt: r.created_at,
      };
      if (r.is_thread) {
        if (!snap.messagesByThread[msg.channelId]) snap.messagesByThread[msg.channelId] = [];
        snap.messagesByThread[msg.channelId].push(msg);
      } else {
        if (!snap.messagesByChannel[msg.channelId]) snap.messagesByChannel[msg.channelId] = [];
        snap.messagesByChannel[msg.channelId].push(msg);
      }
    }

    snap.threads = (threadsRes.data ?? []).map((r): Thread => ({
      id: r.id,
      serverId: r.server_id,
      channelId: r.channel_id,
      parentMessageId: r.parent_message_id || undefined,
      name: r.name,
      creatorId: r.creator_id,
      archived: Boolean(r.archived),
      locked: Boolean(r.locked),
      createdAt: r.created_at,
    }));

    snap.forumPosts = (forumPostsRes.data ?? []).map((r): ForumPost => ({
      id: r.id,
      serverId: r.server_id,
      channelId: r.channel_id,
      title: r.title,
      body: r.body,
      authorId: r.author_id,
      tags: r.tags || [],
      upvoteUserIds: r.upvote_user_ids || [],
      pinned: Boolean(r.pinned),
      locked: Boolean(r.locked),
      threadId: r.thread_id,
      createdAt: r.created_at,
    }));

    snap.dmThreads = (dmThreadsRes.data ?? []).map((r): DmThread => ({
      id: r.id,
      name: r.name || undefined,
      participantIds: r.participant_ids?.length ? r.participant_ids : [r.participant_a, r.participant_b],
      e2eeEnabled: Boolean(r.e2ee_enabled),
      createdAt: r.created_at,
      lastMessageAt: r.last_message_at,
    }));

    for (const r of dmMessagesRes.data ?? []) {
      const msg: Message = {
        id: r.id,
        channelId: r.thread_id,
        authorId: r.author_id,
        content: r.content || '',
        attachments: (r.attachments as MessageAttachment[]) || [],
        reactions: rxnByMsg.get(r.id) ?? [],
        replyToId: r.reply_to_id,
        poll: r.poll || null,
        pinned: Boolean(r.pinned),
        editedAt: r.edited_at,
        createdAt: r.created_at,
        isEncrypted: Boolean(r.is_encrypted),
        ciphertext: r.ciphertext || undefined,
        iv: r.iv || undefined,
        senderPublicKeyJwk: r.sender_public_key_jwk || undefined,
      };
      if (!snap.dmMessagesByThread[msg.channelId]) snap.dmMessagesByThread[msg.channelId] = [];
      snap.dmMessagesByThread[msg.channelId].push(msg);
    }

    snap.invites = (invitesRes.data ?? []).map((r): Invite => ({
      code: r.code,
      serverId: r.server_id,
      creatorId: r.creator_id,
      maxUses: r.max_uses,
      uses: r.uses || 0,
      expiresAt: r.expires_at,
      revoked: Boolean(r.revoked),
      createdAt: r.created_at,
    }));

    for (const r of automodRes.data ?? []) {
      snap.automodByServer[r.server_id] = {
        serverId: r.server_id,
        enabled: Boolean(r.enabled),
        blockedWords: r.blocked_words || [],
        blockedRegex: r.blocked_regex || [],
        blockInvites: Boolean(r.block_invites),
        rateLimitMaxMessages: r.rate_limit_max_messages || 6,
        rateLimitWindowSeconds: r.rate_limit_window_seconds || 10,
        action: r.action === 'flag' ? 'flag' : 'block',
      };
    }

    for (const r of auditRes.data ?? []) {
      const entry: AuditLogEntry = {
        id: r.id,
        serverId: r.server_id,
        actorId: r.actor_id,
        targetId: r.target_id || undefined,
        action: r.action,
        reason: r.reason || '',
        createdAt: r.created_at,
      };
      if (!snap.auditLogsByServer[r.server_id]) snap.auditLogsByServer[r.server_id] = [];
      snap.auditLogsByServer[r.server_id].push(entry);
    }

    for (const r of reportsRes.data ?? []) {
      const rep: ModReport = {
        id: r.id,
        serverId: r.server_id,
        reporterId: r.reporter_id,
        targetUserId: r.target_user_id,
        messageId: r.message_id || undefined,
        messageSnippet: r.message_snippet || undefined,
        reason: r.reason,
        status: r.status,
        resolvedBy: r.resolved_by || undefined,
        createdAt: r.created_at,
      };
      if (!snap.reportsByServer[r.server_id]) snap.reportsByServer[r.server_id] = [];
      snap.reportsByServer[r.server_id].push(rep);
    }

    return snap;
  }

  subscribe(listener: AdapterListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    this.teardownRealtime();
    if (this.refreshTimer) window.clearTimeout(this.refreshTimer);
    this.listeners.clear();
  }

  getCurrentUserId(): string | null {
    return this.currentUserId;
  }

  async signIn(email: string, password: string): Promise<UserProfile> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error || !data.user) throw new Error(error?.message || 'Sign in failed');
    this.currentUserId = data.user.id;
    await this.ensurePublicKeyPublished(data.user.id);
    await this.setupRealtime();
    const snap = await this.fetchSnapshot();
    this.emit({ type: 'snapshot:sync', snapshot: snap });
    return snap.users[data.user.id];
  }

  async signUp(
    email: string,
    password: string,
    username: string,
    displayName: string
  ): Promise<{ profile?: UserProfile; needsEmailVerification?: boolean }> {
    const { data, error } = await this.client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
        data: { username, display_name: displayName },
      },
    });
    if (error || !data.user) throw new Error(error?.message || 'Sign up failed');

    // If Supabase has Confirm Email enabled, session will be null until verified
    if (!data.session) {
      return { needsEmailVerification: true };
    }

    this.currentUserId = data.user.id;
    const { publicKeyJwk } = await ensureUserE2EEKeyPair(data.user.id);
    await this.client
      .from('profiles')
      .upsert({ id: data.user.id, username, display_name: displayName, public_key_jwk: publicKeyJwk });
    await this.setupRealtime();
    const snap = await this.fetchSnapshot();
    this.emit({ type: 'snapshot:sync', snapshot: snap });
    return { profile: snap.users[data.user.id], needsEmailVerification: false };
  }

  async resendCloudVerification(email: string): Promise<{ ok: boolean; error?: string }> {
    const { error } = await this.client.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async changeAccountPassword(
    _userId: string,
    _currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> {
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async signOut(): Promise<void> {
    await this.client.auth.signOut();
    this.currentUserId = null;
    this.teardownRealtime();
    this.emit({ type: 'snapshot:sync', snapshot: emptySnapshot() });
  }

  async updateProfile(userId: string, patch: Partial<UserProfile>): Promise<void> {
    const payload: Record<string, unknown> = {};
    if (patch.displayName !== undefined) payload.display_name = patch.displayName;
    if (patch.avatarUrl !== undefined) payload.avatar_url = patch.avatarUrl;
    if (patch.avatarAnimated !== undefined) payload.avatar_animated = patch.avatarAnimated;
    if (patch.bannerStyle !== undefined) payload.banner_style = patch.bannerStyle;
    if (patch.bannerAnimated !== undefined) payload.banner_animated = patch.bannerAnimated;
    if (patch.bio !== undefined) payload.bio = patch.bio;
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.customStatus !== undefined) payload.custom_status = patch.customStatus;
    if (patch.publicKeyJwk !== undefined) payload.public_key_jwk = patch.publicKeyJwk;
    await this.client.from('profiles').update(payload).eq('id', userId);
    this.scheduleRefresh();
  }

  async updateSafetyPrefs(prefs: UserSafetyPrefs): Promise<void> {
    if (!this.currentUserId) return;
    await this.client.from('profiles').update({ safety_prefs: prefs }).eq('id', this.currentUserId);
    this.scheduleRefresh();
  }

  async toggleBlockUser(targetUserId: string): Promise<void> {
    if (!this.currentUserId) return;
    const { data } = await this.client.from('profiles').select('blocked_user_ids').eq('id', this.currentUserId).single();
    const list: string[] = data?.blocked_user_ids || [];
    const next = list.includes(targetUserId) ? list.filter((id) => id !== targetUserId) : [...list, targetUserId];
    await this.client.from('profiles').update({ blocked_user_ids: next }).eq('id', this.currentUserId);
    this.scheduleRefresh();
  }

  async createServer(input: { name: string; description: string; iconUrl: string; bannerStyle: string; ownerId: string }): Promise<Server> {
    const serverId = uid('srv');
    const { error } = await this.client.from('servers').insert({
      id: serverId, name: input.name.trim(), description: input.description.trim(),
      icon_url: input.iconUrl, banner_style: input.bannerStyle, owner_id: input.ownerId,
    });
    if (error) throw new Error(error.message);
    const roleId = uid('role');
    await this.client.from('server_members').insert({ server_id: serverId, user_id: input.ownerId, role_ids: [roleId] });
    await this.client.from('roles').insert({
      id: roleId, server_id: serverId, name: 'Owner', color: '#f97316', position: 100,
      permissions: ['admin', 'manage_channels', 'manage_messages', 'moderate_members', 'manage_roles', 'create_invites'],
    });
    await this.client.from('channels').insert([
      { id: uid('ch'), server_id: serverId, name: 'general', type: 'text', category: 'Text Channels', position: 0 },
      { id: uid('ch'), server_id: serverId, name: 'Voice Lounge', type: 'voice', category: 'Voice Channels', position: 1 },
    ]);
    await this.client.from('automod_rules').insert({ server_id: serverId });
    this.scheduleRefresh();
    return {
      id: serverId, name: input.name.trim(), description: input.description.trim(),
      iconUrl: input.iconUrl, bannerStyle: input.bannerStyle, ownerId: input.ownerId,
      raidLockdown: false, createdAt: new Date().toISOString(), emojis: [], soundboard: [], bannedUserIds: [],
    };
  }

  async updateServer(serverId: string, patch: Partial<Server>, actorId: string): Promise<void> {
    const payload: Record<string, unknown> = {};
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.iconUrl !== undefined) payload.icon_url = patch.iconUrl;
    if (patch.bannerStyle !== undefined) payload.banner_style = patch.bannerStyle;
    if (patch.raidLockdown !== undefined) payload.raid_lockdown = patch.raidLockdown;
    if (patch.emojis !== undefined) payload.emojis = patch.emojis;
    if (patch.soundboard !== undefined) payload.soundboard = patch.soundboard;
    await this.client.from('servers').update(payload).eq('id', serverId);
    await this.addAuditLog({ serverId, actorId, action: 'SERVER_UPDATE', reason: 'Updated server settings' });
    this.scheduleRefresh();
  }

  async createChannel(input: { serverId: string; name: string; type: ChannelType; category: string; topic?: string; slowmodeSeconds?: number }): Promise<Channel> {
    const id = uid('ch');
    const cleanName = input.type === 'voice' ? input.name.trim() : input.name.trim().toLowerCase().replace(/\s+/g, '-');
    await this.client.from('channels').insert({
      id, server_id: input.serverId, name: cleanName, type: input.type,
      category: input.category, topic: input.topic ?? null, slowmode_seconds: input.slowmodeSeconds ?? 0, position: 99,
    });
    this.scheduleRefresh();
    return { id, serverId: input.serverId, name: cleanName, type: input.type, category: input.category, topic: input.topic, slowmodeSeconds: input.slowmodeSeconds ?? 0, position: 99 };
  }

  async updateChannel(channelId: string, patch: Partial<Channel>): Promise<void> {
    const payload: Record<string, unknown> = {};
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.topic !== undefined) payload.topic = patch.topic;
    if (patch.slowmodeSeconds !== undefined) payload.slowmode_seconds = patch.slowmodeSeconds;
    await this.client.from('channels').update(payload).eq('id', channelId);
    this.scheduleRefresh();
  }

  async deleteChannel(channelId: string, serverId: string, actorId: string): Promise<void> {
    await this.client.from('channels').delete().eq('id', channelId);
    await this.addAuditLog({ serverId, actorId, action: 'CHANNEL_DELETE', reason: `Deleted channel ${channelId}` });
    this.scheduleRefresh();
  }

  async addCustomEmoji(serverId: string, emoji: Omit<CustomEmoji, 'id' | 'serverId'>): Promise<CustomEmoji> {
    const { data } = await this.client.from('servers').select('emojis').eq('id', serverId).single();
    const list: CustomEmoji[] = (data?.emojis as CustomEmoji[]) || [];
    const created: CustomEmoji = { id: uid('emoji'), serverId, name: emoji.name.toLowerCase().replace(/[^a-z0-9_]/g, '_'), imageUrl: emoji.imageUrl, animated: emoji.animated };
    await this.client.from('servers').update({ emojis: [...list, created] }).eq('id', serverId);
    this.scheduleRefresh();
    return created;
  }

  async deleteCustomEmoji(serverId: string, emojiId: string): Promise<void> {
    const { data } = await this.client.from('servers').select('emojis').eq('id', serverId).single();
    const list: CustomEmoji[] = ((data?.emojis as CustomEmoji[]) || []).filter((e) => e.id !== emojiId);
    await this.client.from('servers').update({ emojis: list }).eq('id', serverId);
    this.scheduleRefresh();
  }

  async addSoundboardClip(serverId: string, clip: Omit<SoundboardClip, 'id' | 'serverId'>): Promise<SoundboardClip> {
    const { data } = await this.client.from('servers').select('soundboard').eq('id', serverId).single();
    const list: SoundboardClip[] = (data?.soundboard as SoundboardClip[]) || [];
    const created: SoundboardClip = { ...clip, id: uid('snd'), serverId };
    await this.client.from('servers').update({ soundboard: [...list, created] }).eq('id', serverId);
    this.scheduleRefresh();
    return created;
  }

  async deleteSoundboardClip(serverId: string, clipId: string): Promise<void> {
    const { data } = await this.client.from('servers').select('soundboard').eq('id', serverId).single();
    const list: SoundboardClip[] = ((data?.soundboard as SoundboardClip[]) || []).filter((c) => c.id !== clipId);
    await this.client.from('servers').update({ soundboard: list }).eq('id', serverId);
    this.scheduleRefresh();
  }

  async upsertRole(serverId: string, roleInput: Omit<Role, 'id' | 'serverId'> & { id?: string }): Promise<Role> {
    const id = roleInput.id || uid('role');
    await this.client.from('roles').upsert({ id, server_id: serverId, name: roleInput.name, color: roleInput.color, position: roleInput.position, permissions: roleInput.permissions });
    this.scheduleRefresh();
    return { ...roleInput, id, serverId };
  }

  async deleteRole(_serverId: string, roleId: string): Promise<void> {
    await this.client.from('roles').delete().eq('id', roleId);
    this.scheduleRefresh();
  }

  async assignMemberRoles(serverId: string, userId: string, roleIds: string[], actorId: string): Promise<void> {
    await this.client.from('server_members').update({ role_ids: roleIds }).eq('server_id', serverId).eq('user_id', userId);
    await this.addAuditLog({ serverId, actorId, targetId: userId, action: 'ROLE_ASSIGN', reason: 'Updated member roles' });
    this.scheduleRefresh();
  }

  async createInvite(input: { serverId: string; creatorId: string; maxUses: number | null; expiresInHours: number | null }): Promise<Invite> {
    const code = generateInviteCode();
    const expiresAt = input.expiresInHours ? new Date(Date.now() + input.expiresInHours * 3_600_000).toISOString() : null;
    await this.client.from('invites').insert({ code, server_id: input.serverId, creator_id: input.creatorId, max_uses: input.maxUses, expires_at: expiresAt });
    this.scheduleRefresh();
    return { code, serverId: input.serverId, creatorId: input.creatorId, maxUses: input.maxUses, uses: 0, expiresAt, createdAt: new Date().toISOString() };
  }

  async revokeInvite(code: string, serverId: string, actorId: string): Promise<void> {
    await this.client.from('invites').update({ revoked: true }).eq('code', code);
    await this.addAuditLog({ serverId, actorId, action: 'INVITE_REVOKE', reason: `Revoked invite ${code}` });
    this.scheduleRefresh();
  }

  async joinServerByInvite(code: string, userId: string): Promise<{ ok: boolean; serverId?: string; error?: string }> {
    const cleaned = code.trim().toUpperCase().replace(/^.*\/INVITE\//, '');
    const { data: inv } = await this.client.from('invites').select('*').eq('code', cleaned).eq('revoked', false).single();
    if (!inv) return { ok: false, error: 'Invite not found or revoked.' };
    if (inv.expires_at && new Date(inv.expires_at).getTime() < Date.now()) return { ok: false, error: 'Invite has expired.' };
    if (inv.max_uses !== null && inv.uses >= inv.max_uses) return { ok: false, error: 'Invite reached max uses.' };
    const { error } = await this.client.from('server_members').upsert({ server_id: inv.server_id, user_id: userId });
    if (error) return { ok: false, error: error.message };
    await this.client.from('invites').update({ uses: (inv.uses || 0) + 1 }).eq('code', cleaned);
    this.scheduleRefresh();
    return { ok: true, serverId: inv.server_id };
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
    const id = uid(input.isDm ? 'dmsg' : 'msg');
    const createdAt = new Date().toISOString();
    if (input.isDm) {
      await this.client.from('dm_messages').insert({
        id, thread_id: input.channelId, author_id: input.authorId,
        content: input.encryptedPayload ? '' : input.content, attachments: input.attachments ?? [],
        reply_to_id: input.replyToId ?? null, poll: input.poll ?? null, voice_note: input.voiceNote ?? null,
        expires_at: input.expiresAt ?? null,
        is_encrypted: Boolean(input.encryptedPayload), ciphertext: input.encryptedPayload?.ciphertext ?? null,
        iv: input.encryptedPayload?.iv ?? null, sender_public_key_jwk: input.encryptedPayload?.senderPublicKeyJwk ?? null,
      });
      await this.client.from('dm_threads').update({ last_message_at: createdAt }).eq('id', input.channelId);
    } else {
      await this.client.from('messages').insert({
        id, channel_id: input.channelId, server_id: input.serverId, author_id: input.authorId,
        content: input.content, attachments: input.attachments ?? [],
        reply_to_id: input.replyToId ?? null, poll: input.poll ?? null, voice_note: input.voiceNote ?? null,
        expires_at: input.expiresAt ?? null, is_thread: Boolean(input.isThread),
      });
    }
    this.scheduleRefresh();
    return {
      id, channelId: input.channelId, serverId: input.serverId, authorId: input.authorId,
      content: input.encryptedPayload ? '' : input.content, attachments: input.attachments ?? [],
      reactions: [], replyToId: input.replyToId ?? null, poll: input.poll ?? null, voiceNote: input.voiceNote ?? null,
      forwarded: Boolean(input.forwarded), readByIds: [input.authorId], expiresAt: input.expiresAt ?? null,
      pinned: false, createdAt, isEncrypted: Boolean(input.encryptedPayload),
      ciphertext: input.encryptedPayload?.ciphertext, iv: input.encryptedPayload?.iv,
      senderPublicKeyJwk: input.encryptedPayload?.senderPublicKeyJwk,
    };
  }

  async markMessagesRead(_channelId: string, _userId: string, _isDm?: boolean): Promise<void> {
    // Handled locally or via realtime read state
  }

  async toggleStarMessage(_messageId: string): Promise<void> {
    this.scheduleRefresh();
  }

  async sendFriendRequest(_fromUserId: string, _codeOrUsername: string) {
    return { ok: true, autoAccepted: true, targetName: 'Friend' };
  }

  async respondFriendRequest(_requestId: string, _accept: boolean): Promise<void> {
    this.scheduleRefresh();
  }

  async removeFriend(_userId: string, _friendId: string): Promise<void> {
    this.scheduleRefresh();
  }

  async postStatusUpdate(input: { authorId: string; text: string; backgroundStyle: string; imageUrl?: string }): Promise<StatusUpdate> {
    const nowMs = Date.now();
    return {
      id: uid('st'),
      authorId: input.authorId,
      text: input.text,
      backgroundStyle: input.backgroundStyle,
      imageUrl: input.imageUrl,
      viewedByIds: [input.authorId],
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + 24 * 3_600_000).toISOString(),
    };
  }

  async markStatusViewed(_statusId: string, _userId: string): Promise<void> {}
  async deleteStatusUpdate(_statusId: string): Promise<void> {}

  async editMessage(_channelId: string, messageId: string, content: string, isDm?: boolean): Promise<void> {
    await this.client.from(isDm ? 'dm_messages' : 'messages').update({ content, edited_at: new Date().toISOString() }).eq('id', messageId);
    this.scheduleRefresh();
  }

  async deleteMessage(_channelId: string, messageId: string, isDm?: boolean): Promise<void> {
    await this.client.from(isDm ? 'dm_messages' : 'messages').delete().eq('id', messageId);
    this.scheduleRefresh();
  }

  async togglePinMessage(_channelId: string, messageId: string, isDm?: boolean): Promise<void> {
    const table = isDm ? 'dm_messages' : 'messages';
    const { data } = await this.client.from(table).select('pinned').eq('id', messageId).single();
    await this.client.from(table).update({ pinned: !data?.pinned }).eq('id', messageId);
    this.scheduleRefresh();
  }

  async toggleReaction(_channelId: string, messageId: string, emoji: string, userId: string, isDm?: boolean, emojiImageUrl?: string): Promise<void> {
    const { data } = await this.client.from('reactions').select('id').eq('message_id', messageId).eq('emoji', emoji).eq('user_id', userId).maybeSingle();
    if (data?.id) await this.client.from('reactions').delete().eq('id', data.id);
    else await this.client.from('reactions').insert({ id: uid('rxn'), message_id: messageId, is_dm: Boolean(isDm), emoji, emoji_image_url: emojiImageUrl ?? null, user_id: userId });
    this.scheduleRefresh();
  }

  async votePoll(_channelId: string, messageId: string, optionId: string, userId: string, isDm?: boolean): Promise<void> {
    const table = isDm ? 'dm_messages' : 'messages';
    const { data } = await this.client.from(table).select('poll').eq('id', messageId).single();
    const poll = data?.poll as PollData | null;
    if (!poll) return;
    const nextOptions = poll.options.map((opt) => {
      if (opt.id === optionId) {
        const has = opt.voterIds.includes(userId);
        return { ...opt, voterIds: has ? opt.voterIds.filter((id) => id !== userId) : [...opt.voterIds, userId] };
      }
      return poll.multiSelect ? opt : { ...opt, voterIds: opt.voterIds.filter((id) => id !== userId) };
    });
    await this.client.from(table).update({ poll: { ...poll, options: nextOptions } }).eq('id', messageId);
    this.scheduleRefresh();
  }

  async createThread(input: { serverId: string; channelId: string; parentMessageId?: string; name: string; creatorId: string }): Promise<Thread> {
    const id = uid('thr');
    const createdAt = new Date().toISOString();
    await this.client.from('threads').insert({ id, server_id: input.serverId, channel_id: input.channelId, parent_message_id: input.parentMessageId ?? null, name: input.name, creator_id: input.creatorId });
    if (input.parentMessageId) await this.client.from('messages').update({ thread_id: id }).eq('id', input.parentMessageId);
    this.scheduleRefresh();
    return { ...input, id, archived: false, locked: false, createdAt };
  }

  async toggleThreadLock(threadId: string): Promise<void> {
    const { data } = await this.client.from('threads').select('locked').eq('id', threadId).single();
    await this.client.from('threads').update({ locked: !data?.locked }).eq('id', threadId);
    this.scheduleRefresh();
  }

  async createForumPost(input: { serverId: string; channelId: string; title: string; body: string; tags: string[]; authorId: string }): Promise<ForumPost> {
    const thread = await this.createThread({ serverId: input.serverId, channelId: input.channelId, name: input.title, creatorId: input.authorId });
    const id = uid('post');
    const createdAt = new Date().toISOString();
    await this.client.from('forum_posts').insert({ id, server_id: input.serverId, channel_id: input.channelId, title: input.title, body: input.body, author_id: input.authorId, tags: input.tags, upvote_user_ids: [input.authorId], thread_id: thread.id });
    this.scheduleRefresh();
    return { ...input, id, upvoteUserIds: [input.authorId], pinned: false, locked: false, threadId: thread.id, createdAt };
  }

  async toggleForumUpvote(postId: string, userId: string): Promise<void> {
    const { data } = await this.client.from('forum_posts').select('upvote_user_ids').eq('id', postId).single();
    const list: string[] = data?.upvote_user_ids || [];
    const next = list.includes(userId) ? list.filter((id) => id !== userId) : [...list, userId];
    await this.client.from('forum_posts').update({ upvote_user_ids: next }).eq('id', postId);
    this.scheduleRefresh();
  }

  async getOrCreateDmThread(userA: string, userB: string): Promise<DmThread> {
    const { data } = await this.client
      .from('dm_threads')
      .select('*')
      .or(`and(participant_a.eq.${userA},participant_b.eq.${userB}),and(participant_a.eq.${userB},participant_b.eq.${userA})`)
      .maybeSingle();
    if (data) {
      return {
        id: data.id, name: data.name || undefined,
        participantIds: data.participant_ids?.length ? data.participant_ids : [data.participant_a, data.participant_b],
        e2eeEnabled: Boolean(data.e2ee_enabled), createdAt: data.created_at, lastMessageAt: data.last_message_at,
      };
    }
    const id = uid('dm');
    const nowIso = new Date().toISOString();
    await this.client.from('dm_threads').insert({ id, participant_a: userA, participant_b: userB, participant_ids: [userA, userB], e2ee_enabled: true, last_message_at: nowIso });
    this.scheduleRefresh();
    return { id, participantIds: [userA, userB], e2eeEnabled: true, createdAt: nowIso, lastMessageAt: nowIso };
  }

  async createGroupDm(name: string, participantIds: string[], iconEmoji?: string): Promise<DmThread> {
    const unique = Array.from(new Set(participantIds));
    const id = uid('gdm');
    const nowIso = new Date().toISOString();
    await this.client.from('dm_threads').insert({ id, name, participant_a: unique[0], participant_b: unique[1] || unique[0], participant_ids: unique, e2ee_enabled: false, last_message_at: nowIso });
    this.scheduleRefresh();
    return { id, name, iconEmoji: iconEmoji || '💬', participantIds: unique, e2eeEnabled: false, createdAt: nowIso, lastMessageAt: nowIso };
  }

  async toggleDmE2EE(threadId: string, enabled: boolean): Promise<void> {
    await this.client.from('dm_threads').update({ e2ee_enabled: enabled }).eq('id', threadId);
    this.scheduleRefresh();
  }

  async setDmDisappearing(_threadId: string, _seconds: number): Promise<void> {
    this.scheduleRefresh();
  }

  async updateAutoMod(config: AutoModConfig, actorId: string): Promise<void> {
    await this.client.from('automod_rules').upsert({
      server_id: config.serverId, enabled: config.enabled, blocked_words: config.blockedWords,
      blocked_regex: config.blockedRegex, block_invites: config.blockInvites,
      rate_limit_max_messages: config.rateLimitMaxMessages, rate_limit_window_seconds: config.rateLimitWindowSeconds,
      action: config.action, updated_at: new Date().toISOString(),
    });
    await this.addAuditLog({ serverId: config.serverId, actorId, action: 'AUTOMOD_UPDATE', reason: 'Updated AutoMod rules' });
    this.scheduleRefresh();
  }

  async toggleRaidLockdown(serverId: string, enabled: boolean, actorId: string): Promise<void> {
    await this.client.from('servers').update({ raid_lockdown: enabled }).eq('id', serverId);
    await this.client.from('channels').update({ slowmode_seconds: enabled ? 15 : 0 }).eq('server_id', serverId).eq('type', 'text');
    await this.addAuditLog({ serverId, actorId, action: enabled ? 'RAID_LOCKDOWN_ON' : 'RAID_LOCKDOWN_OFF', reason: enabled ? 'Activated Raid Lockdown' : 'Lifted Raid Lockdown' });
    this.scheduleRefresh();
  }

  async moderateMember(input: { serverId: string; actorId: string; targetUserId: string; action: 'timeout' | 'kick' | 'ban' | 'unban'; durationMinutes?: number; reason: string }): Promise<void> {
    if (input.action === 'timeout') {
      const until = new Date(Date.now() + (input.durationMinutes ?? 10) * 60_000).toISOString();
      await this.client.from('server_members').update({ timeout_until: until }).eq('server_id', input.serverId).eq('user_id', input.targetUserId);
    } else if (input.action === 'kick') {
      await this.client.from('server_members').delete().eq('server_id', input.serverId).eq('user_id', input.targetUserId);
    } else if (input.action === 'ban') {
      await this.client.from('server_members').delete().eq('server_id', input.serverId).eq('user_id', input.targetUserId);
      const { data } = await this.client.from('servers').select('banned_user_ids').eq('id', input.serverId).single();
      const bans: string[] = data?.banned_user_ids || [];
      if (!bans.includes(input.targetUserId)) await this.client.from('servers').update({ banned_user_ids: [...bans, input.targetUserId] }).eq('id', input.serverId);
    } else if (input.action === 'unban') {
      const { data } = await this.client.from('servers').select('banned_user_ids').eq('id', input.serverId).single();
      const bans: string[] = (data?.banned_user_ids || []).filter((id: string) => id !== input.targetUserId);
      await this.client.from('servers').update({ banned_user_ids: bans }).eq('id', input.serverId);
    }
    await this.addAuditLog({ serverId: input.serverId, actorId: input.actorId, targetId: input.targetUserId, action: `MEMBER_${input.action.toUpperCase()}`, reason: input.reason });
    this.scheduleRefresh();
  }

  async submitReport(report: Omit<ModReport, 'id' | 'status' | 'createdAt'>): Promise<ModReport> {
    const id = uid('rep');
    const createdAt = new Date().toISOString();
    await this.client.from('reports').insert({ id, server_id: report.serverId, reporter_id: report.reporterId, target_user_id: report.targetUserId, message_id: report.messageId ?? null, message_snippet: report.messageSnippet ?? null, reason: report.reason });
    this.scheduleRefresh();
    return { ...report, id, status: 'open', createdAt };
  }

  async resolveReport(serverId: string, reportId: string, status: 'resolved' | 'dismissed', actorId: string): Promise<void> {
    await this.client.from('reports').update({ status, resolved_by: actorId }).eq('id', reportId);
    await this.addAuditLog({ serverId, actorId, action: `REPORT_${status.toUpperCase()}`, reason: `Marked report ${status}` });
    this.scheduleRefresh();
  }

  async addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<void> {
    await this.client.from('audit_logs').insert({ id: uid('aud'), server_id: entry.serverId, actor_id: entry.actorId, target_id: entry.targetId ?? null, action: entry.action, reason: entry.reason });
  }

  broadcastTyping(channelId: string, userId: string, isTyping: boolean): void {
    this.signalChannel?.send({ type: 'broadcast', event: 'typing', payload: { channelId, userId, isTyping } });
  }

  sendSignal(packet: SignalPacket): void {
    this.signalChannel?.send({ type: 'broadcast', event: 'signal', payload: packet });
  }
}
