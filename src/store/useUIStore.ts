import { create } from 'zustand';
import type { DensityId, ThemeId } from '../types';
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

interface UIState {
  theme: ThemeId;
  accentColor: string;
  density: DensityId;
  soundEffectsEnabled: boolean;

  showMemberDrawer: boolean;
  rightDrawerTab: 'members' | 'audit' | 'reports';
  showPinsDrawer: boolean;
  showSearchDrawer: boolean;
  activeThreadId: string | null;

  mobileDrawer: 'none' | 'left' | 'right';
  activeModal: ActiveModal;
  pendingExternalUrl: string | null;
  profilePopoverUserId: string | null;
  reportDraft: ReportDraft | null;
  forwardDraft: ForwardDraft | null;
  toastMessage: { text: string; tone: 'info' | 'success' | 'danger' } | null;

  setTheme: (theme: ThemeId) => void;
  setAccentColor: (hex: string) => void;
  setDensity: (density: DensityId) => void;
  setSoundEffectsEnabled: (enabled: boolean) => void;

  toggleMemberDrawer: () => void;
  setRightDrawerTab: (tab: 'members' | 'audit' | 'reports') => void;
  setShowPinsDrawer: (show: boolean) => void;
  setShowSearchDrawer: (show: boolean) => void;
  setActiveThreadId: (threadId: string | null) => void;

  setMobileDrawer: (drawer: 'none' | 'left' | 'right') => void;
  openModal: (modal: ActiveModal) => void;
  closeModal: () => void;
  setPendingExternalUrl: (url: string | null) => void;
  setProfilePopoverUserId: (userId: string | null) => void;
  setReportDraft: (draft: ReportDraft | null) => void;
  setForwardDraft: (draft: ForwardDraft | null) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'danger') => void;
  hydrateTheme: () => void;
}

const THEME_KEY = 'hearth_theme_v1';
const ACCENT_KEY = 'hearth_accent_v1';
const PREF_KEY = 'hearth_ui_prefs_v1';

function loadPrefs(): { density: DensityId; soundEffectsEnabled: boolean } {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { density: 'cozy', soundEffectsEnabled: true };
}

const THEME_META_COLOR: Record<ThemeId, string> = {
  slate: '#1c1c1e',
  oled: '#000000',
  indigo: '#13192e',
  light: '#f5f5f7',
};

function syncThemeMeta(theme: ThemeId) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_META_COLOR[theme]);
}

const initialTheme = (localStorage.getItem(THEME_KEY) as ThemeId) || 'slate';
const initialAccent = localStorage.getItem(ACCENT_KEY) || '#0a84ff';
const initialPrefs = loadPrefs();

let toastTimer: number | null = null;

export const useUIStore = create<UIState>((set, get) => ({
  theme: initialTheme,
  accentColor: initialAccent,
  density: initialPrefs.density,
  soundEffectsEnabled: initialPrefs.soundEffectsEnabled,

  showMemberDrawer: true,
  rightDrawerTab: 'members',
  showPinsDrawer: false,
  showSearchDrawer: false,
  activeThreadId: null,

  mobileDrawer: 'none',
  activeModal: null,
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
    localStorage.setItem(PREF_KEY, JSON.stringify({ density, soundEffectsEnabled: get().soundEffectsEnabled }));
    set({ density });
  },

  setSoundEffectsEnabled: (soundEffectsEnabled) => {
    localStorage.setItem(PREF_KEY, JSON.stringify({ density: get().density, soundEffectsEnabled }));
    set({ soundEffectsEnabled });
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
    set({ theme: savedTheme, accentColor: savedAccent, ...prefs });
  },
}));
