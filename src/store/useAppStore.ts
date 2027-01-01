import { create } from 'zustand';
import type {
  AuditLogEntry,
  AutoModConfig,
  Channel,
  ChannelType,
  CustomEmoji,
  DataMode,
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
  ServerMember,
  SignalPacket,
  SoundboardClip,
  StatusUpdate,
  Thread,
  UserProfile,
  UserSafetyPrefs,
  VoiceNoteData,
} from '../types';
import type { DataAdapter } from '../services/adapter';
import { LocalDemoAdapter } from '../services/localDemoAdapter';
import { encryptDmMessage, ensureUserE2EEKeyPair, rotateUserE2EEKeyPair } from '../services/cryptoE2EE';

let activeAdapter: DataAdapter | null = null;
let unsubscribeAdapter: (() => void) | null = null;
const signalHandlers = new Set<(packet: SignalPacket) => void>();

export function registerSignalHandler(fn: (packet: SignalPacket) => void): () => void {
  signalHandlers.add(fn);
  return () => signalHandlers.delete(fn);
}

export function getActiveAdapter(): DataAdapter | null {
  return activeAdapter;
}

interface AppState {
  initialized: boolean;
  loading: boolean;
  mode: DataMode;
  currentUserId: string | null;
  users: Record<string, UserProfile>;
  friendRequests: FriendRequest[];
  friendsByUser: Record<string, string[]>;
  statusUpdates: StatusUpdate[];
  starredMessageIds: string[];
  servers: Server[];
  members: ServerMember[];
  roles: Role[];
  channels: Channel[];
  messagesByChannel: Record<string, Message[]>;
  threads: Thread[];
  messagesByThread: Record<string, Message[]>;
  forumPosts: ForumPost[];
  dmThreads: DmThread[];
  dmMessagesByThread: Record<string, Message[]>;
  invites: Invite[];
  automodByServer: Record<string, AutoModConfig>;
  auditLogsByServer: Record<string, AuditLogEntry[]>;
  reportsByServer: Record<string, ModReport[]>;
  blockedUserIds: string[];
  safetyPrefs: UserSafetyPrefs;
  typingByChannel: Record<string, string[]>;
  lastSentByChannel: Record<string, number>;

  bootWithAdapter: (adapter?: DataAdapter) => Promise<void>;
  applySnapshot: (snapshot: HearthSnapshot) => void;

  switchSandboxUser: (userId: string) => Promise<void>;
  registerLocalAccount: (input: {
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
  }) => Promise<{ ok: boolean; userId?: string; verificationCode?: string; error?: string }>;
  loginLocalAccount: (
    identifier: string,
    password?: string,
    allowDemoBypass?: boolean
  ) => Promise<{ ok: boolean; userId?: string; error?: string }>;
  sendEmailVerification: (
    newEmail?: string
  ) => Promise<{ ok: boolean; sandboxCode?: string; email?: string; error?: string }>;
  verifyEmailCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  changeAccountPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateMyProfile: (patch: Partial<UserProfile>) => Promise<void>;
  rotateMyE2EEKeys: () => Promise<void>;
  updateSafetyPrefs: (prefs: UserSafetyPrefs) => Promise<void>;
  toggleBlockUser: (targetUserId: string) => Promise<void>;

  createServer: (input: { name: string; description: string; iconUrl: string; bannerStyle: string }) => Promise<Server | null>;
  updateServer: (serverId: string, patch: Partial<Server>) => Promise<void>;
  createChannel: (input: {
    serverId: string;
    name: string;
    type: ChannelType;
    category: string;
    topic?: string;
    slowmodeSeconds?: number;
  }) => Promise<Channel | null>;
  updateChannel: (channelId: string, patch: Partial<Channel>) => Promise<void>;
  markChannelRead: (channelId: string) => void;
  deleteChannel: (channelId: string, serverId: string) => Promise<void>;

