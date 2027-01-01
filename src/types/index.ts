export type ThemeId = 'oled' | 'slate' | 'indigo' | 'light' | 'frost' | 'forest' | 'rose' | 'paper';

export type DensityId = 'cozy' | 'compact';

export type WallpaperId = 'none' | 'aurora' | 'dots' | 'waves' | 'mesh' | 'custom';

export type BubbleStyleId = 'pill' | 'soft' | 'glass';

export type FontFamilyId = 'system' | 'rounded' | 'serif' | 'mono';

export type FontSizeId = 'sm' | 'md' | 'lg';

export type CornerRadiusId = 'sharp' | 'apple' | 'pill';

export type UiScaleId = 'compact' | 'auto' | 'large';

export type AudioProfileId = 'studio' | 'music' | 'low-bandwidth';

export interface AudioSettings {
  profile: AudioProfileId;
  inputDeviceId: string;
  outputDeviceId: string;
  inputGain: number; // 50..200 (%)
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
  voiceClarityEq: boolean;
}

export type PresenceStatus = 'online' | 'idle' | 'dnd' | 'offline';

export type DataMode = 'local' | 'supabase';

export type PermissionKey =
  | 'admin'
  | 'manage_channels'
  | 'manage_messages'
  | 'moderate_members'
  | 'manage_roles'
  | 'create_invites';

export interface PendingEmailVerification {
  email: string;
  codeHash: string;
  codeSalt: string;
  expiresAt: string;
  sentAt: string;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  friendCode: string; // e.g. UC-7K4M-9P2X
  email?: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string;
  hasPassword?: boolean;
  passwordHash?: string;
  passwordSalt?: string;
  pendingVerification?: PendingEmailVerification | null;
  avatarUrl: string;
  avatarAnimated?: boolean;
  bannerStyle: string;
  bannerAnimated?: boolean;
  bio: string;
  status: PresenceStatus;
  lastSeenAt?: string;
  customStatus?: string;
  accentColor?: string;
  createdAt: string;
  isBot?: boolean;
  publicKeyJwk?: JsonWebKey;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface StatusUpdate {
  id: string;
  authorId: string;
  text: string;
  backgroundStyle: string;
  imageUrl?: string;
  viewedByIds: string[];
  createdAt: string;
  expiresAt: string;
}

export interface Role {
  id: string;
  serverId: string;
  name: string;
  color: string;
  position: number;
  permissions: PermissionKey[];
}

export interface CustomEmoji {
  id: string;
  serverId: string;
  name: string;
  imageUrl: string;
  animated?: boolean;
}

export interface SoundboardClip {
  id: string;
  serverId: string;
  name: string;
  emoji: string;
  synthPreset?: 'airhorn' | 'rimshot' | 'fanfare' | 'boop' | 'applause' | 'laser' | 'gong' | 'chime';
  audioDataUrl?: string;
}

export interface ServerMember {
  serverId: string;
  userId: string;
  roleIds: string[];
  joinedAt: string;
  timeoutUntil?: string | null;
  nickname?: string;
}

export interface Server {
  id: string;
  name: string;
  description: string;
  iconUrl: string;
  bannerStyle: string;
  ownerId: string;
  raidLockdown: boolean;
  createdAt: string;
  emojis: CustomEmoji[];
  soundboard?: SoundboardClip[];
  bannedUserIds: string[];
}

export type ChannelType = 'text' | 'voice' | 'forum';

export interface Channel {
  id: string;
  serverId: string;
  name: string;
  type: ChannelType;
  category: string;
  topic?: string;
  slowmodeSeconds: number;
  position: number;
  unreadCount?: number;
  mentionCount?: number;
}

export interface MessageAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  url: string;
  isSpoiler?: boolean;
}

export interface MessageReaction {
  emoji: string;
  emojiImageUrl?: string;
  userIds: string[];
}

export interface PollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface PollData {
  question: string;
  multiSelect: boolean;
  options: PollOption[];
  expiresAt?: string | null;
}

