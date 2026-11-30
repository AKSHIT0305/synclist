import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types';
import { getEnv } from './env';

export type AppSupabaseClient = SupabaseClient<Database>;

let client: AppSupabaseClient | undefined;

/**
 * Lazily created so tests and the config-error screen can load without real env values.
 *
 * PKCE flow: the code verifier is kept in local storage and the OAuth callback is exchanged
 * explicitly (`/auth/callback` on web, the deep link on desktop), so automatic URL detection
 * is off. The session persists in local storage, which on desktop is the Tauri webview's own
 * storage. Supabase refreshes tokens while the page is visible.
 */
export function getSupabase(): AppSupabaseClient {
  if (!client) {
    const env = getEnv();
    client = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'synclist.auth',
      },
    });
  }
  return client;
}
