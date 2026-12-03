import { useState } from 'react';
import { Link } from 'react-router';

import { signOut } from '@/features/auth/signOut';
import { useMyProfile } from '@/features/profile/useMyProfile';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { setThemePref, useThemePref, type ThemePref } from '@/ui/theme';

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function SettingsPage() {
  const profile = useMyProfile().data;
  const [pending, setPending] = useState(false);
  const theme = useThemePref();

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <header className="flex items-center gap-3">
        <Link to="/today" className="text-sm font-medium text-accent-ink hover:underline">
          ← Tasks
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      </header>
      {profile && (
        <section className="flex items-center gap-3">
          <Avatar name={profile.display_name ?? ''} url={profile.avatar_url} size={48} />
          <span className="font-medium">{profile.display_name}</span>
        </section>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-soft">Appearance</legend>
        <div
          role="radiogroup"
          aria-label="Appearance"
          className="flex gap-1 self-start rounded-full bg-panel-2 p-1"
        >
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={theme === t.value}
              onClick={() => setThemePref(t.value)}
              className={
                theme === t.value
                  ? 'rounded-full bg-panel px-4 py-1.5 text-sm font-medium shadow-1'
                  : 'rounded-full px-4 py-1.5 text-sm text-soft hover:text-ink'
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>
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
