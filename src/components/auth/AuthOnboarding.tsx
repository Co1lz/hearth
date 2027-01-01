import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  LogIn,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';
import { AppleSwitch } from '../common/AppleSwitch';
import type { ThemeId } from '../../types';

const AVATAR_PRESETS = ['🦊', '🦉', '🎧', '✨', '🚀', '🐼', '🦁', '🐙', '⚡', '🎨'];

const BANNER_PRESETS = [
  'linear-gradient(125deg, #38bdf8, #0a84ff, #5e5ce6)',
  'linear-gradient(125deg, #ff9f0a, #ff375f, #bf5af2)',
  'linear-gradient(125deg, #30d158, #32ade6, #0a84ff)',
  'linear-gradient(125deg, #5e5ce6, #bf5af2, #ff375f)',
];

const ACCENT_PRESETS = ['#0a84ff', '#bf5af2', '#ff375f', '#ff9f0a', '#30d158', '#64d2ff'];

const THEME_OPTIONS: { id: ThemeId; label: string }[] = [
  { id: 'slate', label: 'Graphite' },
  { id: 'light', label: 'Daylight' },
  { id: 'oled', label: 'OLED' },
  { id: 'frost', label: 'Frost' },
  { id: 'forest', label: 'Pine' },
  { id: 'paper', label: 'Paper' },
];

