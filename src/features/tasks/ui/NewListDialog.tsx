import { Check } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { useDb } from '@/db/context';
import { LIST_COLORS } from '@/db/repo';
import { cn } from '@/lib/utils';
import { Button } from '@/ui/Button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/ui/primitives/dialog';

/** "New list": a name and a colour, then opens the list. */
export function NewListDialog({ children }: { children: ReactNode }) {
  const { repo } = useDb();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string | null>(null);

  async function create() {
    if (!name.trim()) return;
    const id = await repo.createList({ name, ...(color && { color }) });
    setOpen(false);
    setName('');
    setColor(null);
    void navigate(`/list/${id}`);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogTitle>New list</DialogTitle>
        <DialogDescription>Lists keep related tasks together.</DialogDescription>
        <form
          className="mt-5 flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="Groceries, Work, Trip to Goa…"
            aria-label="New list name"
            className="h-11 rounded-chip border border-line bg-panel-2 px-3 text-body outline-none focus:border-accent"
          />
          <fieldset>
            <legend className="mb-2 text-meta font-medium text-soft">Colour</legend>
            <div className="flex flex-wrap gap-2">
              {LIST_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={cn(
                    'grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-panel transition-transform hover:scale-110',
                    color === c && 'ring-2 ring-ink',
                  )}
                  style={{ background: c }}
                >
                  {color === c && <Check className="size-4 text-white" aria-hidden="true" />}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={!name.trim()}>
              Create list
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
