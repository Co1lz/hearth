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
  PermissionKey,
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

export type AdapterEvent =
  | { type: 'snapshot:sync'; snapshot: HearthSnapshot }
  | { type: 'typing'; channelId: string; userId: string; isTyping: boolean }
  | { type: 'signal'; packet: SignalPacket };

export type AdapterListener = (event: AdapterEvent) => void;

export interface DataAdapter {
  readonly mode: DataMode;

  initialize(): Promise<{ snapshot: HearthSnapshot; currentUserId: string | null }>;
  subscribe(listener: AdapterListener): () => void;
  destroy(): void;

  getCurrentUserId(): string | null;
  switchSandboxUser?(userId: string): Promise<string>;
  registerLocalAccount?(input: {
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
  }): Promise<{ ok: boolean; userId?: string; verificationCode?: string; error?: string }>;
  loginLocalAccount?(
    identifier: string,
    password?: string,
    allowDemoBypass?: boolean
  ): Promise<{ ok: boolean; userId?: string; error?: string }>;
  logoutLocalAccount?(): Promise<void>;
  sendEmailVerification?(
    userId: string,
    newEmail?: string
  ): Promise<{ ok: boolean; sandboxCode?: string; email?: string; error?: string }>;
  verifyEmailCode?(
    userId: string,
    code: string
  ): Promise<{ ok: boolean; error?: string }>;
  changeAccountPassword?(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }>;
  signIn?(email: string, password: string): Promise<UserProfile>;
  signUp?(email: string, password: string, username: string, displayName: string): Promise<{ profile?: UserProfile; needsEmailVerification?: boolean }>;
  resendCloudVerification?(email: string): Promise<{ ok: boolean; error?: string }>;
  signOut?(): Promise<void>;

  updateProfile(userId: string, patch: Partial<UserProfile>): Promise<void>;
  updateSafetyPrefs(prefs: UserSafetyPrefs): Promise<void>;
  toggleBlockUser(targetUserId: string): Promise<void>;

  createServer(input: {
    name: string;
    description: string;
    iconUrl: string;
    bannerStyle: string;
    ownerId: string;
  }): Promise<Server>;
  updateServer(serverId: string, patch: Partial<Server>, actorId: string): Promise<void>;
  createChannel(input: {
    serverId: string;
    name: string;
    type: ChannelType;
    category: string;
    topic?: string;
    slowmodeSeconds?: number;
  }): Promise<Channel>;
  updateChannel(channelId: string, patch: Partial<Channel>): Promise<void>;
  deleteChannel(channelId: string, serverId: string, actorId: string): Promise<void>;

  addCustomEmoji(serverId: string, emoji: Omit<CustomEmoji, 'id' | 'serverId'>): Promise<CustomEmoji>;
  deleteCustomEmoji(serverId: string, emojiId: string): Promise<void>;
  addSoundboardClip(serverId: string, clip: Omit<SoundboardClip, 'id' | 'serverId'>): Promise<SoundboardClip>;
  deleteSoundboardClip(serverId: string, clipId: string): Promise<void>;
  upsertRole(serverId: string, role: Omit<Role, 'id' | 'serverId'> & { id?: string }): Promise<Role>;
  deleteRole(serverId: string, roleId: string): Promise<void>;
  assignMemberRoles(serverId: string, userId: string, roleIds: string[], actorId: string): Promise<void>;

  createInvite(input: {
    serverId: string;
    creatorId: string;
    maxUses: number | null;
    expiresInHours: number | null;
  }): Promise<Invite>;
  revokeInvite(code: string, serverId: string, actorId: string): Promise<void>;
  joinServerByInvite(code: string, userId: string): Promise<{ ok: boolean; serverId?: string; error?: string }>;

  sendMessage(input: {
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
  }): Promise<Message>;
  markMessagesRead(channelId: string, userId: string, isDm?: boolean): Promise<void>;
  toggleStarMessage(messageId: string): Promise<void>;
  editMessage(channelId: string, messageId: string, content: string, isDm?: boolean, isThread?: boolean): Promise<void>;
  deleteMessage(channelId: string, messageId: string, isDm?: boolean, actorId?: string, serverId?: string, isThread?: boolean): Promise<void>;
  togglePinMessage(channelId: string, messageId: string, isDm?: boolean, actorId?: string, serverId?: string): Promise<void>;
  toggleReaction(
    channelId: string,
    messageId: string,
    emoji: string,
    userId: string,
    isDm?: boolean,
    emojiImageUrl?: string,
    isThread?: boolean
  ): Promise<void>;
  votePoll(channelId: string, messageId: string, optionId: string, userId: string, isDm?: boolean): Promise<void>;

  createThread(input: {
    serverId: string;
    channelId: string;
    parentMessageId?: string;
    name: string;
    creatorId: string;
  }): Promise<Thread>;
  toggleThreadLock(threadId: string): Promise<void>;
  createForumPost(input: {
    serverId: string;
    channelId: string;
    title: string;
    body: string;
    tags: string[];
    authorId: string;
  }): Promise<ForumPost>;
  toggleForumUpvote(postId: string, userId: string): Promise<void>;

  // Friends, Friend Codes & WhatsApp Status
  sendFriendRequest(fromUserId: string, codeOrUsername: string): Promise<{ ok: boolean; autoAccepted?: boolean; targetName?: string; error?: string }>;
  respondFriendRequest(requestId: string, accept: boolean): Promise<void>;
  removeFriend(userId: string, friendId: string): Promise<void>;
  postStatusUpdate(input: { authorId: string; text: string; backgroundStyle: string; imageUrl?: string }): Promise<StatusUpdate>;
  markStatusViewed(statusId: string, userId: string): Promise<void>;
  deleteStatusUpdate(statusId: string): Promise<void>;

  getOrCreateDmThread(userA: string, userB: string): Promise<DmThread>;
  createGroupDm(name: string, participantIds: string[], iconEmoji?: string): Promise<DmThread>;
  toggleDmE2EE(threadId: string, enabled: boolean): Promise<void>;
  setDmDisappearing(threadId: string, seconds: number): Promise<void>;

  updateAutoMod(config: AutoModConfig, actorId: string): Promise<void>;
  toggleRaidLockdown(serverId: string, enabled: boolean, actorId: string): Promise<void>;
  moderateMember(input: {
    serverId: string;
    actorId: string;
    targetUserId: string;
    action: 'timeout' | 'kick' | 'ban' | 'unban';
    durationMinutes?: number;
    reason: string;
  }): Promise<void>;
  submitReport(report: Omit<ModReport, 'id' | 'status' | 'createdAt'>): Promise<ModReport>;
  resolveReport(serverId: string, reportId: string, status: 'resolved' | 'dismissed', actorId: string): Promise<void>;
  addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<void>;

  broadcastTyping(channelId: string, userId: string, isTyping: boolean): void;
  sendSignal(packet: SignalPacket): void;

  hasPermission?(serverId: string, userId: string, perm: PermissionKey): boolean;
}
