import { createContext, useContext } from 'react';

import type { Repo } from './repo';
import type { SyncListDb } from './schema';

export type DbContextValue = { db: SyncListDb; repo: Repo; userId: string };

export const DbContext = createContext<DbContextValue | null>(null);

export function useDb(): DbContextValue {
  const value = useContext(DbContext);
  if (!value) throw new Error('useDb must be used inside <DbProvider>');
  return value;
}
