import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCheck,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  Mail,
  Mic,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { useVoiceStore } from '../../store/useVoiceStore';
import { webrtcManager } from '../../services/webrtcManager';
import { evaluatePasswordStrength } from '../../services/authSecurity';
import { Avatar } from '../common/Avatar';
import { AppleSwitch } from '../common/AppleSwitch';
import type {
  AudioProfileId,
  BubbleStyleId,
  CornerRadiusId,
  DensityId,
  FontFamilyId,
  FontSizeId,
  ThemeId,
  UiScaleId,
  WallpaperId,
} from '../../types';

const THEMES: { id: ThemeId; name: string; desc: string; swatch: string[] }[] = [
  { id: 'slate', name: 'Graphite Dark', desc: 'Crisp studio dark', swatch: ['#161619', '#1c1c1e'] },
  { id: 'light', name: 'Daylight Light', desc: 'Clean bright glass', swatch: ['#f5f5f7', '#ffffff'] },
  { id: 'oled', name: 'Obsidian OLED', desc: 'True pitch black', swatch: ['#000000', '#0a0a0c'] },
  { id: 'indigo', name: 'Midnight', desc: 'Deep twilight blue', swatch: ['#0e1324', '#13192e'] },
  { id: 'frost', name: 'Nordic Frost', desc: 'Cool glacier slate', swatch: ['#0e1824', '#1b2c40'] },
  { id: 'forest', name: 'Forest Pine', desc: 'Calm deep emerald', swatch: ['#0c1712', '#182b22'] },
  { id: 'rose', name: 'Rosewood', desc: 'Warm dark plum', swatch: ['#1b0f18', '#2e1b2a'] },
  { id: 'paper', name: 'Warm Paper', desc: 'Soft cream daylight', swatch: ['#f3eee3', '#faf7f0'] },
];

const ACCENTS = ['#0a84ff', '#5e5ce6', '#bf5af2', '#ff375f', '#ff9f0a', '#30d158', '#32ade6', '#ff453a'];

const WALLPAPERS: { id: WallpaperId; label: string }[] = [
  { id: 'none', label: 'Clean' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'mesh', label: 'Prism' },
  { id: 'waves', label: 'Silk' },
  { id: 'dots', label: 'Dots' },
];

const BUBBLE_STYLES: { id: BubbleStyleId; label: string; desc: string }[] = [
  { id: 'pill', label: 'Rounded Pill', desc: 'Smooth classic curves' },
  { id: 'soft', label: 'Soft Card', desc: 'Modern crisp corners' },
  { id: 'glass', label: 'Liquid Glass', desc: 'Frosted translucent glow' },
];

const FONTS: { id: FontFamilyId; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'serif', label: 'Editorial' },
  { id: 'mono', label: 'Mono' },
];

const FONT_SIZES: { id: FontSizeId; label: string }[] = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Default' },
  { id: 'lg', label: 'Large' },
];

const CORNER_RADII: { id: CornerRadiusId; label: string }[] = [
  { id: 'sharp', label: 'Crisp' },
  { id: 'apple', label: 'Balanced' },
  { id: 'pill', label: 'Soft' },
];

const UI_SCALES: { id: UiScaleId; label: string }[] = [
  { id: 'compact', label: 'Compact' },
  { id: 'auto', label: 'Auto Fit' },
  { id: 'large', label: 'Large' },
];

const AUDIO_PROFILES: { id: AudioProfileId; label: string; spec: string; desc: string }[] = [
  { id: 'studio', label: 'Voice Studio', spec: '128 kbps • DSP', desc: 'Rumble cut, vocal clarity EQ & leveling' },
  { id: 'music', label: 'Hi-Fi Stereo', spec: '256 kbps • Stereo', desc: 'Uncompressed raw stereo for music & podcasts' },
  { id: 'low-bandwidth', label: 'Eco Voice', spec: '48 kbps • Low Data', desc: 'Crystal speech on weak mobile networks' },
];

const BANNER_PRESETS = [
  'linear-gradient(125deg, #38bdf8, #0a84ff, #5e5ce6)',
  'linear-gradient(125deg, #ff9f0a, #ff375f, #bf5af2)',
  'linear-gradient(125deg, #30d158, #32ade6, #0a84ff)',
  'linear-gradient(125deg, #8b5cf6, #ec4899, #3b82f6)',
];

