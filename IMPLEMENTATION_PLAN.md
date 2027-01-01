# HEARTH — Implementation Plan

> Fast, modern, safety-first, 100% anti-P2W ("Zero Nitro") chatting, voice/video calling, and community web platform built for GitHub Pages and optional Supabase Cloud multiplayer.

---

## 1. Architecture Overview

HEARTH follows a strict **Dual-Mode Adapter Architecture** where the UI and Zustand state stores talk exclusively to a unified `DataAdapter` interface:

- **Local Sandbox Mode (`LocalDemoAdapter`)**: Active by default when `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are absent. Persists full state in `localStorage` and broadcasts mutations, typing indicators, presence heartbeats, and WebRTC signaling packets across browser tabs via the native `BroadcastChannel` API (`hearth_sync_v1`). Ships with richly seeded communities, channels, custom emojis, roles, bots, and sample messages so opening two tabs immediately demonstrates live real-time chat, reactions, moderation, E2EE DMs, voice/video, and P2P file transfers.
- **Live Cloud Mode (`SupabaseAdapter`)**: Activates automatically when Vite env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are present OR entered at runtime through the **Connect Live Server** modal (persisted safely in `localStorage`). Uses Supabase Auth (email/password + guest/magic link support), PostgreSQL with strict Row-Level Security (RLS), Postgres Changes + Broadcast + Presence over Supabase Realtime, and Realtime Broadcast channels for WebRTC signaling.

---

## 2. Exact File Tree

```text
URChat/
├── .github/
│   └── workflows/
│       └── deploy.yml                  # Automated GitHub Pages CI/CD build & deploy
├── public/
│   ├── manifest.json                   # PWA Web App Manifest
│   └── icons/
│       ├── icon-192.png                # Generated PWA app icon (192x192)
│       ├── icon-512.png                # Generated PWA app icon (512x512)
│       └── favicon.svg                 # Crisp Hearth vector icon
├── supabase/
│   └── schema.sql                      # Complete Postgres schema, RLS policies & Realtime config
├── index.html                          # Entry HTML with PWA meta & theme bootstrap
├── package.json                        # Dependencies & scripts
├── tsconfig.json                       # Strict TypeScript configuration
├── vite.config.ts                      # Vite config with GitHub Pages base path
├── tailwind.config.js                  # Tailwind CSS config with CSS variable theme tokens
├── postcss.config.js                   # PostCSS config
├── .env.example                        # Template for optional Supabase Live Mode
├── IMPLEMENTATION_PLAN.md              # This architectural plan
├── README.md                           # Local dev, GitHub Pages, and 5-min Supabase setup guide
└── src/
    ├── main.tsx                        # React 18 root + HashRouter
    ├── App.tsx                         # Top-level app shell, modals, keyboard shortcuts, sync lifecycle
    ├── index.css                       # 4 theme palettes, custom accent vars, animations, scrollbars
    ├── types/
    │   └── index.ts                    # Canonical TypeScript types (User, Server, Channel, Message, Safety, RTC, E2EE)
    ├── services/
    │   ├── adapter.ts                  # DataAdapter interface + active adapter factory/resolver
    │   ├── seedData.ts                 # Pre-seeded servers, channels, roles, emojis, messages, DMs
    │   ├── localDemoAdapter.ts         # localStorage + BroadcastChannel real-time implementation
    │   ├── supabaseClient.ts           # Dynamic Supabase client manager (env + runtime modal config)
    │   ├── supabaseAdapter.ts          # Full Supabase Auth + Postgres + Realtime + Presence implementation
    │   ├── safetyEngine.ts             # AutoMod filter, rate limiter, phishing URL analyzer, media spoiler check
    │   ├── cryptoE2EE.ts               # Native Web Crypto API (ECDH P-256 + AES-GCM 256 + safety fingerprint)
    │   ├── audioEngine.ts              # WebAudio AnalyserNode speaking ring, noise gate, per-user GainNode (0-200%)
    │   ├── webrtcManager.ts            # Multi-peer RTCPeerConnection, 1080p60 getDisplayMedia, STUN/TURN signaling
    │   └── p2pFileTransfer.ts          # RTCDataChannel 64KB chunked file transfer + SHA-256 verify + progress/cancel
    ├── store/
    │   ├── useAppStore.ts              # Core servers, channels, messages, DMs, members, roles, safety, audit, reports
    │   ├── useVoiceStore.ts            # Voice/video room state, speaking map, screen share, per-user volumes, P2P transfers
    │   └── useUIStore.ts               # Theme, accent color, mobile drawer state, active modals, search/pins/safety drawers
    ├── utils/
    │   ├── markdown.tsx                # Full Markdown renderer (code highlight + copy, spoilers, quotes, custom emoji, safe links)
    │   ├── permissions.ts              # Role permission bitmask/flag evaluation helpers
    │   └── format.ts                   # Timestamps, date dividers, file size, invite code helpers
    └── components/
        ├── layout/
        │   ├── ServerRail.tsx          # Leftmost rail: Home/DMs, server icons w/ unread pills, Create/Join, Safety, Cloud
        │   ├── ChannelSidebar.tsx      # Server header w/ Raid badge, collapsible Text/Voice categories, Voice panel, User footer
        │   ├── MemberDrawer.tsx        # Right toggleable drawer: status groups, role badges, profile popover, Audit/Safety tabs
        │   └── MobileNav.tsx           # Swipeable mobile/tablet top bar & drawer backdrop
        ├── chat/
        │   ├── ChatStage.tsx           # Main text channel or DM stage (header, search, pins, E2EE bar, messages, composer)
        │   ├── MessageList.tsx         # Grouped messages, date dividers, media spoiler shield, reactions, actions
        │   ├── MessageComposer.tsx     # Drag-and-drop composer, reply preview, custom emoji picker, slowmode countdown, P2P send
        │   ├── SearchDrawer.tsx        # Full-text search with from:, has:file, pinned:true filters
        │   ├── PinsDrawer.tsx          # Pinned messages drawer
        │   └── DmHomeView.tsx          # Friends, DM threads list, start new DM, safety privacy indicator
        ├── voice/
        │   ├── VoiceStage.tsx          # Adaptive video/voice grid, pinned 1080p60 screen share, speaking rings, floating controls
        │   ├── VoiceControlBar.tsx     # Active voice bar in sidebar (mute, deafen, cam, screen, noise gate, PTT, ping, leave)
        │   ├── ParticipantVolumePopover.tsx # 0-200% local volume slider + local mute per user
        │   └── P2PTransferPanel.tsx    # Live P2P RTCDataChannel transfer queue with progress, SHA-256 status, cancel/save
        ├── safety/
        │   ├── SafetyCenterModal.tsx   # User safety settings (DM privacy, phishing shield, media blur, blocked users)
        │   ├── ServerSafetyModal.tsx   # AutoMod rules, Raid Lockdown toggle, Audit Log viewer, Mod Report Queue
        │   ├── ExternalLinkModal.tsx   # Phishing & External Link Shield confirmation dialog with risk indicators
        │   ├── E2EEVerifyModal.tsx     # Safety number fingerprint verification & key rotation for 1-on-1 DMs
        │   └── ReportModal.tsx         # Report message / user into Server Mod Queue
        └── modals/
            ├── CreateJoinServerModal.tsx # Create server (custom icon/banner) or Join via invite code
            ├── ServerSettingsModal.tsx   # Overview, Roles & Permissions Editor, Custom Emoji Manager, Invites Manager
            ├── CreateChannelModal.tsx    # Create text/voice channel with slowmode option
            ├── UserSettingsModal.tsx     # Profile (animated avatar/banner, bio), Themes & Accent, Voice/PTT/TURN, Sandbox User Switcher
            ├── ProfilePopover.tsx        # Rich profile card (banner, bio, mutuals, Quick DM, Mod Timeout/Kick/Ban, Block/Report)
            └── ConnectLiveModal.tsx      # Supabase Cloud Mode setup + Auth (Sign In / Sign Up / Switch back to Sandbox)
