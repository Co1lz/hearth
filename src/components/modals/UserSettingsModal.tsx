import React, { useEffect, useState } from 'react';
import { LogOut, Mic, Palette, Sparkles, User, Users, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { useVoiceStore } from '../../store/useVoiceStore';
import { Avatar } from '../common/Avatar';
import { AppleSwitch } from '../common/AppleSwitch';
import type { DensityId, ThemeId } from '../../types';

const THEMES: { id: ThemeId; name: string; desc: string; swatch: string[] }[] = [
  { id: 'slate', name: 'macOS Dark', desc: 'Graphite vibrancy', swatch: ['#161619', '#1c1c1e'] },
  { id: 'light', name: 'macOS Light', desc: 'Clean daylight', swatch: ['#f5f5f7', '#ffffff'] },
  { id: 'oled', name: 'OLED Black', desc: 'True pitch black', swatch: ['#000000', '#0b0b0d'] },
  { id: 'indigo', name: 'Midnight', desc: 'Deep twilight blue', swatch: ['#0e1324', '#13192e'] },
];

const ACCENTS = ['#0a84ff', '#bf5af2', '#ff375f', '#ff9f0a', '#30d158', '#64d2ff', '#ff453a'];

const BANNER_PRESETS = [
  'linear-gradient(125deg, #f97316, #ec4899, #6366f1)',
  'linear-gradient(125deg, #0ea5e9, #10b981, #14b8a6)',
  'linear-gradient(125deg, #8b5cf6, #ec4899, #3b82f6)',
  'linear-gradient(125deg, #f59e0b, #ef4444, #9333ea)',
];

export const UserSettingsModal: React.FC = () => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const mode = useAppStore((s) => s.mode);
  const updateMyProfile = useAppStore((s) => s.updateMyProfile);
  const switchSandboxUser = useAppStore((s) => s.switchSandboxUser);
  const logout = useAppStore((s) => s.logout);

  const theme = useUIStore((s) => s.theme);
  const accentColor = useUIStore((s) => s.accentColor);
  const density = useUIStore((s) => s.density);
  const soundEffectsEnabled = useUIStore((s) => s.soundEffectsEnabled);
  const setTheme = useUIStore((s) => s.setTheme);
  const setAccentColor = useUIStore((s) => s.setAccentColor);
  const setDensity = useUIStore((s) => s.setDensity);
  const setSoundEffectsEnabled = useUIStore((s) => s.setSoundEffectsEnabled);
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

  const me = currentUserId ? users[currentUserId] : undefined;

  const [tab, setTab] = useState<'profile' | 'appearance' | 'voice' | 'sandbox'>('profile');
  const [displayName, setDisplayName] = useState(me?.displayName || '');
  const [bio, setBio] = useState(me?.bio || '');
  const [customStatus, setCustomStatus] = useState(me?.customStatus || '');
  const [avatarUrl, setAvatarUrl] = useState(me?.avatarUrl || '🦊');
  const [avatarAnimated, setAvatarAnimated] = useState(Boolean(me?.avatarAnimated));
  const [bannerStyle, setBannerStyle] = useState(me?.bannerStyle || BANNER_PRESETS[0]);
  const [bannerAnimated, setBannerAnimated] = useState(Boolean(me?.bannerAnimated));
  const [capturingPtt, setCapturingPtt] = useState(false);

  const [turnDraft, setTurnDraft] = useState(turnConfig);

  // Sync profile form fields whenever active Sandbox user changes
  useEffect(() => {
    if (!me) return;
    setDisplayName(me.displayName);
    setBio(me.bio || '');
    setCustomStatus(me.customStatus || '');
    setAvatarUrl(me.avatarUrl || '🦊');
    setAvatarAnimated(Boolean(me.avatarAnimated));
    setBannerStyle(me.bannerStyle || BANNER_PRESETS[0]);
    setBannerAnimated(Boolean(me.bannerAnimated));
  }, [currentUserId, me?.id]);

  if (!me) return null;

  const handleAvatarUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarUrl(reader.result);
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
    showToast('Profile updated (animated avatar & banner unlocked free!).', 'success');
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] apple-modal flex flex-col overflow-hidden animate-fade-in"
      >
        <div className="px-6 py-4 border-b border-hearth-border flex items-center justify-between shrink-0">
          <div className="font-semibold text-[15px] tracking-[-0.015em] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-hearth-accent" />
            Settings
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-1.5 rounded-full text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
          {/* Nav */}
          <div className="sm:w-44 border-b sm:border-b-0 sm:border-r border-hearth-border p-2.5 flex sm:flex-col gap-1 shrink-0 overflow-x-auto">
            {[
              { id: 'profile', label: 'Profile & Banner', icon: User },
              { id: 'appearance', label: 'Themes & Accent', icon: Palette },
              { id: 'voice', label: 'Voice, PTT & TURN', icon: Mic },
              ...(mode === 'local'
                ? [{ id: 'sandbox', label: 'Sandbox Switcher', icon: Users }]
                : []),
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                    tab === item.id
                      ? 'bg-hearth-active text-hearth-text'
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
            {tab === 'profile' && (
              <form onSubmit={saveProfile} className="space-y-4">
                {/* Live Profile Preview Card */}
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
                    <label className="text-xs font-medium text-hearth-muted">Custom Status</label>
                    <input
                      value={customStatus}
                      onChange={(e) => setCustomStatus(e.target.value)}
                      placeholder="What are you working on?"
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
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={avatarAnimated}
                        onChange={(e) => setAvatarAnimated(e.target.checked)}
                        className="accent-indigo-500"
                      />
                      Animated Avatar Glow Ring
                    </label>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bannerAnimated}
                        onChange={(e) => setBannerAnimated(e.target.checked)}
                        className="accent-indigo-500"
                      />
                      Animated Flowing Banner
                    </label>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-hearth-muted">Profile Banner</label>
                  <div className="grid grid-cols-4 gap-2">
                    {BANNER_PRESETS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBannerStyle(b)}
                        style={{ background: b }}
                        className={`h-8 rounded-lg border-2 ${
                          bannerStyle === b ? 'border-white' : 'border-transparent'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold transition"
                >
                  Save Profile
                </button>
              </form>
            )}

            {tab === 'appearance' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                    Instant Themes (Persisted)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`p-3 rounded-xl border text-left flex items-center gap-3 transition ${
                          theme === t.id
                            ? 'border-hearth-accent bg-hearth-accentSoft'
                            : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                        }`}
                      >
                        <div className="flex -space-x-1.5">
                          <span
                            className="w-6 h-6 rounded-full border border-white/20"
                            style={{ backgroundColor: t.swatch[0] }}
                          />
                          <span
                            className="w-6 h-6 rounded-full border border-white/20"
                            style={{ backgroundColor: t.swatch[1] }}
                          />
                        </div>
                        <div>
                          <div className="text-xs font-semibold">{t.name}</div>
                          <div className="text-[11px] text-hearth-muted">{t.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                    Custom Accent Color
                  </h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    {ACCENTS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAccentColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`w-8 h-8 rounded-full border-2 transition ${
                          accentColor.toLowerCase() === hex.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-transparent opacity-85 hover:opacity-100'
                        }`}
                      />
                    ))}
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-hearth-input border border-hearth-border text-xs cursor-pointer">
                      <span>Custom:</span>
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                    Message Layout &amp; Sound
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {(['cozy', 'compact'] as DensityId[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDensity(d)}
                        className={`py-2 rounded-xl border text-xs capitalize transition ${
                          density === d
                            ? 'border-hearth-accent bg-hearth-accentSoft font-semibold'
                            : 'border-hearth-border bg-hearth-elevated text-hearth-muted'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span>Soundboard Audio</span>
                    <AppleSwitch
                      checked={soundEffectsEnabled}
                      onChange={setSoundEffectsEnabled}
                      ariaLabel="Toggle soundboard audio"
                    />
                  </div>
                </div>
              </div>
            )}

            {tab === 'voice' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">WebAudio Noise Gate</div>
                      <div className="text-[11px] text-hearth-muted">
                        Suppresses background keyboard &amp; fan noise below threshold.
                      </div>
                    </div>
                    <AppleSwitch
                      checked={noiseGateEnabled}
                      onChange={(v) => setNoiseGate(v)}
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
                      onChange={(e) => setNoiseGate(noiseGateEnabled, Number(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">Push-to-Talk (PTT)</div>
                      <div className="text-[11px] text-hearth-muted">
                        Hold your chosen key to transmit audio while in a voice room.
                      </div>
                    </div>
                    <AppleSwitch
                      checked={pttEnabled}
                      onChange={(v) => setPttConfig(v)}
                      ariaLabel="Toggle Push to Talk"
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
                        showToast(`Push-to-Talk key set to ${e.code}`, 'success');
                      }}
                      onClick={() => setCapturingPtt(true)}
                      className="px-3 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs font-mono hover:border-hearth-accent"
                    >
                      {capturingPtt ? 'Press any key...' : pttKey}
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">Custom TURN Relay (Optional)</div>
                      <div className="text-[11px] text-hearth-muted">
                        Public Google STUN servers are enabled by default. Add TURN for strict NATs.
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
                        className="w-full px-3 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs font-mono"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={turnDraft.username}
                          onChange={(e) => setTurnDraft({ ...turnDraft, username: e.target.value })}
                          placeholder="TURN username"
                          className="px-3 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                        />
                        <input
                          type="password"
                          value={turnDraft.credential}
                          onChange={(e) =>
                            setTurnDraft({ ...turnDraft, credential: e.target.value })
                          }
                          placeholder="TURN credential"
                          className="px-3 py-1.5 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                        />
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTurnConfig(turnDraft);
                      showToast('WebRTC ICE/TURN settings saved.', 'success');
                    }}
                    className="px-4 py-1.5 rounded-lg bg-hearth-accent text-white text-xs font-semibold"
                  >
                    Save TURN Config
                  </button>
                </div>
              </div>
            )}

            {tab === 'sandbox' && mode === 'local' && (
              <div className="space-y-3">
                <p className="text-xs text-hearth-muted">
                  In <strong>Local Sandbox Mode</strong>, each browser tab can act as a different
                  user. Open UrChat in a second tab and switch users to test live real-time chat,
                  reactions, WebRTC voice/video, P2P file drop, and E2EE DMs across tabs.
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
                            showToast(`This tab is now signed in as ${u.displayName}.`, 'success');
                          }}
                          className={`w-full p-3 rounded-xl border flex items-center justify-between transition ${
                            active
                              ? 'border-hearth-accent bg-hearth-accentSoft'
                              : 'border-hearth-border bg-hearth-input hover:bg-hearth-hover'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Avatar user={u} size="sm" showStatus />
                            <div className="text-left">
                              <div className="text-xs font-semibold">{u.displayName}</div>
                              <div className="text-[11px] text-hearth-muted">@{u.username}</div>
                            </div>
                          </div>
                          {active && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-hearth-accent text-white font-semibold">
                              Active Tab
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
