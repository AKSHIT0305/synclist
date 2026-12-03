import { useEffect, useState } from 'react';

import { toIsoDate, type IsoDate } from '../dates';

/** Today's date, which rolls over at local midnight while the app stays open. */
export function useToday(): IsoDate {
  const [today, setToday] = useState(() => toIsoDate(new Date()));
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    const timer = setTimeout(() => setToday(toIsoDate(new Date())), +midnight - +now);
    return () => clearTimeout(timer);
  }, [today]);
  return today;
}
