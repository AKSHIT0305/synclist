import { useEffect, useMemo, type ReactNode } from 'react';

import { DbContext, type DbContextValue } from './context';
import { createRepo } from './repo';
import { dbNameFor, SyncListDb } from './schema';

/** Opens the signed-in user's local database and makes sure their Inbox exists. */
export function DbProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const value = useMemo<DbContextValue>(() => {
    const db = new SyncListDb(dbNameFor(userId));
    return { db, repo: createRepo({ db, userId }), userId };
  }, [userId]);

  useEffect(() => {
    void value.repo.ensureInbox();
    return () => value.db.close();
  }, [value]);

  return <DbContext.Provider value={value}>{children}</DbContext.Provider>;
}
