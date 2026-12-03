import { Dialog as DialogPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/**
 * Side drawer (shadcn/ui "Sheet" pattern on Radix Dialog): focus is trapped, Escape closes it
 * and focus returns to the row that opened it. Slides in from the right, or from the bottom
 * on narrow windows.
 */
export const Sheet = DialogPrimitive.Root;
export const SheetClose = DialogPrimitive.Close;

export function SheetContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/25 motion-safe:data-[state=open]:animate-[fade-in_var(--dur-base)_var(--curve-out)]" />
      <DialogPrimitive.Content
        className={cn(
          'fixed z-50 flex flex-col border-line bg-panel text-ink shadow-3 outline-none',
          // Narrow: bottom sheet. Wide: right drawer.
          'inset-x-0 bottom-0 max-h-[88vh] rounded-t-sheet border-t',
          'sm:inset-y-3 sm:right-3 sm:left-auto sm:max-h-none sm:w-[420px] sm:rounded-sheet sm:border',
          'motion-safe:data-[state=open]:animate-[sheet-up_var(--dur-slow)_var(--curve-spring)]',
          'sm:motion-safe:data-[state=open]:animate-[sheet-in_var(--dur-slow)_var(--curve-spring)]',
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function SheetTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('sr-only', className)} {...props} />;
}

export function SheetDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('sr-only', className)} {...props} />;
}
