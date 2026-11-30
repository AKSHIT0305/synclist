import { clearCachedProfiles } from '@/features/profile/profileApi';
import { queryClient } from '@/lib/queryClient';
import { getSupabase } from '@/lib/supabase';

/**
 * Signs out on this device and drops cached user data.
 * Phase 2 adds: wipe the local IndexedDB store. Phase 3 adds: close widget windows.
 */
export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut({ scope: 'local' });
  queryClient.clear();
  clearCachedProfiles();
}
