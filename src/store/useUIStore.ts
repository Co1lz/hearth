import { create } from 'zustand';
import type {
  BubbleStyleId,
  CornerRadiusId,
  DensityId,
  FontFamilyId,
  FontSizeId,
  ThemeId,
  UiScaleId,
  WallpaperId,
} from '../types';
import { applyAccentCssVars } from '../utils/format';

export type ActiveModal =
  | null
  | 'create-join-server'
  | 'server-settings'
  | 'create-channel'
  | 'user-settings'
  | 'safety-center'
  | 'server-safety'
  | 'connect-live'
  | 'e2ee-verify'
  | 'quick-switcher'
  | 'create-group-dm'
  | 'starred-messages';

export interface ForwardDraft {
  content: string;
  attachments: import('../types').MessageAttachment[];
  voiceNote?: import('../types').VoiceNoteData | null;
}

export interface ReportDraft {
  serverId: string;
  targetUserId: string;
  messageId?: string;
  messageSnippet?: string;
}

interface AppearancePrefs {
  density: DensityId;
  soundEffectsEnabled: boolean;
  wallpaper: WallpaperId;
  customWallpaperUrl: string;
  bubbleStyle: BubbleStyleId;
  fontFamily: FontFamilyId;
  fontSize: FontSizeId;
  cornerRadius: CornerRadiusId;
  uiScale: UiScaleId;
  reducedMotion: boolean;
}

const DEFAULT_APPEARANCE: AppearancePrefs = {
  density: 'cozy',
  soundEffectsEnabled: true,
  wallpaper: 'aurora',
  customWallpaperUrl: '',
  bubbleStyle: 'pill',
  fontFamily: 'system',
  fontSize: 'md',
  cornerRadius: 'apple',
  uiScale: 'auto',
  reducedMotion: false,
};

interface UIState extends AppearancePrefs {
  theme: ThemeId;
  accentColor: string;

  showMemberDrawer: boolean;
  rightDrawerTab: 'members' | 'audit' | 'reports';
  showPinsDrawer: boolean;
  showSearchDrawer: boolean;
  activeThreadId: string | null;

  mobileDrawer: 'none' | 'left' | 'right';
  activeModal: ActiveModal;
  settingsInitialTab: 'appearance' | 'profile' | 'security' | 'voice' | 'sandbox';
  pendingExternalUrl: string | null;
  profilePopoverUserId: string | null;
  reportDraft: ReportDraft | null;
  forwardDraft: ForwardDraft | null;
  toastMessage: { text: string; tone: 'info' | 'success' | 'danger' } | null;

  setTheme: (theme: ThemeId) => void;
  setAccentColor: (hex: string) => void;
  setDensity: (density: DensityId) => void;
  setSoundEffectsEnabled: (enabled: boolean) => void;
  setWallpaper: (wallpaper: WallpaperId, customUrl?: string) => void;
  setBubbleStyle: (style: BubbleStyleId) => void;
  setFontFamily: (font: FontFamilyId) => void;
  setFontSize: (size: FontSizeId) => void;
  setCornerRadius: (radius: CornerRadiusId) => void;
  setUiScale: (scale: UiScaleId) => void;
  setReducedMotion: (reduced: boolean) => void;
  resetAppearance: () => void;

  toggleMemberDrawer: () => void;
  setRightDrawerTab: (tab: 'members' | 'audit' | 'reports') => void;
  setShowPinsDrawer: (show: boolean) => void;
  setShowSearchDrawer: (show: boolean) => void;
  setActiveThreadId: (threadId: string | null) => void;

  setMobileDrawer: (drawer: 'none' | 'left' | 'right') => void;
  openModal: (modal: ActiveModal) => void;
  openSettingsTab: (tab: 'appearance' | 'profile' | 'security' | 'voice' | 'sandbox') => void;
  closeModal: () => void;
  setPendingExternalUrl: (url: string | null) => void;
  setProfilePopoverUserId: (userId: string | null) => void;
  setReportDraft: (draft: ReportDraft | null) => void;
  setForwardDraft: (draft: ForwardDraft | null) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'danger') => void;
  hydrateTheme: () => void;
}