```

---

## 3. State Stores & Data Flow

1. **`useUIStore`** (persisted to `localStorage`):
   - `theme`: `'oled' | 'slate' | 'indigo' | 'light'`
   - `accentColor`: hex string (default `#6366f1`)
   - `showMemberDrawer`: boolean, `rightDrawerTab`: `'members' | 'audit' | 'reports'`
   - `mobileDrawer`: `'none' | 'left' | 'right'`
   - Active modal states + pending external link URL for Phishing Shield + active profile popover target.

2. **`useAppStore`**:
   - Holds `mode: 'local' | 'supabase'`, `currentUser`, `users`, `servers`, `channels`, `messagesByChannel`, `dmThreads`, `dmMessagesByThread`, `roles`, `invites`, `automodByServer`, `auditLogsByServer`, `reportsByServer`, `typingByChannel`, `blockedUserIds`, `safetyPrefs`.
   - Subscribes to `adapter.subscribe(event)` so any cross-tab `BroadcastChannel` or Supabase Realtime event updates state immediately with zero page reloads.

3. **`useVoiceStore`**:
   - Holds `activeVoiceChannelId`, `activeServerId`, `participants`, `localStream`, `screenStream`, `remoteStreams`, `remoteScreenStreams`, `speakingMap`, `muted`, `deafened`, `cameraOn`, `screenSharing`, `noiseGateEnabled`, `noiseGateThreshold`, `pttEnabled`, `pttKey`, `pttActive`, `pingMs`, `userVolumes` (`0..200`), `localMutedUsers`, `turnConfig`, `p2pTransfers`.

