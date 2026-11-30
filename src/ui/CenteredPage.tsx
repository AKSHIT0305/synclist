import type { ReactNode } from 'react';

/** A narrow card centered on the page, for sign-in, onboarding and error screens. */
export function CenteredPage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <main className="flex min-h-full items-center justify-center p-6">
      <section className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && (
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{subtitle}</p>
        )}
        <div className="mt-6 flex flex-col gap-4">{children}</div>
      </section>
    </main>
  );
}

export function LoadingScreen() {
  return (
    <main className="flex min-h-full items-center justify-center" aria-busy="true">
      <span className="text-sm text-neutral-500">Loading…</span>
    </main>
  );
}