const THEME_KEY = 'urchat_theme_v2';
const ACCENT_KEY = 'urchat_accent_v2';
const PREF_KEY = 'urchat_ui_prefs_v2';

function loadPrefs(): AppearancePrefs {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) return { ...DEFAULT_APPEARANCE, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { ...DEFAULT_APPEARANCE };
}

function savePrefs(prefs: AppearancePrefs) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    // quota fallback if huge custom wallpaper
    const { customWallpaperUrl: _, ...rest } = prefs;
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ ...rest, customWallpaperUrl: '' }));
    } catch {
      // ignore
    }
  }
}

const THEME_META_COLOR: Record<ThemeId, string> = {
  slate: '#1c1c1e',
  oled: '#000000',
  indigo: '#13192e',
  light: '#f5f5f7',
  frost: '#101b27',
  forest: '#0e1914',
  rose: '#1c1118',
  paper: '#f7f4ec',
};

function syncThemeMeta(theme: ThemeId) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_META_COLOR[theme] || '#1c1c1e');
}

function applyAppearanceToDom(prefs: AppearancePrefs) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-font', prefs.fontFamily);
  root.setAttribute('data-font-size', prefs.fontSize);
  root.setAttribute('data-radius', prefs.cornerRadius);
  root.setAttribute('data-scale', prefs.uiScale || 'auto');
  root.setAttribute('data-reduced-motion', prefs.reducedMotion ? 'true' : 'false');
}

const initialTheme = (localStorage.getItem(THEME_KEY) as ThemeId) || 'slate';
const initialAccent = localStorage.getItem(ACCENT_KEY) || '#0a84ff';
const initialPrefs = loadPrefs();

let toastTimer: number | null = null;

function extractPrefs(s: UIState): AppearancePrefs {
  return {
    density: s.density,
    soundEffectsEnabled: s.soundEffectsEnabled,
    wallpaper: s.wallpaper,
    customWallpaperUrl: s.customWallpaperUrl,
    bubbleStyle: s.bubbleStyle,
    fontFamily: s.fontFamily,
    fontSize: s.fontSize,
    cornerRadius: s.cornerRadius,
    uiScale: s.uiScale,
    reducedMotion: s.reducedMotion,
  };
}

