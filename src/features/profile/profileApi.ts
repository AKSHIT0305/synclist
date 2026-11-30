import type { Tables, TablesUpdate } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';

export type Profile = Tables<'profiles'>;
export type ProfileUpdate = TablesUpdate<'profiles'>;

/** Explicit columns: push_tokens is not readable by clients, so `select('*')` would be denied. */
export const PROFILE_COLUMNS =
  'id, display_name, avatar_url, onboarded_at, created_at, updated_at, deleted_at';

const CACHE_PREFIX = 'synclist.profile.';

function cacheProfile(profile: Profile): void {
  try {
    localStorage.setItem(CACHE_PREFIX + profile.id, JSON.stringify(profile));
  } catch {
    // Storage full or blocked: the cache is only an offline fallback.
  }
}

/**
 * Loads the signed-in user's profile. The last good copy is cached locally so the app still
 * opens offline; it is only used when the network request fails.
 */
export async function fetchMyProfile(userId: string): Promise<Profile> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle();

  if (!error && data) {
    cacheProfile(data);
    return data;
  }

  const cached = localStorage.getItem(CACHE_PREFIX + userId);
  if (cached) return JSON.parse(cached) as Profile;
  throw new Error(error?.message ?? 'Your profile could not be found.');
}

export async function updateMyProfile(userId: string, patch: ProfileUpdate): Promise<Profile> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  cacheProfile(data);
  return data;
}

/** Uploads a JPEG to avatars/<uid>/<timestamp>.jpg and returns the public URL. */
export async function uploadAvatar(userId: string, jpeg: Blob): Promise<string> {
  const path = `${userId}/${Date.now()}.jpg`;
  const storage = getSupabase().storage.from('avatars');
  const { error } = await storage.upload(path, jpeg, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error(error.message);
  return storage.getPublicUrl(path).data.publicUrl;
}

export function clearCachedProfiles(): void {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key?.startsWith(CACHE_PREFIX)) localStorage.removeItem(key);
  }
}