export const AuthOnboarding: React.FC = () => {
  const users = useAppStore((s) => s.users);
  const registerLocalAccount = useAppStore((s) => s.registerLocalAccount);
  const loginLocalAccount = useAppStore((s) => s.loginLocalAccount);

  const theme = useUIStore((s) => s.theme);
  const accentColor = useUIStore((s) => s.accentColor);
  const setTheme = useUIStore((s) => s.setTheme);
  const setAccentColor = useUIStore((s) => s.setAccentColor);
  const openModal = useUIStore((s) => s.openModal);
  const showToast = useUIStore((s) => s.showToast);

  const [tab, setTab] = useState<'create' | 'login'>('create');
  const [step, setStep] = useState<'account' | 'profile'>('account');

  // Create Account fields
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');

  // Profile Setup fields
  const [avatarUrl, setAvatarUrl] = useState('🦊');
  const [avatarAnimated, setAvatarAnimated] = useState(true);
  const [bannerStyle, setBannerStyle] = useState(BANNER_PRESETS[0]);
  const [bannerAnimated, setBannerAnimated] = useState(true);
  const [bio, setBio] = useState('');
  const [customStatus, setCustomStatus] = useState('');

  // Login field
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const existingHumans = Object.values(users).filter((u) => !u.isBot);

  const normalizeUsername = (raw: string) =>
    raw
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9._-]/g, '');

  const handleContinueToProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = normalizeUsername(username);
    if (cleanUser.length < 2) {
      setError('Username must be at least 2 characters (letters, numbers, ., _, -).');
      return;
    }
    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address, or leave it blank.');
      return;
    }
    const taken = Object.values(users).some(
      (u) => u.username.toLowerCase() === cleanUser
    );
    if (taken) {
      setError(`@${cleanUser} is already taken. Pick another username or switch to Log In.`);
      return;
    }
    setUsername(cleanUser);
    setStep('profile');
  };

  const handleFinishCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await registerLocalAccount({
        username: normalizeUsername(username),
        displayName: displayName.trim(),
        email: email.trim() || undefined,
        avatarUrl,
        avatarAnimated,
        bannerStyle,
        bannerAnimated,
        bio: bio.trim(),
        customStatus: customStatus.trim() || 'Online on UrChat',
        accentColor,
      });
      if (!res.ok) {
        setError(res.error || 'Could not create account.');
        setStep('account');
        return;
      }
      showToast(`Welcome to UrChat, ${displayName.trim()}!`, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginIdentifier.trim()) {
      setError('Enter your username or email.');
      return;
    }
    setBusy(true);
    try {
      const res = await loginLocalAccount(loginIdentifier.trim());
      if (!res.ok) {
        setError(res.error || 'Account not found.');
        return;
      }
      showToast('Signed in to UrChat!', 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickLogin = async (handle: string, name: string) => {
    setBusy(true);
    try {
      await loginLocalAccount(handle);
      showToast(`Signed in as ${name}`, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen w-screen overflow-y-auto bg-hearth-stage text-hearth-text flex flex-col items-center justify-center p-4 sm:p-6 relative">
      {/* Subtle Apple ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(10, 132, 255, 0.22), transparent 45%), radial-gradient(circle at 80% 75%, rgba(94, 92, 230, 0.18), transparent 45%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md apple-modal overflow-hidden animate-fade-in">
        {/* Brand Header */}
        <div className="px-6 pt-7 pb-4 text-center space-y-2">
          <div className="mx-auto w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#38bdf8] via-[#0a84ff] to-[#5e5ce6] flex items-center justify-center text-white shadow-glow">
            <MessageCircle className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-[-0.02em]">
              {step === 'profile' ? 'Set Up Your Profile' : 'Welcome to UrChat'}
            </h1>
            <p className="text-xs text-hearth-muted mt-0.5">
              {step === 'profile'
                ? 'Customize your look — animated avatars, banners, and themes are 100% free.'
                : 'Fast, private, zero-paywall chat & 1080p60 voice.'}
            </p>
          </div>
        </div>

        {/* Step 1: Create Account or Log In */}
        {step === 'account' ? (
          <div className="px-6 pb-6 space-y-5">
            <div className="apple-segmented flex gap-1">
              <button
                type="button"
                onClick={() => {
                  setTab('create');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 apple-press ${
                  tab === 'create'
                    ? 'bg-hearth-elevated text-hearth-text shadow-sm'
                    : 'text-hearth-muted hover:text-hearth-text'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 apple-press ${
                  tab === 'login'
                    ? 'bg-hearth-elevated text-hearth-text shadow-sm'
                    : 'text-hearth-muted hover:text-hearth-text'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Log In
              </button>
            </div>

            {tab === 'create' ? (
              <form onSubmit={handleContinueToProfile} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-hearth-muted">
                    Username <span className="text-[#ff453a]">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-hearth-faint">
                      @
                    </span>
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="alex.dev"
                      required
                      autoFocus
                      className="w-full pl-7 pr-3.5 py-2.5 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-hearth-muted">
                    Display Name <span className="text-[#ff453a]">*</span>
                  </label>
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-hearth-muted flex items-center justify-between">
                    <span>Email</span>
                    <span className="text-[11px] text-hearth-faint">Optional</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
                  />
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-sm font-semibold inline-flex items-center justify-center gap-2 apple-press shadow-glow"
                >
                  Continue to Profile Setup
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-hearth-muted">
                      Username or Email
                    </label>
                    <input
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="@alex.dev or you@example.com"
                      required
                      autoFocus
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
                    />
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-50 text-white text-sm font-semibold apple-press shadow-glow"
                  >
                    {busy ? 'Signing in...' : 'Log In to UrChat'}
                  </button>
                </form>

                {/* Instant 1-Click Existing / Demo Accounts */}
                {existingHumans.length > 0 && (
                  <div className="pt-3 border-t border-hearth-border space-y-2">
                    <div className="text-[11px] font-medium text-hearth-muted text-center">
                      Or quick sign-in to an existing profile
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {existingHumans.slice(0, 4).map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          disabled={busy}
                          onClick={() => handleQuickLogin(u.username, u.displayName)}
                          className="flex items-center gap-2 p-2 rounded-xl bg-hearth-input border border-hearth-border hover:border-hearth-accent/60 text-left apple-press"
                        >
                          <Avatar user={u} size="xs" showStatus />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{u.displayName}</div>
                            <div className="text-[10px] text-hearth-muted truncate">@{u.username}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Footer Privacy & Cloud Connect */}
            <div className="pt-3 border-t border-hearth-border flex items-center justify-between text-[11px] text-hearth-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#30d158]" />
                E2EE Keys Auto-Generated
              </span>
              <button
                type="button"
                onClick={() => openModal('connect-live')}
                className="inline-flex items-center gap-1 text-hearth-accent hover:underline font-medium"
              >
                <Cloud className="w-3.5 h-3.5" />
                Cloud Server
              </button>
            </div>
          </div>
        ) : (
          /* Step 2: Set Up Profile Page */
          <form onSubmit={handleFinishCreate} className="px-6 pb-6 space-y-4">
            {/* Live Apple Profile Preview Card */}
            <div className="rounded-2xl overflow-hidden border border-hearth-border bg-hearth-sidebar shadow-sm">
              <div
                className={`h-20 ${bannerAnimated ? 'hearth-animated-banner' : ''}`}
                style={{ background: bannerStyle }}
              />
              <div className="px-4 pb-3.5 -mt-8 flex items-end justify-between">
                <Avatar
                  user={{
                    id: 'preview',
                    username,
                    displayName,
                    friendCode: 'UC-NEW0-0001',
                    avatarUrl,
                    avatarAnimated,
                    bannerStyle,
                    bannerAnimated,
                    bio,
                    status: 'online',
                    createdAt: new Date().toISOString(),
                  }}
                  size="xl"
                  showStatus
                />
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-hearth-accentSoft text-hearth-accent font-semibold">
                  Live Preview
                </span>
              </div>
              <div className="px-4 pb-3.5">
                <div className="font-semibold text-sm">{displayName}</div>
                <div className="text-xs text-hearth-muted">
                  @{username} {email ? `• ${email}` : ''}
                </div>
                {bio && <p className="text-xs text-hearth-muted mt-1.5 line-clamp-2">{bio}</p>}
              </div>
            </div>

            {/* Avatar Presets & Upload */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-hearth-muted">Choose Avatar</span>
                <label className="inline-flex items-center gap-1 text-hearth-accent cursor-pointer hover:underline font-medium">
                  <Upload className="w-3 h-3" />
                  Upload Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleAvatarUpload(e.target.files[0])}
                  />
                </label>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {AVATAR_PRESETS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setAvatarUrl(av)}
                    className={`h-9 rounded-xl border text-lg flex items-center justify-center apple-press ${
                      avatarUrl === av
                        ? 'border-hearth-accent bg-hearth-accentSoft'
                        : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                    }`}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>

            {/* Banner Presets */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-hearth-muted block">Profile Banner</span>
              <div className="grid grid-cols-4 gap-2">
                {BANNER_PRESETS.map((b, idx) => (
                  <button
                    key={b}
                    type="button"
                    aria-label={`Choose banner preset ${idx + 1}`}
                    onClick={() => setBannerStyle(b)}
                    style={{ background: b }}
                    className={`h-8 rounded-xl border-2 apple-press ${
                      bannerStyle === b ? 'border-white scale-[1.03]' : 'border-transparent opacity-85'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Bio & Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                value={customStatus}
                onChange={(e) => setCustomStatus(e.target.value)}
                placeholder="Status (optional)"
                className="px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs focus:outline-none focus:border-hearth-accent"
              />
              <input
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Short bio (optional)"
                className="px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs focus:outline-none focus:border-hearth-accent"
              />
            </div>

            {/* Theme & Accent */}
            <div className="p-3 rounded-2xl bg-hearth-input border border-hearth-border space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-hearth-muted">Appearance</span>
                <div className="flex items-center gap-1">
                  {THEME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium transition ${
                        theme === t.id
                          ? 'bg-hearth-accent text-white'
                          : 'text-hearth-muted hover:text-hearth-text'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-hearth-muted">Accent</span>
                <div className="flex items-center gap-1.5">
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Choose accent ${hex}`}
                      onClick={() => setAccentColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-5 h-5 rounded-full border-2 transition ${
                        accentColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-transparent opacity-80'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-hearth-border">
                <span className="text-hearth-muted">Animated Avatar &amp; Banner</span>
                <AppleSwitch
                  checked={avatarAnimated && bannerAnimated}
                  onChange={(v) => {
                    setAvatarAnimated(v);
                    setBannerAnimated(v);
                  }}
                  ariaLabel="Toggle animated avatar and banner"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs">
                {error}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep('account')}
                className="px-4 py-2.5 rounded-full bg-hearth-input border border-hearth-border text-xs font-semibold inline-flex items-center gap-1 hover:bg-hearth-hover apple-press"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 apple-press shadow-glow"
              >
                <Sparkles className="w-4 h-4" />
                {busy ? 'Creating Account...' : 'Enter UrChat'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
