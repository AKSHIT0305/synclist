import { useEffect } from 'react';
import { Outlet, useSearchParams } from 'react-router';

import { Sheet, SheetContent, SheetTitle } from '@/ui/primitives/sheet';
import { Toaster } from '@/ui/Toaster';

import { Sidebar } from './Sidebar';
import { TaskDrawer } from './TaskDrawer';
import { QUICK_ADD_ID, SEARCH_ID, useUi } from './uiStore';
import { useToday } from './useToday';

/**
 * The signed-in layout: sidebar (a drawer on narrow windows), the current screen, the task
 * drawer (opened with ?task=<id>, so Back closes it) and toasts.
 */
export function HomeShell() {
  const [params, setParams] = useSearchParams();
  const today = useToday();
  const navOpen = useUi((s) => s.navOpen);
  const setNavOpen = useUi((s) => s.setNavOpen);
  const taskId = params.get('task');

  useKeyboardShortcuts();

  return (
    <div className="flex h-full">
      <aside className="hidden w-[264px] shrink-0 border-r border-line bg-panel/70 md:flex">
        <Sidebar />
      </aside>
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" aria-describedby={undefined}>
          <SheetTitle>Navigation</SheetTitle>
          <Sidebar />
        </SheetContent>
      </Sheet>

      <main className="min-w-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>

      <TaskDrawer
        taskId={taskId}
        today={today}
        onClose={() =>
          setParams((p) => {
            p.delete('task');
            return p;
          })
        }
      />
      <Toaster />
    </div>
  );
}

/** "n" focuses quick add, "/" focuses search (when not already typing). */
function useKeyboardShortcuts() {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const id = e.key === 'n' ? QUICK_ADD_ID : e.key === '/' ? SEARCH_ID : null;
      const el = id && document.getElementById(id);
      if (el) {
        e.preventDefault();
        el.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