export const useUIStore = create<UIState>((set, get) => ({
  theme: initialTheme,
  accentColor: initialAccent,
  ...initialPrefs,

  showMemberDrawer: true,
  rightDrawerTab: 'members',
  showPinsDrawer: false,
  showSearchDrawer: false,
  activeThreadId: null,

  mobileDrawer: 'none',
  activeModal: null,
  settingsInitialTab: 'appearance',
  pendingExternalUrl: null,
  profilePopoverUserId: null,
  reportDraft: null,
  forwardDraft: null,
  toastMessage: null,

  setTheme: (theme) => {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.setAttribute('data-theme', theme);
    syncThemeMeta(theme);
    set({ theme });
  },

  setAccentColor: (accentColor) => {
    localStorage.setItem(ACCENT_KEY, accentColor);
    applyAccentCssVars(accentColor);
    set({ accentColor });
  },

  setDensity: (density) => {
    const next = { ...extractPrefs(get()), density };
    savePrefs(next);
    applyAppearanceToDom(next);
    set({ density });
  },

  setSoundEffectsEnabled: (soundEffectsEnabled) => {
    const next = { ...extractPrefs(get()), soundEffectsEnabled };
    savePrefs(next);
    set({ soundEffectsEnabled });
  },

  setWallpaper: (wallpaper, customUrl) => {
    const cur = extractPrefs(get());
    const next: AppearancePrefs = {
      ...cur,
      wallpaper,
      customWallpaperUrl: customUrl !== undefined ? customUrl : cur.customWallpaperUrl,
    };
    savePrefs(next);
    set({ wallpaper: next.wallpaper, customWallpaperUrl: next.customWallpaperUrl });
  },

  setBubbleStyle: (bubbleStyle) => {
    const next = { ...extractPrefs(get()), bubbleStyle };
    savePrefs(next);
    set({ bubbleStyle });
  },

  setFontFamily: (fontFamily) => {
    const next = { ...extractPrefs(get()), fontFamily };
    savePrefs(next);
    applyAppearanceToDom(next);
    set({ fontFamily });
  },

  setFontSize: (fontSize) => {
    const next = { ...extractPrefs(get()), fontSize };
    savePrefs(next);
    applyAppearanceToDom(next);
    set({ fontSize });
  },

  setCornerRadius: (cornerRadius) => {
    const next = { ...extractPrefs(get()), cornerRadius };
    savePrefs(next);
    applyAppearanceToDom(next);
    set({ cornerRadius });
  },

  setUiScale: (uiScale) => {
    const next = { ...extractPrefs(get()), uiScale };
    savePrefs(next);
    applyAppearanceToDom(next);
    set({ uiScale });
  },

  setReducedMotion: (reducedMotion) => {
    const next = { ...extractPrefs(get()), reducedMotion };
    savePrefs(next);
    applyAppearanceToDom(next);
    set({ reducedMotion });
  },

  resetAppearance: () => {
    const theme: ThemeId = 'slate';
    const accentColor = '#0a84ff';
    localStorage.setItem(THEME_KEY, theme);
    localStorage.setItem(ACCENT_KEY, accentColor);
    savePrefs(DEFAULT_APPEARANCE);
    document.documentElement.setAttribute('data-theme', theme);
    syncThemeMeta(theme);
    applyAccentCssVars(accentColor);
    applyAppearanceToDom(DEFAULT_APPEARANCE);
    set({ theme, accentColor, ...DEFAULT_APPEARANCE });
  },

  toggleMemberDrawer: () => set((s) => ({ showMemberDrawer: !s.showMemberDrawer })),
  setRightDrawerTab: (rightDrawerTab) => set({ rightDrawerTab, showMemberDrawer: true }),

  setShowPinsDrawer: (showPinsDrawer) =>
    set({
      showPinsDrawer,
      showSearchDrawer: showPinsDrawer ? false : undefined,
      activeThreadId: showPinsDrawer ? null : undefined,
    }),

  setShowSearchDrawer: (showSearchDrawer) =>
    set({
      showSearchDrawer,
      showPinsDrawer: showSearchDrawer ? false : undefined,
      activeThreadId: showSearchDrawer ? null : undefined,
    }),

  setActiveThreadId: (activeThreadId) =>
    set({
      activeThreadId,
      showPinsDrawer: activeThreadId ? false : undefined,
      showSearchDrawer: activeThreadId ? false : undefined,
    }),

  setMobileDrawer: (mobileDrawer) => set({ mobileDrawer }),
  openModal: (activeModal) => set({ activeModal }),
  openSettingsTab: (settingsInitialTab) => set({ activeModal: 'user-settings', settingsInitialTab }),
  closeModal: () => set({ activeModal: null }),
  setPendingExternalUrl: (pendingExternalUrl) => set({ pendingExternalUrl }),
  setProfilePopoverUserId: (profilePopoverUserId) => set({ profilePopoverUserId }),
  setReportDraft: (reportDraft) => set({ reportDraft }),
  setForwardDraft: (forwardDraft) => set({ forwardDraft }),

  showToast: (text, tone = 'info') => {
    if (toastTimer) window.clearTimeout(toastTimer);
    set({ toastMessage: { text, tone } });
    toastTimer = window.setTimeout(() => {
      set({ toastMessage: null });
    }, 3200);
  },

  hydrateTheme: () => {
    const savedTheme = (localStorage.getItem(THEME_KEY) as ThemeId) || 'slate';
    const savedAccent = localStorage.getItem(ACCENT_KEY) || '#0a84ff';
    const prefs = loadPrefs();
    document.documentElement.setAttribute('data-theme', savedTheme);
    syncThemeMeta(savedTheme);
    applyAccentCssVars(savedAccent);
    applyAppearanceToDom(prefs);
    set({ theme: savedTheme, accentColor: savedAccent, ...prefs });
  },
}));