---

## 4. WebRTC Signaling & P2P File Transfer Flow

```mermaid
sequenceDiagram
    participant PeerA as Tab A / Peer A
    participant Sig as Signal Bus (BroadcastChannel or Supabase Realtime)
    participant PeerB as Tab B / Peer B

    PeerA->>Sig: voice:join { channelId, userId }
    Sig-->>PeerB: voice:join { channelId, userId }
    PeerB->>PeerB: Create RTCPeerConnection (STUN + optional TURN) + add local tracks + create DataChannel "hearth-p2p"
    PeerB->>Sig: rtc:offer { to: PeerA, from: PeerB, sdp }
    Sig-->>PeerA: rtc:offer
    PeerA->>PeerA: setRemoteDescription + add tracks + createAnswer
    PeerA->>Sig: rtc:answer { to: PeerB, from: PeerA, sdp }
    Sig-->>PeerB: rtc:answer
    PeerA<<->>PeerB: rtc:ice-candidate exchange -> Direct P2P Media & DataChannel Connected
    Note over PeerA,PeerB: 1080p/60fps Screen Share (renegotiation) & 64KB chunked P2P File Transfer w/ SHA-256 verify
```

---

## 5. Phased Execution Plan

- **Phase 1**: Project scaffolding, Tailwind 4-theme system + accent CSS variables, PWA manifest & icons, GitHub Actions Pages workflow, `LocalDemoAdapter`, seed data, and full responsive 4-column chat UI. Verify `npx tsc --noEmit && npm run build`.
- **Phase 2**: `SupabaseAdapter`, `supabase/schema.sql` (all 13 tables + strict RLS + Realtime), Auth & Connect Live Server modal, Role & Permission Editor, Custom Emoji Manager, and Invite Manager (`#/invite/:code`). Verify `npx tsc --noEmit && npm run build`.
- **Phase 3**: WebRTC multi-peer manager, 1080p/60fps screen share, WebAudio `AnalyserNode` speaking rings + Noise Gate + PTT + per-user `GainNode` volume (0–200%), and `RTCDataChannel` chunked P2P file transfer with SHA-256 integrity verification. Verify `npx tsc --noEmit && npm run build`.
- **Phase 4**: Full Safety Engine (AutoMod word/regex/invite/rate-limit/slowmode, Phishing & External Link Shield, Media Spoiler Shield, Timeout/Kick/Ban, 1-click Raid Lockdown, Audit Log, Block/Report Mod Queue), Web Crypto E2EE 1-on-1 DMs with safety number verification, mobile drawer polish, and comprehensive `README.md`.
- **Final QA Gate**: Strict TypeScript check, production build, and live browser QA confirming zero console errors, theme switching, real-time cross-tab sync in Local Sandbox Mode, safety shield, and E2EE flows.