export const UserSettingsModal: React.FC = () => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const mode = useAppStore((s) => s.mode);
  const updateMyProfile = useAppStore((s) => s.updateMyProfile);
  const sendEmailVerification = useAppStore((s) => s.sendEmailVerification);
  const verifyEmailCode = useAppStore((s) => s.verifyEmailCode);
  const changeAccountPassword = useAppStore((s) => s.changeAccountPassword);
  const switchSandboxUser = useAppStore((s) => s.switchSandboxUser);
  const logout = useAppStore((s) => s.logout);
  const settingsInitialTab = useUIStore((s) => s.settingsInitialTab);

  const theme = useUIStore((s) => s.theme);
  const accentColor = useUIStore((s) => s.accentColor);
  const density = useUIStore((s) => s.density);
  const soundEffectsEnabled = useUIStore((s) => s.soundEffectsEnabled);
  const wallpaper = useUIStore((s) => s.wallpaper);
  const customWallpaperUrl = useUIStore((s) => s.customWallpaperUrl);
  const bubbleStyle = useUIStore((s) => s.bubbleStyle);
  const fontFamily = useUIStore((s) => s.fontFamily);
  const fontSize = useUIStore((s) => s.fontSize);
  const cornerRadius = useUIStore((s) => s.cornerRadius);
  const uiScale = useUIStore((s) => s.uiScale);
  const reducedMotion = useUIStore((s) => s.reducedMotion);

  const setTheme = useUIStore((s) => s.setTheme);
  const setAccentColor = useUIStore((s) => s.setAccentColor);
  const setDensity = useUIStore((s) => s.setDensity);
  const setSoundEffectsEnabled = useUIStore((s) => s.setSoundEffectsEnabled);
  const setWallpaper = useUIStore((s) => s.setWallpaper);
  const setBubbleStyle = useUIStore((s) => s.setBubbleStyle);
  const setFontFamily = useUIStore((s) => s.setFontFamily);
  const setFontSize = useUIStore((s) => s.setFontSize);
  const setCornerRadius = useUIStore((s) => s.setCornerRadius);
  const setUiScale = useUIStore((s) => s.setUiScale);
  const setReducedMotion = useUIStore((s) => s.setReducedMotion);
  const resetAppearance = useUIStore((s) => s.resetAppearance);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const noiseGateEnabled = useVoiceStore((s) => s.noiseGateEnabled);
  const noiseGateThreshold = useVoiceStore((s) => s.noiseGateThreshold);
  const setNoiseGate = useVoiceStore((s) => s.setNoiseGate);
  const pttEnabled = useVoiceStore((s) => s.pttEnabled);
  const pttKey = useVoiceStore((s) => s.pttKey);
  const setPttConfig = useVoiceStore((s) => s.setPttConfig);
  const turnConfig = useVoiceStore((s) => s.turnConfig);
  const setTurnConfig = useVoiceStore((s) => s.setTurnConfig);
  const audioSettings = useVoiceStore((s) => s.audioSettings);
  const updateAudioSettings = useVoiceStore((s) => s.updateAudioSettings);
  const applyAudioProfile = useVoiceStore((s) => s.applyAudioProfile);
  const micTestActive = useVoiceStore((s) => s.micTestActive);
  const micTestLevel = useVoiceStore((s) => s.micTestLevel);
  const availableInputs = useVoiceStore((s) => s.availableInputs);
  const availableOutputs = useVoiceStore((s) => s.availableOutputs);

  const me = currentUserId ? users[currentUserId] : undefined;

  const [tab, setTab] = useState<'appearance' | 'profile' | 'security' | 'voice' | 'sandbox'>(
    settingsInitialTab || 'appearance'
  );
  const [displayName, setDisplayName] = useState(me?.displayName || '');
  const [bio, setBio] = useState(me?.bio || '');
  const [customStatus, setCustomStatus] = useState(me?.customStatus || '');
  const [avatarUrl, setAvatarUrl] = useState(me?.avatarUrl || '🦊');
  const [avatarAnimated, setAvatarAnimated] = useState(Boolean(me?.avatarAnimated));
  const [bannerStyle, setBannerStyle] = useState(me?.bannerStyle || BANNER_PRESETS[0]);
  const [bannerAnimated, setBannerAnimated] = useState(Boolean(me?.bannerAnimated));
  const [capturingPtt, setCapturingPtt] = useState(false);

  // Account & Security state
  const [emailDraft, setEmailDraft] = useState(me?.email || '');
  const [sandboxVerifyCode, setSandboxVerifyCode] = useState<string | null>(null);
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  const [turnDraft, setTurnDraft] = useState(turnConfig);

  useEffect(() => {
    setTab(settingsInitialTab || 'appearance');
  }, [settingsInitialTab]);

  useEffect(() => {
    if (!me) return;
    setDisplayName(me.displayName);
    setBio(me.bio || '');
    setCustomStatus(me.customStatus || '');
    setAvatarUrl(me.avatarUrl || '🦊');
    setAvatarAnimated(Boolean(me.avatarAnimated));
    setBannerStyle(me.bannerStyle || BANNER_PRESETS[0]);
    setBannerAnimated(Boolean(me.bannerAnimated));
    setEmailDraft(me.email || '');
  }, [currentUserId, me?.id]);

  useEffect(() => {
    if (tab === 'voice') {
      webrtcManager.refreshDevices();
    } else if (micTestActive) {
      webrtcManager.stopMicTest();
    }
  }, [tab, micTestActive]);

  useEffect(() => {
    return () => {
      webrtcManager.stopMicTest();
    };
  }, []);

  if (!me) return null;

  const handleAvatarUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleWallpaperUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setWallpaper('custom', reader.result);
        showToast('Custom chat wallpaper applied!', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateMyProfile({
      displayName: displayName.trim() || me.displayName,
      bio,
      customStatus,
      avatarUrl,
      avatarAnimated,
      bannerStyle,
      bannerAnimated,
    });
    showToast('Profile saved!', 'success');
  };

  const previewWallpaperClass =
    wallpaper === 'aurora'
      ? 'urchat-wallpaper-aurora'
      : wallpaper === 'dots'
      ? 'urchat-wallpaper-dots'
      : wallpaper === 'waves'
      ? 'urchat-wallpaper-waves'
      : wallpaper === 'mesh'
      ? 'urchat-wallpaper-mesh'
      : '';

  const previewOutBubble =
    bubbleStyle === 'soft'
      ? 'rounded-[12px] bg-hearth-accent text-white'
      : bubbleStyle === 'glass'
      ? 'rounded-[18px] apple-glass border border-hearth-accent/60 text-hearth-text'
      : 'rounded-[20px] rounded-br-[6px] bg-hearth-accent text-white';

  const previewInBubble =
    bubbleStyle === 'soft'
      ? 'rounded-[12px] bg-hearth-elevated border border-hearth-border text-hearth-text'
      : bubbleStyle === 'glass'
      ? 'rounded-[18px] apple-glass border border-hearth-border text-hearth-text'
      : 'rounded-[20px] rounded-bl-[6px] bg-hearth-elevated border border-hearth-border text-hearth-text';

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92dvh] sm:max-h-[88vh] apple-modal flex flex-col overflow-hidden animate-fade-in"
      >
        <div className="px-6 py-4 border-b border-hearth-border flex items-center justify-between shrink-0">
          <div className="font-semibold text-[15px] tracking-[-0.015em] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-hearth-accent" />
            UrChat Studio &amp; Settings
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close Settings"
            className="p-1.5 rounded-full text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
          {/* Nav */}
          <div className="sm:w-48 border-b sm:border-b-0 sm:border-r border-hearth-border p-2.5 flex sm:flex-col gap-1 shrink-0 overflow-x-auto">
            {[
              { id: 'appearance', label: 'Studio & Themes', icon: Palette },
              { id: 'profile', label: 'Profile & Banner', icon: User },
              { id: 'security', label: 'Account & Security', icon: ShieldCheck },
              { id: 'voice', label: 'Voice & Audio', icon: Mic },
              ...(mode === 'local'
                ? [{ id: 'sandbox', label: 'Switch Account', icon: Users }]
                : []),
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap apple-press ${
                    tab === item.id
                      ? 'bg-hearth-active text-hearth-text font-semibold'
                      : 'text-hearth-muted hover:bg-hearth-hover hover:text-hearth-text'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
            <div className="sm:mt-auto sm:pt-3 sm:border-t sm:border-hearth-border">
              <button
                type="button"
                onClick={async () => {
                  closeModal();
                  await logout();
                  showToast('Signed out of UrChat.', 'info');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:bg-red-500/15 whitespace-nowrap apple-press"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                Log Out
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5">
            {tab === 'appearance' && (
              <div className="space-y-6">
                {/* Live Mini Chat Preview */}
                <div
                  className={`rounded-2xl border border-hearth-border bg-hearth-stage p-4 space-y-2.5 relative overflow-hidden ${previewWallpaperClass}`}
                  style={
                    wallpaper === 'custom' && customWallpaperUrl
                      ? {
                          backgroundImage: `url(${customWallpaperUrl})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }
                      : undefined
                  }
                >
                  {wallpaper === 'custom' && customWallpaperUrl && (
                    <div className="absolute inset-0 bg-hearth-stage/55 backdrop-blur-[2px]" />
                  )}
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full apple-glass border border-hearth-border text-hearth-muted">
                      Live Studio Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        resetAppearance();
                        showToast('Reset appearance to defaults.', 'info');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-hearth-muted hover:text-hearth-text px-2 py-0.5 rounded-full apple-glass border border-hearth-border apple-press"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>
                  <div className="relative z-10 space-y-2">
                    <div className="flex justify-start">
                      <div className={`px-3.5 py-2 max-w-[78%] urchat-msg-text shadow-sm ${previewInBubble}`}>
                        Love the new look! Everything feels super clean.
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <div className={`px-3.5 py-2 max-w-[78%] urchat-msg-text shadow-sm ${previewOutBubble}`}>
                        <div>Custom themes, wallpapers &amp; fonts — all free forever.</div>
                        <div className="flex items-center justify-end gap-1 mt-0.5 text-[10px] opacity-75">
                          <span>18:15</span>
                          <CheckCheck className="w-3 h-3" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 8 Themes */}
                <div className="space-y-2.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                    Color Themes (8 Presets)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`p-2.5 rounded-2xl border text-left space-y-2 apple-press ${
                          theme === t.id
                            ? 'border-hearth-accent bg-hearth-accentSoft ring-1 ring-hearth-accent/30'
                            : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                        }`}
                      >
                        <div className="flex items-center -space-x-1.5">
                          <span
                            className="w-5 h-5 rounded-full border border-white/25"
                            style={{ backgroundColor: t.swatch[0] }}
                          />
                          <span
                            className="w-5 h-5 rounded-full border border-white/25"
                            style={{ backgroundColor: t.swatch[1] }}
                          />
                        </div>
                        <div>
                          <div className="text-xs font-semibold truncate">{t.name}</div>
                          <div className="text-[10px] text-hearth-muted truncate">{t.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Accent Color */}
                <div className="space-y-2.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                    Accent Color
                  </h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    {ACCENTS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Select accent color ${hex}`}
                        onClick={() => setAccentColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`w-7 h-7 rounded-full border-2 apple-press ${
                          accentColor.toLowerCase() === hex.toLowerCase()
                            ? 'border-white scale-110 shadow-md'
                            : 'border-transparent opacity-85 hover:opacity-100'
                        }`}
                      />
                    ))}
                    <label className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-hearth-input border border-hearth-border text-xs cursor-pointer hover:border-hearth-accent">
                      <span className="text-hearth-muted">Custom</span>
                      <input
                        type="color"
                        aria-label="Pick custom accent color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                {/* Chat Wallpaper */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                      Chat Wallpaper
                    </h3>
                    <label className="inline-flex items-center gap-1 text-xs font-medium text-hearth-accent cursor-pointer hover:underline">
                      <ImageIcon className="w-3.5 h-3.5" />
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && handleWallpaperUpload(e.target.files[0])}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {WALLPAPERS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWallpaper(w.id)}
                        className={`py-2 px-2 rounded-xl border text-xs font-medium apple-press ${
                          wallpaper === w.id
                            ? 'border-hearth-accent bg-hearth-accentSoft text-hearth-text font-semibold'
                            : 'border-hearth-border bg-hearth-input text-hearth-muted hover:text-hearth-text'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chat Bubble Style */}
                <div className="space-y-2.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                    Chat Bubble Style
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {BUBBLE_STYLES.map((bs) => (
                      <button
                        key={bs.id}
                        type="button"
                        onClick={() => setBubbleStyle(bs.id)}
                        className={`p-3 rounded-2xl border text-left apple-press ${
                          bubbleStyle === bs.id
                            ? 'border-hearth-accent bg-hearth-accentSoft'
                            : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                        }`}
                      >
                        <div className="text-xs font-semibold">{bs.label}</div>
                        <div className="text-[10px] text-hearth-muted mt-0.5">{bs.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Typography & Interface Controls */}
                <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted block">
                        Font Style
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {FONTS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFontFamily(f.id)}
                            className={`py-1.5 rounded-xl border text-xs apple-press ${
                              fontFamily === f.id
                                ? 'border-hearth-accent bg-hearth-accentSoft font-semibold'
                                : 'border-hearth-border bg-hearth-elevated text-hearth-muted'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted block">
                        Text Size
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {FONT_SIZES.map((fs) => (
                          <button
                            key={fs.id}
                            type="button"
                            onClick={() => setFontSize(fs.id)}
                            className={`py-1.5 rounded-xl border text-xs apple-press ${
                              fontSize === fs.id
                                ? 'border-hearth-accent bg-hearth-accentSoft font-semibold'
                                : 'border-hearth-border bg-hearth-elevated text-hearth-muted'
                            }`}
                          >
                            {fs.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-hearth-border">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted block">
                        Message Density
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['cozy', 'compact'] as DensityId[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDensity(d)}
                            className={`py-1.5 rounded-xl border text-xs capitalize apple-press ${
                              density === d
                                ? 'border-hearth-accent bg-hearth-accentSoft font-semibold'
                                : 'border-hearth-border bg-hearth-elevated text-hearth-muted'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted block">
                        Corner Roundness
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {CORNER_RADII.map((cr) => (
                          <button
                            key={cr.id}
                            type="button"
                            onClick={() => setCornerRadius(cr.id)}
                            className={`py-1.5 rounded-xl border text-xs apple-press ${
                              cornerRadius === cr.id
                                ? 'border-hearth-accent bg-hearth-accentSoft font-semibold'
                                : 'border-hearth-border bg-hearth-elevated text-hearth-muted'
                            }`}
                          >
                            {cr.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-hearth-border">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted block">
                      Interface Size (Responsive Scale)
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {UI_SCALES.map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setUiScale(sc.id)}
                          className={`py-1.5 rounded-xl border text-xs apple-press ${
                            uiScale === sc.id
                              ? 'border-hearth-accent bg-hearth-accentSoft font-semibold'
                              : 'border-hearth-border bg-hearth-elevated text-hearth-muted'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-hearth-border">
                    <div className="flex items-center justify-between text-xs">
                      <span>Audio FX Playback</span>
                      <AppleSwitch
                        checked={soundEffectsEnabled}
                        onChange={setSoundEffectsEnabled}
                        ariaLabel="Toggle Audio FX playback"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span>Reduce Motion</span>
                      <AppleSwitch
                        checked={reducedMotion}
                        onChange={setReducedMotion}
                        ariaLabel="Toggle Reduce Motion"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'profile' && (
              <form onSubmit={saveProfile} className="space-y-4">
                <div className="rounded-2xl overflow-hidden border border-hearth-border bg-hearth-sidebar">
                  <div
                    className={`h-24 ${bannerAnimated ? 'hearth-animated-banner' : ''}`}
                    style={{ background: bannerStyle }}
                  />
                  <div className="px-4 pb-4 -mt-8 flex items-end justify-between">
                    <Avatar
                      user={{ ...me, displayName, avatarUrl, avatarAnimated }}
                      size="xl"
                      showStatus
                    />
                    <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">
                      Animated Profile Free
                    </span>
                  </div>
                  <div className="px-4 pb-4 space-y-1">
                    <div className="font-bold">{displayName || me.displayName}</div>
                    <div className="text-xs text-hearth-muted">
                      @{me.username} {me.email ? `• ${me.email}` : ''}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-hearth-input border border-hearth-border text-hearth-accent font-semibold">
                        Friend Code: {me.friendCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(me.friendCode).catch(() => {});
                          showToast(`Copied ${me.friendCode}`, 'success');
                        }}
                        className="text-[11px] text-hearth-muted hover:text-hearth-text underline"
                      >
                        Copy
                      </button>
                    </div>
                    {bio && <p className="text-xs text-hearth-muted mt-1.5">{bio}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-hearth-muted">Display Name</label>
                    <input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-hearth-muted">Mood / Tagline</label>
                    <input
                      value={customStatus}
                      onChange={(e) => setCustomStatus(e.target.value)}
                      placeholder="What are you up to?"
                      className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-hearth-muted">Bio</label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-hearth-muted">
                        Avatar (Emoji / URL / GIF)
                      </label>
                      <label className="text-[11px] text-hearth-accent cursor-pointer hover:underline">
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => e.target.files?.[0] && handleAvatarUpload(e.target.files[0])}
                        />
                      </label>
                    </div>
                    <input
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm"
                    />
                  </div>

                  <div className="space-y-2 pt-5">
                    <div className="flex items-center justify-between text-xs">
                      <span>Animated Avatar Glow</span>
                      <AppleSwitch
                        checked={avatarAnimated}
                        onChange={setAvatarAnimated}
                        ariaLabel="Toggle animated avatar glow"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span>Animated Banner Flow</span>
                      <AppleSwitch
                        checked={bannerAnimated}
                        onChange={setBannerAnimated}
                        ariaLabel="Toggle animated banner flow"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-hearth-muted">Profile Banner</label>
                  <div className="grid grid-cols-4 gap-2">
                    {BANNER_PRESETS.map((b, idx) => (
                      <button
                        key={b}
                        type="button"
                        aria-label={`Select profile banner ${idx + 1}`}
                        onClick={() => setBannerStyle(b)}
                        style={{ background: b }}
                        className={`h-8 rounded-xl border-2 apple-press ${
                          bannerStyle === b ? 'border-white' : 'border-transparent'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold apple-press shadow-glow"
                >
                  Save Profile
                </button>
              </form>
            )}

            {tab === 'security' && (() => {
              const newStrength = evaluatePasswordStrength(newPw);
              return (
                <div className="space-y-5">
                  {/* Email Verification Card */}
                  <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-3.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-hearth-accent" />
                        <span className="text-xs font-semibold">Email &amp; Verification</span>
                      </div>
                      {me.emailVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-[#30d158]/15 text-[#30d158] font-semibold">
                          <BadgeCheck className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#ff9f0a]/15 text-[#ff9f0a] font-semibold">
                          Unverified
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="email"
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                        placeholder="you@example.com"
                        className="flex-1 px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          setVerifyError(null);
                          const res = await sendEmailVerification(emailDraft.trim());
                          if (!res.ok) {
                            setVerifyError(res.error || 'Could not send verification code.');
                            return;
                          }
                          if (res.sandboxCode) {
                            setSandboxVerifyCode(res.sandboxCode);
                            showToast(`Verification code sent to ${res.email}!`, 'success');
                          } else {
                            showToast('Verification email sent! Check your inbox.', 'success');
                          }
                        }}
                        className="px-4 py-2 rounded-full bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold shrink-0 apple-press"
                      >
                        {me.emailVerified && emailDraft.trim().toLowerCase() === me.email?.toLowerCase()
                          ? 'Re-verify Email'
                          : 'Send Verification Code'}
                      </button>
                    </div>

                    {sandboxVerifyCode && (
                      <div className="p-3 rounded-xl bg-hearth-accentSoft/60 border border-hearth-accent/35 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-hearth-accent">
                            UrChat Sandbox Inbox Code:
                          </span>
                          <span
                            data-testid="settings-sandbox-code"
                            className="font-mono text-sm font-bold tracking-[0.2em] text-hearth-text"
                          >
                            {sandboxVerifyCode}
                          </span>
                        </div>
                      </div>
                    )}

                    {(!me.emailVerified || sandboxVerifyCode) && (
                      <div className="flex gap-2">
                        <input
                          value={verifyCodeInput}
                          onChange={(e) => setVerifyCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="Enter 6-digit code"
                          inputMode="numeric"
                          maxLength={6}
                          className="flex-1 px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs font-mono tracking-widest"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            setVerifyError(null);
                            const res = await verifyEmailCode(verifyCodeInput);
                            if (!res.ok) {
                              setVerifyError(res.error || 'Verification failed.');
                              return;
                            }
                            setVerifyCodeInput('');
                            setSandboxVerifyCode(null);
                            showToast('Email verified successfully!', 'success');
                          }}
                          className="px-4 py-2 rounded-full bg-[#30d158] hover:opacity-90 text-white text-xs font-semibold shrink-0 apple-press"
                        >
                          Verify Code
                        </button>
                      </div>
                    )}

                    {verifyError && <p className="text-xs text-red-400">{verifyError}</p>}
                  </div>

                  {/* Change / Set Password Card */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setPwError(null);
                      if (newPw.length < 8) {
                        setPwError('New password must be at least 8 characters.');
                        return;
                      }
                      if (newPw !== confirmPw) {
                        setPwError('New passwords do not match.');
                        return;
                      }
                      setPwBusy(true);
                      try {
                        const res = await changeAccountPassword(currentPw, newPw);
                        if (!res.ok) {
                          setPwError(res.error || 'Could not update password.');
                          return;
                        }
                        setCurrentPw('');
                        setNewPw('');
                        setConfirmPw('');
                        showToast('Account password updated (PBKDF2-SHA256)!', 'success');
                      } finally {
                        setPwBusy(false);
                      }
                    }}
                    className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-hearth-accent" />
                        <span className="text-xs font-semibold">
                          {me.hasPassword ? 'Change Account Password' : 'Set Account Password'}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-hearth-muted">PBKDF2-SHA256</span>
                    </div>

                    {me.hasPassword && mode === 'local' && (
                      <div className="space-y-1">
                        <label className="text-[11px] text-hearth-muted">Current Password</label>
                        <input
                          type="password"
                          value={currentPw}
                          onChange={(e) => setCurrentPw(e.target.value)}
                          placeholder="Enter current password"
                          required
                          className="w-full px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-[11px] text-hearth-muted">New Password</label>
                      <input
                        type="password"
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        placeholder="At least 8 characters"
                        required
                        minLength={8}
                        className="w-full px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
                      />
                      {newPw.length > 0 && (
                        <div className="flex items-center gap-2 pt-1">
                          <div className="flex-1 grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((seg) => (
                              <div
                                key={seg}
                                className="h-1 rounded-full"
                                style={{
                                  backgroundColor:
                                    seg <= newStrength.score ? newStrength.color : 'rgba(142,142,147,0.2)',
                                }}
                              />
                            ))}
                          </div>
                          <span className="text-[10px] font-semibold" style={{ color: newStrength.color }}>
                            {newStrength.label}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] text-hearth-muted">Confirm New Password</label>
                      <input
                        type="password"
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                        placeholder="Re-enter new password"
                        required
                        className="w-full px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
                      />
                    </div>

                    {pwError && <p className="text-xs text-red-400">{pwError}</p>}

                    <button
                      type="submit"
                      disabled={pwBusy}
                      className="px-5 py-2 rounded-full bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-50 text-white text-xs font-semibold apple-press shadow-glow"
                    >
                      {pwBusy ? 'Updating...' : me.hasPassword ? 'Update Password' : 'Save Password'}
                    </button>
                  </form>
                </div>
              );
            })()}

            {tab === 'voice' && (
              <div className="space-y-4">
                {/* Audio Quality Profile */}
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                    Call Audio Quality Profile (Opus 48 kHz)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {AUDIO_PROFILES.map((prof) => {
                      const active = audioSettings.profile === prof.id;
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={async () => {
                            applyAudioProfile(prof.id);
                            await webrtcManager.applyAudioSettingsLive();
                            showToast(`Audio profile set to ${prof.label} (${prof.spec})`, 'success');
                          }}
                          className={`p-3 rounded-2xl border text-left space-y-1 apple-press ${
                            active
                              ? 'border-hearth-accent bg-hearth-accentSoft ring-1 ring-hearth-accent/30'
                              : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                          }`}
                        >
                          <div className="text-xs font-semibold">{prof.label}</div>
                          <div className="text-[10px] font-mono text-hearth-accent font-semibold">
                            {prof.spec}
                          </div>
                          <div className="text-[10px] text-hearth-muted leading-snug">{prof.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Microphone & Speaker + Live Mic Test */}
                <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-hearth-muted">Microphone Input</label>
                      <select
                        value={audioSettings.inputDeviceId}
                        onChange={async (e) => {
                          updateAudioSettings({ inputDeviceId: e.target.value });
                          await webrtcManager.applyAudioSettingsLive();
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
                      >
                        <option value="default">System Default Microphone</option>
                        {availableInputs.map((d) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-hearth-muted">Speaker / Headphones</label>
                      <select
                        value={audioSettings.outputDeviceId}
                        onChange={async (e) => {
                          updateAudioSettings({ outputDeviceId: e.target.value });
                          await webrtcManager.applyAudioSettingsLive();
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
                      >
                        <option value="default">System Default Output</option>
                        {availableOutputs.map((d) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Input Gain */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-hearth-muted">
                      <span>Microphone Input Gain</span>
                      <span className="font-mono font-semibold text-hearth-text">
                        {audioSettings.inputGain}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={200}
                      step={5}
                      value={audioSettings.inputGain}
                      onChange={(e) => {
                        updateAudioSettings({ inputGain: Number(e.target.value) });
                        webrtcManager.broadcastMyState();
                      }}
                      className="w-full accent-[#0a84ff]"
                    />
                  </div>

                  {/* Live Mic Test Loopback + Level Meter */}
                  <div className="pt-2 border-t border-hearth-border space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold">Live Studio Mic Check</div>
                        <div className="text-[11px] text-hearth-muted">
                          Hear your processed voice &amp; tune the noise gate line below.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const started = await webrtcManager.toggleMicTest();
                          if (!started && !micTestActive) {
                            showToast('Could not access microphone for test.', 'danger');
                          }
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 apple-press ${
                          micTestActive
                            ? 'bg-[#ff453a] text-white'
                            : 'bg-hearth-accent hover:bg-hearth-accentHover text-white'
                        }`}
                      >
                        {micTestActive ? 'Stop Test' : 'Test Mic'}
                      </button>
                    </div>
                    <div className="h-3 rounded-full bg-hearth-elevated border border-hearth-border overflow-hidden relative">
                      <div
                        className="h-full bg-gradient-to-r from-[#30d158] via-[#ffd60a] to-[#ff453a] transition-all duration-75"
                        style={{ width: `${Math.min(100, Math.round(micTestLevel * 100))}%` }}
                      />
                      {noiseGateEnabled && (
                        <div
                          title="Noise Gate Threshold"
                          className="absolute inset-y-0 w-0.5 bg-white shadow"
                          style={{ left: `${Math.min(98, Math.round(noiseGateThreshold * 100))}%` }}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Studio DSP Switches */}
                <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
                    Studio Vocal Processing
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <div className="font-medium">Vocal Clarity EQ &amp; Rumble Filter</div>
                      <div className="text-[11px] text-hearth-muted">
                        Cuts 85 Hz desk/fan rumble + boosts vocal presence &amp; leveling.
                      </div>
                    </div>
                    <AppleSwitch
                      checked={audioSettings.voiceClarityEq}
                      onChange={async (v) => {
                        updateAudioSettings({ voiceClarityEq: v });
                        await webrtcManager.applyAudioSettingsLive();
                      }}
                      ariaLabel="Toggle Vocal Clarity EQ"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span>Hardware Echo Cancellation</span>
                    <AppleSwitch
                      checked={audioSettings.echoCancellation}
                      onChange={async (v) => {
                        updateAudioSettings({ echoCancellation: v });
                        await webrtcManager.applyAudioSettingsLive();
                      }}
                      ariaLabel="Toggle Echo Cancellation"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span>Background Noise Suppression</span>
                    <AppleSwitch
                      checked={audioSettings.noiseSuppression}
                      onChange={async (v) => {
                        updateAudioSettings({ noiseSuppression: v });
                        await webrtcManager.applyAudioSettingsLive();
                      }}
                      ariaLabel="Toggle Noise Suppression"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span>Auto Gain Leveling</span>
                    <AppleSwitch
                      checked={audioSettings.autoGainControl}
                      onChange={async (v) => {
                        updateAudioSettings({ autoGainControl: v });
                        await webrtcManager.applyAudioSettingsLive();
                      }}
                      ariaLabel="Toggle Auto Gain Control"
                    />
                  </div>
                </div>

                {/* Smooth Hysteresis Noise Gate */}
                <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">Smooth Noise Gate (Zero-Click)</div>
                      <div className="text-[11px] text-hearth-muted">
                        280ms hold &amp; soft fade prevents choppy word endings while blocking fan noise.
                      </div>
                    </div>
                    <AppleSwitch
                      checked={noiseGateEnabled}
                      onChange={(v) => {
                        setNoiseGate(v);
                        webrtcManager.broadcastMyState();
                      }}
                      ariaLabel="Toggle Noise Gate"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-hearth-muted">
                      <span>Gate Sensitivity Threshold</span>
                      <span className="font-mono">{Math.round(noiseGateThreshold * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.01}
                      max={0.25}
                      step={0.01}
                      value={noiseGateThreshold}
                      onChange={(e) => {
                        setNoiseGate(noiseGateEnabled, Number(e.target.value));
                        webrtcManager.broadcastMyState();
                      }}
                      className="w-full accent-[#0a84ff]"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">Hold-to-Talk</div>
                      <div className="text-[11px] text-hearth-muted">
                        Hold your chosen key to transmit audio while in a Live Room.
                      </div>
                    </div>
                    <AppleSwitch
                      checked={pttEnabled}
                      onChange={(v) => setPttConfig(v)}
                      ariaLabel="Toggle Hold to Talk"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-hearth-muted">Keybind</span>
                    <button
                      type="button"
                      onKeyDown={(e) => {
                        if (!capturingPtt) return;
                        e.preventDefault();
                        setPttConfig(pttEnabled, e.code);
                        setCapturingPtt(false);
                        showToast(`Hold-to-Talk key set to ${e.code}`, 'success');
                      }}
                      onClick={() => setCapturingPtt(true)}
                      className="px-3 py-1.5 rounded-xl bg-hearth-elevated border border-hearth-border text-xs font-mono hover:border-hearth-accent"
                    >
                      {capturingPtt ? 'Press any key...' : pttKey}
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-hearth-input border border-hearth-border space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">Custom TURN Relay (Optional)</div>
                      <div className="text-[11px] text-hearth-muted">
                        Public STUN servers are enabled by default. Add TURN for strict networks.
                      </div>
                    </div>
                    <AppleSwitch
                      checked={turnDraft.enabled}
                      onChange={(v) => setTurnDraft({ ...turnDraft, enabled: v })}
                      ariaLabel="Toggle Custom TURN Relay"
                    />
                  </div>
                  {turnDraft.enabled && (
                    <div className="space-y-2">
                      <input
                        value={turnDraft.urls}
                        onChange={(e) => setTurnDraft({ ...turnDraft, urls: e.target.value })}
                        placeholder="turn:relay.example.com:3478"
                        className="w-full px-3 py-1.5 rounded-xl bg-hearth-elevated border border-hearth-border text-xs font-mono"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={turnDraft.username}
                          onChange={(e) => setTurnDraft({ ...turnDraft, username: e.target.value })}
                          placeholder="TURN username"
                          className="px-3 py-1.5 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
                        />
                        <input
                          type="password"
                          value={turnDraft.credential}
                          onChange={(e) =>
                            setTurnDraft({ ...turnDraft, credential: e.target.value })
                          }
                          placeholder="TURN credential"
                          className="px-3 py-1.5 rounded-xl bg-hearth-elevated border border-hearth-border text-xs"
                        />
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTurnConfig(turnDraft);
                      showToast('Connection relay settings saved.', 'success');
                    }}
                    className="px-4 py-1.5 rounded-full bg-hearth-accent text-white text-xs font-semibold apple-press"
                  >
                    Save Relay Config
                  </button>
                </div>
              </div>
            )}

            {tab === 'sandbox' && mode === 'local' && (
              <div className="space-y-3">
                <p className="text-xs text-hearth-muted">
                  In <strong>Local Sandbox Mode</strong>, each browser tab can act as a different
                  profile. Open UrChat in a second tab and switch profiles to test live cross-tab
                  chat, friend requests, read receipts, and E2EE.
                </p>
                <div className="space-y-2">
                  {Object.values(users)
                    .filter((u) => !u.isBot)
                    .map((u) => {
                      const active = u.id === currentUserId;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={async () => {
                            await switchSandboxUser(u.id);
                            showToast(`Switched tab to ${u.displayName}.`, 'success');
                          }}
                          className={`w-full p-3 rounded-2xl border flex items-center justify-between apple-press ${
                            active
                              ? 'border-hearth-accent bg-hearth-accentSoft'
                              : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Avatar user={u} size="sm" showStatus />
                            <div className="text-left">
                              <div className="text-xs font-semibold">{u.displayName}</div>
                              <div className="text-[11px] text-hearth-muted font-mono">
                                @{u.username} • {u.friendCode}
                              </div>
                            </div>
                          </div>
                          {active && (
                            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-hearth-accent text-white font-semibold">
                              Active
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
