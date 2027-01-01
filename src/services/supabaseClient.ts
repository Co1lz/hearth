import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const RUNTIME_URL_KEY = 'hearth_supabase_url_v1';
const RUNTIME_ANON_KEY = 'hearth_supabase_anon_v1';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseCredentials(): { url: string; anonKey: string; source: 'env' | 'runtime' | 'none' } {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  const savedUrl = localStorage.getItem(RUNTIME_URL_KEY)?.trim() || '';
  const savedKey = localStorage.getItem(RUNTIME_ANON_KEY)?.trim() || '';
  if (savedUrl && savedKey) {
    return { url: savedUrl, anonKey: savedKey, source: 'runtime' };
  }

  return { url: '', anonKey: '', source: 'none' };
}

export function hasSupabaseConfig(): boolean {
  const creds = getSupabaseCredentials();
  return Boolean(creds.url && creds.anonKey);
}

export function saveRuntimeSupabaseConfig(url: string, anonKey: string): void {
  localStorage.setItem(RUNTIME_URL_KEY, url.trim());
  localStorage.setItem(RUNTIME_ANON_KEY, anonKey.trim());
  cachedClient = null;
  cachedSignature = '';
}

export function clearRuntimeSupabaseConfig(): void {
  localStorage.removeItem(RUNTIME_URL_KEY);
  localStorage.removeItem(RUNTIME_ANON_KEY);
  cachedClient = null;
  cachedSignature = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseCredentials();
  if (!url || !anonKey) return null;

  const sig = `${url}::${anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 20,
      },
    },
  });
  cachedSignature = sig;
  return cachedClient;
}
