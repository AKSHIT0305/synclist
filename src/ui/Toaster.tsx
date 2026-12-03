import { AnimatePresence, m } from 'motion/react';
import { useEffect } from 'react';

import { spring } from './motionTokens';
import { useToasts, type Toast } from './toast';

const LIFETIME_MS = 5000;

/** Bottom-centre stack of toasts. Each one leaves after 5 s, or at once when its action runs. */
export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div
      role="region"
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToasts((s) => s.dismiss);
  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), LIFETIME_MS);
    return () => clearTimeout(timer);
  }, [dismiss, toast.id]);

  return (
    <m.div
      layout
      role="status"
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      transition={spring.snappy}
      className="pointer-events-auto flex items-center gap-3 rounded-full border border-line bg-ink py-2 pr-2 pl-4 text-sm text-panel shadow-2"
    >
      <span>{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.run();
            dismiss(toast.id);
          }}
          className="rounded-full bg-accent px-3 py-1 text-sm font-semibold text-on-accent transition-transform active:scale-95"
        >
          {toast.action.label}
        </button>
      )}
    </m.div>
  );
}
