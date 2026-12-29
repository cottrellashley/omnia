import type { Cut } from '../../contract/outside.ts';
import type { Kept, KeyInTime } from './keys.ts';

/** What a piece of a layer shows at a key: a grid, or a word for a piece that is all alike. */
export type Shown<Grid> = Grid | { readonly whole: true } | { readonly nothing: true };

/**
 * The cuts of a piece of a layer, from what it shows at each key and from the keys that a level in time keeps. A key
 * that shows what the one before it shows is left out, save where the piece begins to go over into something else.
 */
export function cutsOf<Grid>(
  keys: readonly Omit<KeyInTime, 'blends'>[],
  kept: readonly Kept[],
  shown: readonly Shown<Grid>[],
): Cut<Grid>[] {
  const words = shown.map((piece) => JSON.stringify(piece));
  const wordAt = (place: number) => words[kept[place]?.at ?? -1];
  return kept.flatMap(({ at, blends }, place): Cut<Grid>[] => {
    const isNew = wordAt(place - 1) !== wordAt(place);
    const setsOut = blends && wordAt(place + 1) !== wordAt(place);
    if (!isNew && !setsOut) return [];
    const { from, bySpot } = keys[at] as Omit<KeyInTime, 'blends'>;
    const goesOver = setsOut && { blends: true as const, ...(bySpot && { bySpot }) };
    return [{ from, ...goesOver, ...(shown[at] as Shown<Grid>) }];
  });
}