  addCustomEmoji: (serverId: string, emoji: Omit<CustomEmoji, 'id' | 'serverId'>) => Promise<void>;
  deleteCustomEmoji: (serverId: string, emojiId: string) => Promise<void>;
  addSoundboardClip: (serverId: string, clip: Omit<SoundboardClip, 'id' | 'serverId'>) => Promise<void>;
  deleteSoundboardClip: (serverId: string, clipId: string) => Promise<void>;
  upsertRole: (serverId: string, role: Omit<Role, 'id' | 'serverId'> & { id?: string }) => Promise<void>;
  deleteRole: (serverId: string, roleId: string) => Promise<void>;
  assignMemberRoles: (serverId: string, userId: string, roleIds: string[]) => Promise<void>;

  createInvite: (input: { serverId: string; maxUses: number | null; expiresInHours: number | null }) => Promise<Invite | null>;
  revokeInvite: (code: string, serverId: string) => Promise<void>;
  joinServerByInvite: (code: string) => Promise<{ ok: boolean; serverId?: string; error?: string }>;

  sendMessage: (input: {
    channelId: string;
    serverId?: string;
    content: string;
    attachments?: MessageAttachment[];
    replyToId?: string | null;
    poll?: PollData | null;
    voiceNote?: VoiceNoteData | null;
    forwarded?: boolean;
    expiresAt?: string | null;
    isDm?: boolean;
    isThread?: boolean;
  }) => Promise<Message | null>;
  markMessagesRead: (channelId: string, isDm?: boolean) => Promise<void>;
  toggleStarMessage: (messageId: string) => Promise<void>;
  sendFriendRequest: (codeOrUsername: string) => Promise<{ ok: boolean; autoAccepted?: boolean; targetName?: string; error?: string }>;
  respondFriendRequest: (requestId: string, accept: boolean) => Promise<void>;
  removeFriend: (friendId: string) => Promise<void>;
  postStatusUpdate: (input: { text: string; backgroundStyle: string; imageUrl?: string }) => Promise<void>;
  markStatusViewed: (statusId: string) => Promise<void>;
  deleteStatusUpdate: (statusId: string) => Promise<void>;
  editMessage: (channelId: string, messageId: string, content: string, isDm?: boolean, isThread?: boolean) => Promise<void>;
  deleteMessage: (channelId: string, messageId: string, isDm?: boolean, serverId?: string, isThread?: boolean) => Promise<void>;
  togglePinMessage: (channelId: string, messageId: string, isDm?: boolean, serverId?: string) => Promise<void>;
  toggleReaction: (
    channelId: string,
    messageId: string,
    emoji: string,
    isDm?: boolean,
    emojiImageUrl?: string,
    isThread?: boolean
  ) => Promise<void>;
  votePoll: (channelId: string, messageId: string, optionId: string, isDm?: boolean) => Promise<void>;

  createThread: (input: { serverId: string; channelId: string; parentMessageId?: string; name: string }) => Promise<Thread | null>;
  toggleThreadLock: (threadId: string) => Promise<void>;
  createForumPost: (input: { serverId: string; channelId: string; title: string; body: string; tags: string[] }) => Promise<ForumPost | null>;
  toggleForumUpvote: (postId: string) => Promise<void>;

  openOrCreateDm: (otherUserId: string) => Promise<{ thread?: DmThread; error?: string }>;
  createGroupDm: (name: string, participantIds: string[], iconEmoji?: string) => Promise<DmThread | null>;
  toggleDmE2EE: (threadId: string, enabled: boolean) => Promise<void>;
  setDmDisappearing: (threadId: string, seconds: number) => Promise<void>;
  broadcastTyping: (channelId: string, isTyping: boolean) => void;
  sendSignal: (packet: SignalPacket) => void;

