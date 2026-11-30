import { useState } from 'react';
import { Link } from 'react-router';

import { signOut } from '@/features/auth/signOut';
import { useMyProfile } from '@/features/profile/useMyProfile';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';

export function SettingsPage() {
  const profile = useMyProfile().data;
  const [pending, setPending] = useState(false);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <header className="flex items-center gap-3">
        <Link to="/" className="text-sm text-accent hover:underline">
          ← Lists
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      </header>
      {profile && (
        <section className="flex items-center gap-3">
          <Avatar name={profile.display_name ?? ''} url={profile.avatar_url} size={48} />
          <span className="font-medium">{profile.display_name}</span>
        </section>
      )}
      <Button
        variant="secondary"
        loading={pending}
        className="self-start"
        onClick={() => {
          setPending(true);
          void signOut().finally(() => setPending(false));
        }}
      >
        Sign out
      </Button>
    </div>
  );
}