export interface VoiceNoteData {
  audioUrl: string;
  durationSeconds: number;
  waveform: number[];
}

export interface Message {
  id: string;
  channelId: string;
  serverId?: string;
  authorId: string;
  content: string;
  attachments: MessageAttachment[];
  reactions: MessageReaction[];
  replyToId?: string | null;
  threadId?: string | null;
  poll?: PollData | null;
  voiceNote?: VoiceNoteData | null;
  forwarded?: boolean;
  readByIds?: string[]; // WhatsApp double-check read receipts
  expiresAt?: string | null; // WhatsApp disappearing messages
  pinned: boolean;
  editedAt?: string | null;
  createdAt: string;
  isEncrypted?: boolean;
  ciphertext?: string;
  iv?: string;
  senderPublicKeyJwk?: JsonWebKey;
  systemNotice?: boolean;
}

export interface Thread {
  id: string;
  serverId: string;
  channelId: string;
  parentMessageId?: string;
  name: string;
  creatorId: string;
  archived: boolean;
  locked: boolean;
  createdAt: string;
}

export interface ForumPost {
  id: string;
  serverId: string;
  channelId: string;
  title: string;
  body: string;
  authorId: string;
  tags: string[];
  upvoteUserIds: string[];
  pinned: boolean;
  locked: boolean;
  threadId: string;
  createdAt: string;
}

export interface DmThread {
  id: string;
  name?: string;
  iconEmoji?: string;
  participantIds: string[];
  e2eeEnabled: boolean;
  disappearingSeconds?: number; // 0 = off, 30, 86400 (24h), 604800 (7d)
  createdAt: string;
  lastMessageAt: string;
}

export interface Invite {
  code: string;
  serverId: string;
  creatorId: string;
  maxUses: number | null;
  uses: number;
  expiresAt: string | null;
  createdAt: string;
  revoked?: boolean;
}

export interface AutoModConfig {
  serverId: string;
  enabled: boolean;
  blockedWords: string[];
  blockedRegex: string[];
  blockInvites: boolean;
  rateLimitMaxMessages: number;
  rateLimitWindowSeconds: number;
  action: 'block' | 'flag';
}

export interface AuditLogEntry {
  id: string;
  serverId: string;
  actorId: string;
  targetId?: string;
  action: string;
  reason: string;
  createdAt: string;
}

export interface ModReport {
  id: string;
  serverId: string;
  reporterId: string;
  targetUserId: string;
  messageId?: string;
  messageSnippet?: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolvedBy?: string;
  createdAt: string;
}

export interface UserSafetyPrefs {
  dmsFromMutualsOnly: boolean;
  phishingShieldEnabled: boolean;
  mediaSpoilerNonFriends: boolean;
  mediaSpoilerNewAccountsDays: number;
  friendIds: string[];
}

export interface VoiceParticipant {
  userId: string;
  channelId: string;
  serverId: string;
  muted: boolean;
  deafened: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  joinedAt: string;
}

export interface P2PTransfer {
  id: string;
  peerId: string;
  direction: 'send' | 'receive';
  fileName: string;
  fileSize: number;
  mimeType: string;
  transferredBytes: number;
  status: 'pending' | 'transferring' | 'verifying' | 'completed' | 'cancelled' | 'error';
  sha256?: string;
  verified?: boolean;
  downloadUrl?: string;
  error?: string;
}

export interface TurnConfig {
  enabled: boolean;
  urls: string;
  username: string;
  credential: string;
}

export interface SignalPacket {
  type:
    | 'voice:join'
    | 'voice:leave'
    | 'voice:state'
    | 'voice:presence-req'
    | 'rtc:offer'
    | 'rtc:answer'
    | 'rtc:ice'
    | 'p2p:request'
    | 'soundboard:play';
  from: string;
  to?: string;
  channelId?: string;
  serverId?: string;
  payload?: unknown;
}

export interface HearthSnapshot {
  users: Record<string, UserProfile>;
  friendRequests: FriendRequest[];
  friendsByUser: Record<string, string[]>; // userId -> friendUserIds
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
}