  updateAutoMod: (config: AutoModConfig) => Promise<void>;
  toggleRaidLockdown: (serverId: string, enabled: boolean) => Promise<void>;
  moderateMember: (input: {
    serverId: string;
    targetUserId: string;
    action: 'timeout' | 'kick' | 'ban' | 'unban';
    durationMinutes?: number;
    reason: string;
  }) => Promise<void>;
  submitReport: (input: {
    serverId: string;
    targetUserId: string;
    messageId?: string;
    messageSnippet?: string;
    reason: string;
  }) => Promise<void>;
  resolveReport: (serverId: string, reportId: string, status: 'resolved' | 'dismissed') => Promise<void>;
}

const typingTimers = new Map<string, number>();

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  loading: true,
  mode: 'local',
  currentUserId: null,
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
  safetyPrefs: {
    dmsFromMutualsOnly: true,
    phishingShieldEnabled: true,
    mediaSpoilerNonFriends: true,
    mediaSpoilerNewAccountsDays: 7,
    friendIds: [],
  },
  typingByChannel: {},
  lastSentByChannel: {},

  applySnapshot: (snapshot) => {
    set({
      users: snapshot.users,
      friendRequests: snapshot.friendRequests ?? [],
      friendsByUser: snapshot.friendsByUser ?? {},
      statusUpdates: snapshot.statusUpdates ?? [],
      starredMessageIds: snapshot.starredMessageIds ?? [],
      servers: snapshot.servers,
      members: snapshot.members,
      roles: snapshot.roles,
      channels: snapshot.channels,
      messagesByChannel: snapshot.messagesByChannel,
      threads: snapshot.threads ?? [],
      messagesByThread: snapshot.messagesByThread ?? {},
      forumPosts: snapshot.forumPosts ?? [],
      dmThreads: snapshot.dmThreads,
      dmMessagesByThread: snapshot.dmMessagesByThread,
      invites: snapshot.invites,
      automodByServer: snapshot.automodByServer,
      auditLogsByServer: snapshot.auditLogsByServer,
      reportsByServer: snapshot.reportsByServer,
      blockedUserIds: snapshot.blockedUserIds,
      safetyPrefs: snapshot.safetyPrefs,
    });
  },

  bootWithAdapter: async (providedAdapter) => {
    set({ loading: true });
    if (unsubscribeAdapter) {
      unsubscribeAdapter();
      unsubscribeAdapter = null;
    }
    if (activeAdapter) activeAdapter.destroy();

    const adapter = providedAdapter ?? new LocalDemoAdapter();
    activeAdapter = adapter;

    const { snapshot, currentUserId } = await adapter.initialize();
    get().applySnapshot(snapshot);
    set({ mode: adapter.mode, currentUserId, initialized: true, loading: false });

    unsubscribeAdapter = adapter.subscribe((event) => {
      if (event.type === 'snapshot:sync') {
        get().applySnapshot(event.snapshot);
      } else if (event.type === 'typing') {
        const key = `${event.channelId}:${event.userId}`;
        const existingTimer = typingTimers.get(key);
        if (existingTimer) window.clearTimeout(existingTimer);
        set((state) => {
          const prev = state.typingByChannel[event.channelId] ?? [];
          const next = event.isTyping
            ? Array.from(new Set([...prev, event.userId]))
            : prev.filter((id) => id !== event.userId);
          return { typingByChannel: { ...state.typingByChannel, [event.channelId]: next } };
        });
        if (event.isTyping) {
          const t = window.setTimeout(() => {
            set((state) => ({
              typingByChannel: {
                ...state.typingByChannel,
                [event.channelId]: (state.typingByChannel[event.channelId] ?? []).filter(
                  (id) => id !== event.userId
                ),
              },
            }));
          }, 4500);
          typingTimers.set(key, t);
        }
      } else if (event.type === 'signal') {
        for (const handler of signalHandlers) handler(event.packet);
      }
    });
  },

  switchSandboxUser: async (userId) => {
    if (!activeAdapter?.switchSandboxUser) return;
    const nextId = await activeAdapter.switchSandboxUser(userId);
    set({ currentUserId: nextId });
  },

  registerLocalAccount: async (input) => {
    if (!activeAdapter?.registerLocalAccount) {
      return { ok: false, error: 'Account registration requires Local Mode or Supabase Cloud Sign Up.' };
    }
    const res = await activeAdapter.registerLocalAccount(input);
    if (res.ok && res.userId) {
      set({ currentUserId: res.userId });
    }
    return res;
  },

  loginLocalAccount: async (identifier, password, allowDemoBypass) => {
    if (!activeAdapter?.loginLocalAccount) {
      return { ok: false, error: 'Use Connect Cloud Server to sign in.' };
    }
    const res = await activeAdapter.loginLocalAccount(identifier, password, allowDemoBypass);
    if (res.ok && res.userId) {
      set({ currentUserId: res.userId });
    }
    return res;
  },

  sendEmailVerification: async (newEmail) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return { ok: false, error: 'Not signed in.' };
    if (activeAdapter.sendEmailVerification) {
      return activeAdapter.sendEmailVerification(u, newEmail);
    }
    if (activeAdapter.resendCloudVerification) {
      const targetEmail = newEmail || get().users[u]?.email;
      if (!targetEmail) return { ok: false, error: 'No email address on file.' };
      return activeAdapter.resendCloudVerification(targetEmail);
    }
    return { ok: false, error: 'Email verification is unavailable in this mode.' };
  },

  verifyEmailCode: async (code) => {
    const u = get().currentUserId;
    if (!activeAdapter?.verifyEmailCode || !u) {
      return { ok: false, error: 'Verification unavailable.' };
    }
    return activeAdapter.verifyEmailCode(u, code);
  },

  changeAccountPassword: async (currentPassword, newPassword) => {
    const u = get().currentUserId;
    if (!activeAdapter?.changeAccountPassword || !u) {
      return { ok: false, error: 'Password changes are unavailable in this mode.' };
    }
    return activeAdapter.changeAccountPassword(u, currentPassword, newPassword);
  },

  logout: async () => {
    if (!activeAdapter) return;
    if (activeAdapter.logoutLocalAccount) {
      await activeAdapter.logoutLocalAccount();
    } else if (activeAdapter.signOut) {
      await activeAdapter.signOut();
    }
    set({ currentUserId: null });
  },

  updateMyProfile: async (patch) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.updateProfile(u, patch);
  },

  rotateMyE2EEKeys: async () => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    const { publicKeyJwk } = await rotateUserE2EEKeyPair(u);
    await activeAdapter.updateProfile(u, { publicKeyJwk });
  },

  updateSafetyPrefs: async (prefs) => {
    if (!activeAdapter) return;
    await activeAdapter.updateSafetyPrefs(prefs);
  },

  toggleBlockUser: async (targetUserId) => {
    if (!activeAdapter) return;
    await activeAdapter.toggleBlockUser(targetUserId);
  },

  createServer: async (input) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return null;
    return activeAdapter.createServer({ ...input, ownerId: u });
  },

  updateServer: async (serverId, patch) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.updateServer(serverId, patch, u);
  },

  createChannel: async (input) => {
    if (!activeAdapter) return null;
    return activeAdapter.createChannel(input);
  },

  updateChannel: async (channelId, patch) => {
    if (!activeAdapter) return;
    await activeAdapter.updateChannel(channelId, patch);
  },

  markChannelRead: (channelId) => {
    set((s) => ({
      channels: s.channels.map((ch) =>
        ch.id === channelId && (ch.unreadCount || ch.mentionCount)
          ? { ...ch, unreadCount: 0, mentionCount: 0 }
          : ch
      ),
    }));
  },

  deleteChannel: async (channelId, serverId) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.deleteChannel(channelId, serverId, u);
  },

  addCustomEmoji: async (serverId, emoji) => {
    if (!activeAdapter) return;
    await activeAdapter.addCustomEmoji(serverId, emoji);
  },

  deleteCustomEmoji: async (serverId, emojiId) => {
    if (!activeAdapter) return;
    await activeAdapter.deleteCustomEmoji(serverId, emojiId);
  },

  addSoundboardClip: async (serverId, clip) => {
    if (!activeAdapter) return;
    await activeAdapter.addSoundboardClip(serverId, clip);
  },

  deleteSoundboardClip: async (serverId, clipId) => {
    if (!activeAdapter) return;
    await activeAdapter.deleteSoundboardClip(serverId, clipId);
  },

  upsertRole: async (serverId, role) => {
    if (!activeAdapter) return;
    await activeAdapter.upsertRole(serverId, role);
  },

  deleteRole: async (serverId, roleId) => {
    if (!activeAdapter) return;
    await activeAdapter.deleteRole(serverId, roleId);
  },

  assignMemberRoles: async (serverId, userId, roleIds) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.assignMemberRoles(serverId, userId, roleIds, u);
  },

  createInvite: async ({ serverId, maxUses, expiresInHours }) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return null;
    return activeAdapter.createInvite({ serverId, creatorId: u, maxUses, expiresInHours });
  },

  revokeInvite: async (code, serverId) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.revokeInvite(code, serverId, u);
  },

  joinServerByInvite: async (code) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return { ok: false, error: 'Not signed in' };
    return activeAdapter.joinServerByInvite(code, u);
  },

  sendMessage: async (input) => {
    const state = get();
    const u = state.currentUserId;
    if (!activeAdapter || !u) return null;

    let encryptedPayload: { ciphertext: string; iv: string; senderPublicKeyJwk: JsonWebKey } | undefined;
    if (input.isDm && !input.isThread) {
      const thread = state.dmThreads.find((t) => t.id === input.channelId);
      if (thread?.e2eeEnabled && thread.participantIds.length === 2 && input.content.trim()) {
        const peerId = thread.participantIds.find((id) => id !== u);
        const peer = peerId ? state.users[peerId] : undefined;
        let peerPubKey = peer?.publicKeyJwk;
        if (!peerPubKey && peerId && state.mode === 'local') {
          const generated = await ensureUserE2EEKeyPair(peerId);
          peerPubKey = generated.publicKeyJwk;
        }
        if (peerPubKey) {
          encryptedPayload = await encryptDmMessage(input.content, u, peerPubKey);
        }
      }
    }

    set((s) => ({ lastSentByChannel: { ...s.lastSentByChannel, [input.channelId]: Date.now() } }));
    return activeAdapter.sendMessage({ ...input, authorId: u, encryptedPayload });
  },

  markMessagesRead: async (channelId, isDm) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.markMessagesRead(channelId, u, isDm);
  },

  toggleStarMessage: async (messageId) => {
    if (!activeAdapter) return;
    await activeAdapter.toggleStarMessage(messageId);
  },

  sendFriendRequest: async (codeOrUsername) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return { ok: false, error: 'Not signed in.' };
    return activeAdapter.sendFriendRequest(u, codeOrUsername);
  },

  respondFriendRequest: async (requestId, accept) => {
    if (!activeAdapter) return;
    await activeAdapter.respondFriendRequest(requestId, accept);
  },

  removeFriend: async (friendId) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.removeFriend(u, friendId);
  },

  postStatusUpdate: async (input) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.postStatusUpdate({ ...input, authorId: u });
  },

  markStatusViewed: async (statusId) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.markStatusViewed(statusId, u);
  },

  deleteStatusUpdate: async (statusId) => {
    if (!activeAdapter) return;
    await activeAdapter.deleteStatusUpdate(statusId);
  },

  editMessage: async (channelId, messageId, content, isDm, isThread) => {
    if (!activeAdapter) return;
    await activeAdapter.editMessage(channelId, messageId, content, isDm, isThread);
  },

  deleteMessage: async (channelId, messageId, isDm, serverId, isThread) => {
    const u = get().currentUserId ?? undefined;
    if (!activeAdapter) return;
    await activeAdapter.deleteMessage(channelId, messageId, isDm, u, serverId, isThread);
  },

  togglePinMessage: async (channelId, messageId, isDm, serverId) => {
    const u = get().currentUserId ?? undefined;
    if (!activeAdapter) return;
    await activeAdapter.togglePinMessage(channelId, messageId, isDm, u, serverId);
  },

  toggleReaction: async (channelId, messageId, emoji, isDm, emojiImageUrl, isThread) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.toggleReaction(channelId, messageId, emoji, u, isDm, emojiImageUrl, isThread);
  },

  votePoll: async (channelId, messageId, optionId, isDm) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.votePoll(channelId, messageId, optionId, u, isDm);
  },

  createThread: async (input) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return null;
    return activeAdapter.createThread({ ...input, creatorId: u });
  },

  toggleThreadLock: async (threadId) => {
    if (!activeAdapter) return;
    await activeAdapter.toggleThreadLock(threadId);
  },

  createForumPost: async (input) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return null;
    return activeAdapter.createForumPost({ ...input, authorId: u });
  },

  toggleForumUpvote: async (postId) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.toggleForumUpvote(postId, u);
  },

  openOrCreateDm: async (otherUserId) => {
    const state = get();
    const u = state.currentUserId;
    if (!activeAdapter || !u) return { error: 'Not signed in.' };
    if (u === otherUserId) return { error: 'Cannot DM yourself.' };
    if (state.blockedUserIds.includes(otherUserId)) return { error: 'Unblock this user in Safety Center first.' };

    if (state.safetyPrefs.dmsFromMutualsOnly) {
      const myFriends = state.friendsByUser[u] ?? [];
      const isFriend = myFriends.includes(otherUserId) || state.safetyPrefs.friendIds.includes(otherUserId);
      const myServerIds = new Set(state.members.filter((m) => m.userId === u).map((m) => m.serverId));
      const sharesServer = state.members.some((m) => m.userId === otherUserId && myServerIds.has(m.serverId));
      if (!isFriend && !sharesServer) {
        return { error: 'Add this person with their Friend Code first before messaging them.' };
      }
    }

    const thread = await activeAdapter.getOrCreateDmThread(u, otherUserId);
    return { thread };
  },

  createGroupDm: async (name, participantIds, iconEmoji) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return null;
    return activeAdapter.createGroupDm(name, [u, ...participantIds], iconEmoji);
  },

  toggleDmE2EE: async (threadId, enabled) => {
    if (!activeAdapter) return;
    await activeAdapter.toggleDmE2EE(threadId, enabled);
  },

  setDmDisappearing: async (threadId, seconds) => {
    if (!activeAdapter) return;
    await activeAdapter.setDmDisappearing(threadId, seconds);
  },

  broadcastTyping: (channelId, isTyping) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    activeAdapter.broadcastTyping(channelId, u, isTyping);
  },

  sendSignal: (packet) => {
    if (!activeAdapter) return;
    activeAdapter.sendSignal(packet);
  },

  updateAutoMod: async (config) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.updateAutoMod(config, u);
  },

  toggleRaidLockdown: async (serverId, enabled) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.toggleRaidLockdown(serverId, enabled, u);
  },

  moderateMember: async (input) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.moderateMember({ ...input, actorId: u });
  },

  submitReport: async (input) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.submitReport({ ...input, reporterId: u });
  },

  resolveReport: async (serverId, reportId, status) => {
    const u = get().currentUserId;
    if (!activeAdapter || !u) return;
    await activeAdapter.resolveReport(serverId, reportId, status, u);
  },
}));
