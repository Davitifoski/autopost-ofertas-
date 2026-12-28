import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseKeyKind } from '../types/app';

export const SUPABASE_PROJECT_ID = 'psrkocagjigtdeslqzwj';
export const DEFAULT_SUPABASE_URL = 'https://psrkocagjigtdeslqzwj.supabase.co';

const envUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const SUPABASE_URL = envUrl && envUrl.length > 0 ? envUrl : DEFAULT_SUPABASE_URL;
export const hasCustomSupabaseUrl = Boolean(envUrl && envUrl.length > 0);
export const hasSupabaseAnonKey = Boolean(envAnonKey && envAnonKey.length > 0);
export const urlMatchesExpectedProject = SUPABASE_URL.includes(SUPABASE_PROJECT_ID);

function detectKeyKind(key: string | undefined): SupabaseKeyKind {
  if (!key || key.length === 0) return 'missing';
  if (key.startsWith('sb_secret_')) return 'secret-warning';
  if (key.startsWith('sb_publishable_')) return 'publishable';
  if (key.startsWith('eyJ')) return 'jwt';
  return 'unknown';
}

export const supabaseKeyKind: SupabaseKeyKind = detectKeyKind(envAnonKey);

/**
 * Verdadeiro somente quando a URL e uma chave pública (nunca sb_secret_) estão configuradas.
 * Nunca utilize service_role no frontend.
 */
export const isSupabaseConfigured = Boolean(
  SUPABASE_URL && hasSupabaseAnonKey && supabaseKeyKind !== 'secret-warning'
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, envAnonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'autopost-multiofertas-auth',
      },
    })
  : null;

export function getAuthRedirectUrl(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  return `${window.location.origin}${window.location.pathname}`;
}
