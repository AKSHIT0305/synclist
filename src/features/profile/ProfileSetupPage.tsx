import { useState, type ChangeEvent, type FormEvent } from 'react';

import { selectUserId, useAuthStore } from '@/features/auth/authStore';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { CenteredPage } from '@/ui/CenteredPage';
import { TextField } from '@/ui/TextField';

import { uploadAvatar } from './profileApi';
import { toAvatarJpeg } from './resizeImage';
import { useMyProfile, useUpdateMyProfile } from './useMyProfile';
import { validateDisplayName } from './validateDisplayName';

export function ProfileSetupPage() {
  const userId = useAuthStore(selectUserId);
  const profile = useMyProfile().data;
  const update = useUpdateMyProfile();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function onPickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !userId) return;
    setUploading(true);
    setError(null);
    try {
      setAvatarUrl(await uploadAvatar(userId, await toAvatarJpeg(file)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload the photo.');
    } finally {
      setUploading(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = validateDisplayName(name);
    if (!result.ok) return setError(result.error);
    setError(null);
    update.mutate(
      { display_name: result.value, avatar_url: avatarUrl, onboarded_at: new Date().toISOString() },
      { onError: (e) => setError(e.message) },
    );
  }

  return (
    <CenteredPage title="Set up your profile" subtitle="People you share lists with will see this.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={name} url={avatarUrl} size={64} />
          <label className="cursor-pointer text-sm font-medium text-accent hover:underline">
            {uploading ? 'Uploading…' : avatarUrl ? 'Change photo' : 'Add a photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={onPickPhoto}
              disabled={uploading}
            />
          </label>
        </div>
        <TextField
          label="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          maxLength={80}
          error={error}
        />
        <Button type="submit" loading={update.isPending} disabled={uploading}>
          Continue
        </Button>
      </form>
    </CenteredPage>
  );
}
