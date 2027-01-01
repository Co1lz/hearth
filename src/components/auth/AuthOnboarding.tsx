import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { evaluatePasswordStrength, generateVerificationCode } from '../../services/authSecurity';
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
  const [step, setStep] = useState<'account' | 'verify' | 'profile'>('account');

  // Create Account fields
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Email verification step state
  const [expectedCode, setExpectedCode] = useState('');
  const [codeExpiresAt, setCodeExpiresAt] = useState(0);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [emailVerified, setEmailVerified] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Profile Setup fields
  const [avatarUrl, setAvatarUrl] = useState('🦊');
  const [avatarAnimated, setAvatarAnimated] = useState(true);
  const [bannerStyle, setBannerStyle] = useState(BANNER_PRESETS[0]);
  const [bannerAnimated, setBannerAnimated] = useState(true);
  const [bio, setBio] = useState('');
  const [customStatus, setCustomStatus] = useState('');

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const demoProfiles = Object.values(users).filter(
    (u) => !u.isBot && ['usr_alex', 'usr_maya', 'usr_kai'].includes(u.id)
  );

  const strength = evaluatePasswordStrength(password);

  const normalizeUsername = (raw: string) =>
    raw
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9._-]/g, '');

  const issueVerificationCode = () => {
    const code = generateVerificationCode();
    setExpectedCode(code);
    setCodeExpiresAt(Date.now() + 10 * 60_000);
    setOtpDigits(['', '', '', '', '', '']);
    setError(null);
    return code;
  };

  const handleContinueToVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = normalizeUsername(username);
    const cleanEmail = email.trim().toLowerCase();

    if (cleanUser.length < 2) {
      setError('Username must be at least 2 characters (letters, numbers, ., _, -).');
      return;
    }
    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address so we can verify your account.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const userTaken = Object.values(users).some(
      (u) => u.username.toLowerCase() === cleanUser
    );
    if (userTaken) {
      setError(`@${cleanUser} is already taken. Pick another username or switch to Log In.`);
      return;
    }

    const emailTaken = Object.values(users).some(
      (u) => u.email && u.email.toLowerCase() === cleanEmail
    );
    if (emailTaken) {
      setError(`${cleanEmail} is already registered. Switch to Log In instead.`);
      return;
    }

    setUsername(cleanUser);
    setEmail(cleanEmail);
    setEmailVerified(false);
    issueVerificationCode();
    setStep('verify');
    showToast(`Sent 6-digit verification code to ${cleanEmail}`, 'info');
  };

  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      setOtpDigits((prev) => prev.map((d, i) => (i === index ? '' : d)));
      return;
    }
    // Support pasting full 6-digit code
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setOtpDigits(next);
      otpRefs.current[Math.min(5, chars.length)]?.focus();
      setError(null);
      return;
    }
    setOtpDigits((prev) => prev.map((d, i) => (i === index ? clean : d)));
    setError(null);
    if (index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    if (Date.now() > codeExpiresAt) {
      setError('That code has expired. Click Resend Code for a fresh one.');
      return;
    }
    if (entered !== expectedCode) {
      setError('Incorrect verification code. Double-check the 6 digits and try again.');
      return;
    }
    setEmailVerified(true);
    setStep('profile');
    showToast('Email verified! Now customize your profile.', 'success');
  };

  const handleFinishCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await registerLocalAccount({
        username: normalizeUsername(username),
        displayName: displayName.trim(),
        email: email.trim().toLowerCase(),
        password,
        emailVerified,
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
      showToast(
        emailVerified
          ? `Welcome to UrChat, ${displayName.trim()}! Account verified.`
          : `Welcome to UrChat, ${displayName.trim()}! Verify your email anytime in Settings.`,
        'success'
      );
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
      const res = await loginLocalAccount(loginIdentifier.trim(), loginPassword);
      if (!res.ok) {
        setError(res.error || 'Invalid credentials.');
        return;
      }
      showToast('Signed in to UrChat!', 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickDemoLogin = async (handle: string, name: string) => {
    setBusy(true);
    try {
      await loginLocalAccount(handle, undefined, true);
      showToast(`Signed in as ${name} (Demo Profile)`, 'success');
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
    <div className="min-h-[100dvh] w-screen overflow-y-auto bg-hearth-stage text-hearth-text flex flex-col items-center justify-center p-4 sm:p-6 relative">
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
        <div className="px-6 pt-6 pb-4 text-center space-y-2">
          <div className="mx-auto w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#38bdf8] via-[#0a84ff] to-[#5e5ce6] flex items-center justify-center text-white shadow-glow">
            {step === 'verify' ? (
              <MailCheck className="w-7 h-7" />
            ) : (
              <MessageCircle className="w-7 h-7" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-[-0.02em]">
              {step === 'verify'
                ? 'Verify Your Email'
                : step === 'profile'
                ? 'Set Up Your Profile'
                : 'Welcome to UrChat'}
            </h1>
            <p className="text-xs text-hearth-muted mt-0.5">
              {step === 'verify'
                ? `Enter the 6-digit code sent to ${email}`
                : step === 'profile'
                ? 'Customize your look — animated avatars, banners, and themes are free forever.'
                : 'Fast, private, password-protected chat & studio voice.'}
            </p>
          </div>
        </div>

        {/* Step 1: Create Account or Log In */}
        {step === 'account' && (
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
              <form onSubmit={handleContinueToVerify} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-hearth-muted">
                      Username <span className="text-[#ff453a]">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-hearth-faint">
                        @
                      </span>
                      <input
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="alex.dev"
                        required
                        autoFocus
                        className="w-full pl-7 pr-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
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
                      className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-hearth-muted">
                    Email Address <span className="text-[#ff453a]">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-hearth-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-hearth-muted">
                    Password <span className="text-[#ff453a]">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-hearth-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      required
                      minLength={8}
                      className="w-full pl-9 pr-10 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-hearth-muted hover:text-hearth-text"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Live Password Strength Meter */}
                  {password.length > 0 && (
                    <div className="space-y-1 pt-0.5">
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((seg) => (
                          <div
                            key={seg}
                            className="h-1 rounded-full transition-colors"
                            style={{
                              backgroundColor:
                                seg <= strength.score ? strength.color : 'rgba(142,142,147,0.22)',
                            }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[10px]">
                        <span style={{ color: strength.color }} className="font-semibold">
                          {strength.label}
                        </span>
                        <span className="text-hearth-muted">
                          {!strength.checks.minLength
                            ? '8+ chars needed'
                            : !strength.checks.hasNumber
                            ? 'Add a number'
                            : !strength.checks.hasCaseOrSymbol
                            ? 'Add uppercase or symbol'
                            : 'PBKDF2-SHA256 protected'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-hearth-muted">
                    Confirm Password <span className="text-[#ff453a]">*</span>
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    required
                    className={`w-full px-3.5 py-2 rounded-xl bg-hearth-input border text-sm focus:outline-none focus:ring-2 focus:ring-hearth-accent/20 ${
                      confirmPassword && confirmPassword !== password
                        ? 'border-[#ff453a]'
                        : 'border-hearth-border focus:border-hearth-accent'
                    }`}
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
                  Continue &amp; Verify Email
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <form onSubmit={handleLogin} className="space-y-3">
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

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-hearth-muted">Password</label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-hearth-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        required
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-hearth-input border border-hearth-border text-sm focus:outline-none focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-hearth-muted hover:text-hearth-text"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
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
                    {busy ? 'Verifying...' : 'Log In to UrChat'}
                  </button>
                </form>

                {/* Instant 1-Click Local Demo Profiles */}
                {demoProfiles.length > 0 && (
                  <div className="pt-3 border-t border-hearth-border space-y-2">
                    <div className="text-[11px] font-medium text-hearth-muted text-center">
                      Or try a local demo profile (no password required)
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {demoProfiles.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          disabled={busy}
                          onClick={() => handleQuickDemoLogin(u.username, u.displayName)}
                          className="flex flex-col items-center gap-1 p-2 rounded-xl bg-hearth-input border border-hearth-border hover:border-hearth-accent/60 text-center apple-press"
                        >
                          <Avatar user={u} size="xs" showStatus />
                          <div className="text-[11px] font-semibold truncate w-full">
                            {u.displayName.split(' ')[0]}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-hearth-border flex items-center justify-between text-[11px] text-hearth-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#30d158]" />
                PBKDF2 Password + E2EE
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
        )}

        {/* Step 2: 6-Digit Email Verification */}
        {step === 'verify' && (
          <form onSubmit={handleVerifyEmail} className="px-6 pb-6 space-y-4">
            {/* Local Sandbox Delivered Email Preview */}
            <div className="p-3.5 rounded-2xl bg-hearth-accentSoft/60 border border-hearth-accent/35 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-hearth-accent flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  UrChat Sandbox Inbox
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(expectedCode).catch(() => {});
                    setCopiedCode(true);
                    showToast(`Copied verification code ${expectedCode}`, 'success');
                    window.setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 text-hearth-accent hover:underline font-semibold"
                >
                  {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedCode ? 'Copied' : 'Copy Code'}
                </button>
              </div>
              <div className="flex items-center justify-between bg-hearth-elevated/90 rounded-xl px-3.5 py-2 border border-hearth-border">
                <span className="text-[11px] text-hearth-muted">Your 6-digit code:</span>
                <span
                  data-testid="sandbox-verification-code"
                  className="font-mono text-base font-bold tracking-[0.22em] text-hearth-text"
                >
                  {expectedCode}
                </span>
              </div>
              <p className="text-[10px] text-hearth-muted leading-snug">
                Running in Local Sandbox Mode (no SMTP server). Connect Supabase Cloud in Settings
                to send real emails.
              </p>
            </div>

            {/* 6-Digit Auto-Advancing OTP Boxes */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-hearth-muted block text-center">
                Enter 6-Digit Verification Code
              </label>
              <div className="grid grid-cols-6 gap-2">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    aria-label={`Verification digit ${idx + 1}`}
                    value={digit}
                    autoFocus={idx === 0}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    className="h-12 rounded-xl bg-hearth-input border border-hearth-border focus:border-hearth-accent focus:ring-2 focus:ring-hearth-accent/25 text-center font-mono text-lg font-bold focus:outline-none"
                  />
                ))}
              </div>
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
              <BadgeCheck className="w-4 h-4" />
              Verify Email &amp; Continue
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('account');
                  setError(null);
                }}
                className="text-hearth-muted hover:text-hearth-text inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Edit Email
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    issueVerificationCode();
                    showToast(`Sent a new 6-digit code to ${email}`, 'info');
                  }}
                  className="text-hearth-accent hover:underline inline-flex items-center gap-1 font-medium"
                >
                  <RefreshCw className="w-3 h-3" />
                  Resend
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailVerified(false);
                    setError(null);
                    setStep('profile');
                  }}
                  className="text-hearth-muted hover:text-hearth-text"
                >
                  Verify later
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Step 3: Set Up Profile Page */}
        {step === 'profile' && (
          <form onSubmit={handleFinishCreate} className="px-6 pb-6 space-y-4">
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
                {emailVerified ? (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded-full bg-[#30d158]/15 text-[#30d158] font-semibold">
                    <BadgeCheck className="w-3 h-3" />
                    Email Verified
                  </span>
                ) : (
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#ff9f0a]/15 text-[#ff9f0a] font-semibold">
                    Unverified Email
                  </span>
                )}
              </div>
              <div className="px-4 pb-3.5">
                <div className="font-semibold text-sm">{displayName}</div>
                <div className="text-xs text-hearth-muted">
                  @{username} {email ? `• ${email}` : ''}
                </div>
                {bio && <p className="text-xs text-hearth-muted mt-1.5 line-clamp-2">{bio}</p>}
              </div>
            </div>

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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                value={customStatus}
                onChange={(e) => setCustomStatus(e.target.value)}
                placeholder="Mood / tagline (optional)"
                className="px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs focus:outline-none focus:border-hearth-accent"
              />
              <input
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Short bio (optional)"
                className="px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs focus:outline-none focus:border-hearth-accent"
              />
            </div>

            <div className="p-3 rounded-2xl bg-hearth-input border border-hearth-border space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-hearth-muted">Theme</span>
                <div className="flex items-center gap-1 flex-wrap justify-end">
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
