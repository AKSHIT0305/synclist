import { generateKeyBetween } from 'fractional-indexing';

/**
 * Order keys for `tasks.position`. Keys are strings that sort by byte value, which matches the
 * column's `collate "C"`, so ORDER BY on the server and a plain string sort on the client agree.
 */

/** A key before every key in `ordered` (sorted ascending). */
export function keyAtStart(ordered: readonly string[]): string {
  return generateKeyBetween(null, ordered[0] ?? null);
}

/** A key after every key in `ordered` (sorted ascending). */
export function keyAtEnd(ordered: readonly string[]): string {
  return generateKeyBetween(ordered.at(-1) ?? null, null);
}

/**
 * The new key for the item at `from` once it is dropped at `to` (both indexes into `ordered`,
 * `to` counted in the list as it looks after the move). Only the moved item gets a new key.
 */
export function keyForMove(ordered: readonly string[], from: number, to: number): string {
  const rest = ordered.filter((_, i) => i !== from);
  const clamped = Math.max(0, Math.min(to, rest.length));
  return generateKeyBetween(rest[clamped - 1] ?? null, rest[clamped] ?? null);
}

export const byPosition = (a: { position: string }, b: { position: string }): number =>
  a.position < b.position ? -1 : a.position > b.position ? 1 : 0;
