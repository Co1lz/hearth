# 💬 UrChat — Fast, Safety-First, 100% Free Community Chat & Voice

**UrChat** is a fast, modern, Apple-inspired, 100% free ("Zero Nitro") chatting, 1080p/60fps voice & video calling, P2P file drop, and E2EE direct messaging web app built with **Vite + React 18 + TypeScript + Tailwind CSS + WebRTC + Web Crypto**, deployed on **GitHub Pages** with optional **Supabase Free Tier** cloud sync.

**Live Website:** https://co1lz.github.io/hearth/

---

## ✨ Key Features (100% Unlocked for Everyone)

- **Clean, Focused Features (100% Unlocked)**:
  - **Channels**: Text, Forum (tagged topics & upvotes), and Voice/Video rooms
  - **Rich Messaging**: Markdown + code blocks, spoilers, inline replies, threads, polls, reactions, pins, channel search, custom server emoji, and drag-and-drop file sharing
  - **Direct & Group Messages**: Friends list, Group DMs, and optional browser-native **E2EE** 1-on-1 DMs (`ECDH` P-256 + `AES-GCM` 256) with safety number verification
  - **Voice, Video & P2P**: Unthrottled **1080p/60fps screen share** with system audio, speaking rings, noise gate, Push-to-Talk, per-user volume (0%–200%), Soundboard, and direct **P2P File Drop** (`RTCDataChannel` with SHA-256 verification)
  - **Quick Navigation**: Press **`Ctrl+K`** anywhere to jump to any channel or DM
- **Zero Paywalls, Zero Nitro**:
  - **1080p / 60fps Screen Share** (`getDisplayMedia` with 8 Mbps encoding & system audio option)
  - **Animated Avatars & Profile Banners**, custom server emoji uploads, and **4 instant themes** (**OLED Pitch Black**, **Slate Dark**, **Midnight Indigo**, **Clean Light**) + custom accent color picker
  - **100 MB+ P2P File Drop** over WebRTC `RTCDataChannel` (64 KB chunked streaming with automatic SHA-256 integrity verification)
- **Dual-Mode Architecture**:
  - **Onboarding & Profiles**: Create an account with username, display name, optional email, and full profile customization (animated avatars/banners, bio, status, themes), or log in instantly.
  - **Local Sandbox Mode (Default)**: Works instantly with zero backend via `localStorage` + `BroadcastChannel`. Open UrChat in two browser tabs to test real-time chat, reactions, typing, moderation, E2EE DMs, WebRTC calling, and P2P transfers live.
  - **Live Cloud Mode (Supabase Free Tier)**: Activates automatically when `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` are set or pasted into the built-in **Connect Live Server** modal (Cloud icon on the left rail).
- **Safety-First Engine**:
  - **DMs from Friends/Mutuals Only** enabled by default
  - **Phishing & External Link Shield**: Detects lookalike domains, Punycode homoglyphs, raw IPs, insecure HTTP, and shorteners with an explicit confirmation modal
  - **Media Spoiler Shield**: Auto-blurs images from non-friends or accounts newer than X days until clicked
  - **AutoMod Panel**: Blocked words, regex rules, invite-link blocking, anti-spam rate limits, and per-channel slowmode
  - **Moderation & 1-Click Raid Lockdown**: Timeout (1m / 10m / 1h), Kick, Ban, Role Permission Editor, 1-click Raid Lockdown (pauses invites + 15s slowmode), transparent Audit Logs, Block User, and Server Mod Report Queue
  - **End-to-End Encrypted 1-on-1 DMs**: Browser-native Web Crypto API (`ECDH` P-256 + `AES-GCM` 256-bit) with a verifiable 30-digit safety number fingerprint
- **Voice, Video & Audio Controls**:
  - Live WebAudio `AnalyserNode` speaking rings, configurable **Noise Gate**, configurable **Push-to-Talk (PTT)** keybind, per-user local volume sliders (**0%–200% boost** + local mute), public Google STUN + optional custom TURN relay.

---

## 🚀 1. Run Locally (Instant Sandbox Mode)

```bash
git clone <your-repo-url>
cd URChat
npm install
npm run dev
```

Open `http://localhost:5173` in **two browser tabs**:
1. In Tab 2, click the **Settings (gear)** icon at the bottom-left → **Sandbox Switcher** → switch to **Maya Chen** or **Kai Nakamura**.
2. Send messages, add reactions, test **AutoMod** & **Raid Lockdown**, jump into **Hearth Lounge (1080p60)** for cross-tab WebRTC & P2P File Drop, or open an **E2EE DM** and verify your 30-digit safety number!

---

## 🌐 2. Deploy to GitHub Pages (Automated CI/CD)

HEARTH uses `HashRouter` and `base: './'` in `vite.config.ts` so deep links (`#/channels/...`, `#/invite/...`) never 404 on GitHub Pages.

1. Push this repository to GitHub on the `main` branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. *(Optional for Cloud Mode)* Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Settings → Secrets and variables → Actions**.
5. Every push to `main` automatically runs `.github/workflows/deploy.yml` (typecheck → Vite build → Pages deploy).

---

## ☁️ 3. Go Live with Supabase Free Tier (< 5 Minutes)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
   - This creates all 13 tables (`profiles`, `servers`, `server_members`, `roles`, `channels`, `messages`, `reactions`, `dm_threads`, `dm_messages`, `invites`, `automod_rules`, `audit_logs`, `reports`), strict Row-Level Security (RLS) policies, auto-profile triggers, and enables Supabase Realtime.
3. Copy your **Project URL** and **Anon Public Key** from **Project Settings → API**.
4. Either:
   - **In-App (Fastest)**: Click the **Cloud icon** at the bottom-left of HEARTH → paste your URL & Anon Key → click **Save & Activate Live Cloud Mode** → Sign Up / Sign In!
   - **Via `.env`**: Copy `.env.example` to `.env`, fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and restart `npm run dev` (or add them as GitHub Actions Secrets for production).

---

## 🛠️ Tech Stack

- **Frontend**: Vite 6, React 18, TypeScript (strict), Tailwind CSS, Zustand, React Router (`HashRouter`), Lucide Icons
- **Realtime & Cloud**: `localStorage` + `BroadcastChannel` (Sandbox Mode) / Supabase Auth, Postgres + RLS, Realtime Changes & Broadcast (Cloud Mode)
- **Media & P2P**: Native WebRTC (`RTCPeerConnection`, `RTCDataChannel`, `getUserMedia`, `getDisplayMedia`) + WebAudio API (`AnalyserNode`, `GainNode`)
- **Cryptography**: Native browser Web Crypto API (`ECDH` P-256 + `AES-GCM` 256-bit + `SHA-256`)
