import { signOut } from '@/features/auth/signOut';
import { Button } from '@/ui/Button';
import { CenteredPage } from '@/ui/CenteredPage';

/** Shown instead of crashing when .env values are missing or malformed. */
export function ConfigErrorPage({ issues }: { issues: string[] }) {
  return (
    <CenteredPage
      title="Setup needed"
      subtitle="Fill these in .env (see .env.example), then restart the dev server."
    >
      <ul className="list-disc space-y-1 pl-5 font-mono text-xs text-red-700 dark:text-red-400">
        {issues.map((issue) => (
          <li key={issue}>{issue}</li>
        ))}
      </ul>
    </CenteredPage>
  );
}

export function ProfileErrorPage({ onRetry }: { onRetry: () => void }) {
  return (
    <CenteredPage
      title="Couldn't load your profile"
      subtitle="Check your internet connection and try again."
    >
      <Button onClick={onRetry}>Try again</Button>
      <Button variant="ghost" onClick={() => void signOut()}>
        Sign out
      </Button>
    </CenteredPage>
  );
}
