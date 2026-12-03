import { useDb } from '@/db/context';
import type { LocalTask } from '@/db/schema';
import { useCopy } from '@/ui/skins';
import { showToast } from '@/ui/toast';

import { dueDateOf, dueLabel, type IsoDate } from '../dates';

/** Complete and delete with an Undo toast. Shared by task rows and the detail drawer. */
export function useTaskActions() {
  const { db, repo } = useDb();
  const copy = useCopy();

  return {
    async toggleDone(task: LocalTask, today: IsoDate) {
      const result = await repo.setDone(task.id, !task.is_done);
      if (task.is_done) return;
      const next = result.nextId ? await db.tasks.get(result.nextId) : undefined;
      const nextDate = next ? dueDateOf(next) : null;
      const cheer = copy.cheers[Math.floor(Math.random() * copy.cheers.length)] ?? 'Done';
      showToast({
        message: nextDate ? `${cheer} · next ${dueLabel(nextDate, today).toLowerCase()}` : cheer,
        action: { label: 'Undo', run: () => void repo.undoComplete(result) },
      });
    },

    async remove(task: Pick<LocalTask, 'id'>) {
      await repo.deleteTask(task.id);
      showToast({
        message: 'Task deleted',
        action: { label: 'Undo', run: () => void repo.restoreTask(task.id) },
      });
    },
  };
}
