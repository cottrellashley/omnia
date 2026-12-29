import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { sizeOf } from './growth.ts';
import { gone, type Picture, widthAt } from './picture.ts';

/** A way from the root of the tree down, and how much it still counts that somebody came along it. */
export interface Went {
  readonly way: readonly Id[];
  readonly share: number;
}

/**
 * How much is left of the mark of something that lies in a thing on some ways. It goes as the picture goes into what lies
 * two steps deeper on such a way. What lies on one itself keeps its mark for as much as that way counts.
 */
export function leftOfMark(
  world: World,
  picture: Picture,
  date: ExactDate,
  { id, parent }: { readonly id: Id; readonly parent: Id },
  ways: readonly Went[],
): number {
  const { atRadii } = limits.pictures.groundJoin;
  const stays = Math.max(0, ...ways.map(({ way, share }) => (way.includes(id) ? share : 0)));
  const past = ways.map(({ way, share }) => {
    const deeper = way.includes(parent) ? way[way.indexOf(parent) + 2] : undefined;
    if (deeper === undefined) return 0;
    const opens = atRadii * sizeOf(world, deeper);
    return share * gone(widthAt(world, picture, deeper, date), opens, opens / 2);
  });
  return 1 - (1 - stays) * Math.max(0, ...past);
}
