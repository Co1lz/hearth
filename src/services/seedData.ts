import type { HearthSnapshot, SoundboardClip } from '../types';

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();
const hoursFromNow = (h: number) => new Date(now + h * 3_600_000).toISOString();

export const DEFAULT_SOUNDBOARD: SoundboardClip[] = [
  { id: 'snd_airhorn', serverId: 'default', name: 'Airhorn', emoji: '📯', synthPreset: 'airhorn' },
  { id: 'snd_fanfare', serverId: 'default', name: 'Fanfare', emoji: '🎺', synthPreset: 'fanfare' },
  { id: 'snd_rimshot', serverId: 'default', name: 'Rimshot', emoji: '🥁', synthPreset: 'rimshot' },
  { id: 'snd_boop', serverId: 'default', name: 'Boop', emoji: '🫧', synthPreset: 'boop' },
];

export const DEFAULT_CURRENT_USER_ID = 'usr_alex';

/**
 * Clean personal-first seed state:
 * - ZERO global/forced public communities (servers = []).
 * - Users create their own Communities, Groups, and Channels or join friends via Invite Code.
 * - Includes 3 local demo profiles with Friend Codes so you can test Friend Codes,
 *   Friend Requests, Group Chats, WhatsApp Status, Voice Notes, and E2EE right away.
 */
export function createSeedSnapshot(): HearthSnapshot {
  return {
    users: {
      usr_alex: {
        id: 'usr_alex',
        username: 'alex.dev',
        displayName: 'Alex Rivera',
        friendCode: 'UC-ALEX-2049',
        email: 'alex@urchat.app',
        emailVerified: true,
        emailVerifiedAt: daysAgo(400),
        avatarUrl: '🦊',
        avatarAnimated: true,
        bannerStyle: 'linear-gradient(125deg, #38bdf8, #0a84ff, #5e5ce6)',
        bannerAnimated: true,
        bio: 'Builder & open-web enthusiast.',
        status: 'online',
        lastSeenAt: minsAgo(1),
        customStatus: 'Available to chat',
        accentColor: '#0a84ff',
        createdAt: daysAgo(420),
      },
      usr_maya: {
        id: 'usr_maya',
        username: 'maya.sec',
        displayName: 'Maya Chen',
        friendCode: 'UC-MAYA-4821',
        email: 'maya@urchat.app',
        emailVerified: true,
        emailVerifiedAt: daysAgo(300),
        avatarUrl: '🦉',
        avatarAnimated: false,
        bannerStyle: 'linear-gradient(125deg, #30d158, #32ade6, #0a84ff)',
        bannerAnimated: true,
        bio: 'Privacy advocate & cryptography fan.',
        status: 'online',
        lastSeenAt: minsAgo(2),
        customStatus: 'Add me with UC-MAYA-4821',
        createdAt: daysAgo(310),
      },
      usr_kai: {
        id: 'usr_kai',
        username: 'kai.audio',
        displayName: 'Kai Nakamura',
        friendCode: 'UC-KAI9-7310',
        email: 'kai@urchat.app',
        emailVerified: true,
        emailVerifiedAt: daysAgo(170),
        avatarUrl: '🎧',
        avatarAnimated: false,
        bannerStyle: 'linear-gradient(135deg, #bf5af2, #0a84ff)',
        bio: 'Audio engineer & weekend gamer.',
        status: 'idle',
        lastSeenAt: minsAgo(18),
        customStatus: 'Listening to lo-fi',
        createdAt: daysAgo(180),
      },
      usr_sentinel: {
        id: 'usr_sentinel',
        username: 'urchat.guard',
        displayName: 'UrChat Safety',
        friendCode: 'UC-SAFE-0000',
        avatarUrl: '🛡️',
        bannerStyle: 'linear-gradient(135deg, #30d158, #0a84ff)',
        bio: 'Built-in community safety assistant.',
        status: 'online',
        createdAt: daysAgo(900),
        isBot: true,
      },
    },
    friendsByUser: {
      usr_alex: ['usr_maya', 'usr_kai'],
      usr_maya: ['usr_alex', 'usr_kai'],
      usr_kai: ['usr_alex', 'usr_maya'],
    },
    friendRequests: [],
    statusUpdates: [
      {
        id: 'st_maya_1',
        authorId: 'usr_maya',
        text: 'Testing end-to-end encrypted chats & audio clips on UrChat today! 🔐✨',
        backgroundStyle: 'linear-gradient(135deg, #0a84ff, #5e5ce6, #bf5af2)',
        viewedByIds: [],
        createdAt: minsAgo(25),
        expiresAt: hoursFromNow(23),
      },
      {
        id: 'st_kai_1',
        authorId: 'usr_kai',
        text: 'Who is up for a private group call later? 🎧',
        backgroundStyle: 'linear-gradient(135deg, #ff9f0a, #ff375f)',
        viewedByIds: [],
        createdAt: minsAgo(55),
        expiresAt: hoursFromNow(22),
      },
    ],
    starredMessageIds: [],
    // ZERO global communities! Create your own personal/friend communities anytime.
    servers: [],
    roles: [],
    members: [],
    channels: [],
    messagesByChannel: {},
    threads: [],
    messagesByThread: {},
    forumPosts: [],
    dmThreads: [
      {
        id: 'dm_alex_maya',
        participantIds: ['usr_alex', 'usr_maya'],
        e2eeEnabled: true,
        disappearingSeconds: 0,
        createdAt: daysAgo(5),
        lastMessageAt: minsAgo(10),
      },
      {
        id: 'dm_group_squad',
        name: 'Weekend Squad',
        iconEmoji: '✨',
        participantIds: ['usr_alex', 'usr_maya', 'usr_kai'],
        e2eeEnabled: false,
        disappearingSeconds: 0,
        createdAt: daysAgo(2),
        lastMessageAt: minsAgo(20),
      },
    ],
    dmMessagesByThread: {
      dm_alex_maya: [
        {
          id: 'dmsg_1',
          channelId: 'dm_alex_maya',
          authorId: 'usr_maya',
          content:
            'Hey! UrChat has read receipts, audio clips, Vanish Timer, and E2EE built in. Try reacting or bookmarking this message!',
          attachments: [],
          reactions: [{ emoji: '❤️', userIds: ['usr_alex'] }],
          readByIds: ['usr_maya', 'usr_alex'],
          pinned: false,
          createdAt: minsAgo(10),
        },
      ],
      dm_group_squad: [
        {
          id: 'dmsg_grp_1',
          channelId: 'dm_group_squad',
          authorId: 'usr_kai',
          content: 'No noisy global feeds here — just our own groups & communities! 🎉',
          attachments: [],
          reactions: [{ emoji: '🔥', userIds: ['usr_alex', 'usr_maya'] }],
          readByIds: ['usr_kai', 'usr_alex'],
          pinned: false,
          createdAt: minsAgo(20),
        },
      ],
    },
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
      friendIds: ['usr_maya', 'usr_kai'],
    },
  };
}
