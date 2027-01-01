import React, { useState } from 'react';
import { Cloud, Database, LogIn, LogOut, RotateCcw, ShieldCheck, UserPlus, X } from 'lucide-react';
import {
  clearRuntimeSupabaseConfig,
  getSupabaseCredentials,
  saveRuntimeSupabaseConfig,
} from '../../services/supabaseClient';
import { SupabaseAdapter } from '../../services/supabaseAdapter';
import { LocalDemoAdapter } from '../../services/localDemoAdapter';
import { getActiveAdapter, useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';

export const ConnectLiveModal: React.FC = () => {
  const mode = useAppStore((s) => s.mode);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const users = useAppStore((s) => s.users);
  const bootWithAdapter = useAppStore((s) => s.bootWithAdapter);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const creds = getSupabaseCredentials();
  const [url, setUrl] = useState(creds.url);
  const [anonKey, setAnonKey] = useState(creds.anonKey);
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingCloudEmail, setPendingCloudEmail] = useState<string | null>(null);

  const me = currentUserId ? users[currentUserId] : undefined;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!url.trim().startsWith('https://') || !anonKey.trim()) {
      setError('Enter a valid Supabase Project URL (https://...) and Anon Public Key.');
      return;
    }
    setBusy(true);
    try {
      saveRuntimeSupabaseConfig(url, anonKey);
      const adapter = new SupabaseAdapter();
      await bootWithAdapter(adapter);
      showToast('Connected to Supabase Cloud Mode! Sign in or create an account.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to Supabase.');
    } finally {
      setBusy(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const adapter = getActiveAdapter();
    if (!adapter || adapter.mode !== 'supabase') return;
    setBusy(true);
    try {
      if (authTab === 'signin' && adapter.signIn) {
        await adapter.signIn(email, password);
        await bootWithAdapter(new SupabaseAdapter());
        showToast('Signed in to Live Cloud!', 'success');
        closeModal();
      } else if (authTab === 'signup' && adapter.signUp) {
        const res = await adapter.signUp(
          email,
          password,
          username.trim() || email.split('@')[0],
          displayName.trim() || username.trim() || email.split('@')[0]
        );
        if (res.needsEmailVerification) {
          setPendingCloudEmail(email.trim());
          showToast('Verification email sent! Check your inbox to confirm your account.', 'success');
          return;
        }
        await bootWithAdapter(new SupabaseAdapter());
        showToast('Account created & signed in!', 'success');
        closeModal();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchToSandbox = async () => {
    clearRuntimeSupabaseConfig();
    await bootWithAdapter(new LocalDemoAdapter());
    showToast('Switched back to instant Local Sandbox Mode.', 'info');
    closeModal();
  };

  const handleSignOut = async () => {
    const adapter = getActiveAdapter();
    if (adapter?.signOut) {
      await adapter.signOut();
      await bootWithAdapter(new SupabaseAdapter());
      showToast('Signed out of Supabase Cloud.', 'info');
    }
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto apple-modal animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-hearth-border flex items-center justify-between">
          <div className="font-bold text-sm flex items-center gap-2">
            <Cloud className="w-4 h-4 text-hearth-accent" />
            Connect Live Server (Supabase Free Tier)
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-1 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Status Banner */}
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              mode === 'supabase'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            <div className="space-y-0.5">
              <div className="font-semibold flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                {mode === 'supabase' ? 'Live Cloud Mode Active' : 'Local Sandbox Mode Active'}
              </div>
              <div className="opacity-85">
                {mode === 'supabase'
                  ? me
                    ? `Signed in as ${me.displayName} (@${me.username})`
                    : 'Connected to Supabase — sign in below to load your servers.'
                  : 'Running offline in localStorage + BroadcastChannel. Paste Supabase keys below to go live across devices.'}
              </div>
            </div>
            {mode === 'supabase' && (
              <button
                type="button"
                onClick={handleSwitchToSandbox}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/30 hover:bg-black/50 text-white shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Sandbox
              </button>
            )}
          </div>

          {/* Step 1: Supabase Credentials */}
          <form onSubmit={handleConnect} className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
              1. Supabase Project Credentials
            </div>
            <div className="space-y-1">
              <label className="text-xs text-hearth-muted">Project URL (VITE_SUPABASE_URL)</label>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://your-project.supabase.co"
                className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-hearth-muted">
                Anon Public Key (VITE_SUPABASE_ANON_KEY)
              </label>
              <input
                type="password"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs font-mono"
              />
            </div>
            <div className="text-[11px] text-hearth-muted flex items-start gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Run <code className="text-hearth-accent">supabase/schema.sql</code> in your Supabase
                SQL Editor first to create all 13 tables, strict RLS policies, and Realtime.
              </span>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-50 text-white text-xs font-semibold transition"
            >
              {busy ? 'Connecting...' : 'Save & Activate Live Cloud Mode'}
            </button>
          </form>

          {/* Step 2: Supabase Auth when in Cloud Mode */}
          {mode === 'supabase' && (
            <div className="pt-4 border-t border-hearth-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-hearth-muted">
                  2. Cloud Account Authentication
                </span>
                {currentUserId && (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1 text-xs text-red-400 hover:underline"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                )}
              </div>

              {!currentUserId && (
                <>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAuthTab('signin')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                        authTab === 'signin'
                          ? 'bg-hearth-active text-hearth-text'
                          : 'bg-hearth-input text-hearth-muted'
                      }`}
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthTab('signup')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                        authTab === 'signup'
                          ? 'bg-hearth-active text-hearth-text'
                          : 'bg-hearth-input text-hearth-muted'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Create Account
                    </button>
                  </div>

                  <form onSubmit={handleAuth} className="space-y-2.5">
                    {authTab === 'signup' && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="username"
                          required
                          className="px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs"
                        />
                        <input
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Display Name"
                          required
                          className="px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs"
                        />
                      </div>
                    )}
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs"
                    />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password (min 6 chars)"
                      required
                      minLength={6}
                      className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                    >
                      {authTab === 'signin' ? 'Sign In' : 'Sign Up & Generate E2EE Keypair'}
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {pendingCloudEmail && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs space-y-2">
              <div className="font-semibold">Check your inbox to verify {pendingCloudEmail}</div>
              <p className="opacity-85">
                Click the confirmation link Supabase emailed you, then sign in above.
              </p>
              <button
                type="button"
                onClick={async () => {
                  const adapter = getActiveAdapter();
                  if (!adapter?.resendCloudVerification) return;
                  const res = await adapter.resendCloudVerification(pendingCloudEmail);
                  if (res.ok) showToast('Resent verification email!', 'success');
                  else showToast(res.error || 'Could not resend email.', 'danger');
                }}
                className="px-3 py-1 rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-200 font-semibold"
              >
                Resend Verification Email
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
