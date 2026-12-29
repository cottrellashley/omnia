import type { Id } from '../../contract/names.ts';
import type { Substance } from '../../contract/outside.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import { NOTHING } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { ballAt } from './ground.ts';
import { layersOver } from './layers.ts';
import type { Side } from './sides.ts';
import { isBefore } from './time.ts';

/**
 * What a ball is made of at a place on a date. The place is given as it lies then. The highest layer of the highest map says
 * it that is made of something there. A layer that is never shown lies under all the others of its map, and one that is shown
 * only when asked says nothing. Where no map says anything, the ball itself does.
 */
export function madeOf(world: World, body: Id, place: Side, date: ExactDate): Substance | undefined {
  const isMap = (part: World['parts'][number]): part is MapOnGlobe => part.kind === 'map on a globe';
  const maps = world.parts
    .filter(isMap)
    .filter(({ of }) => of === body)
    .toSorted((one, other) => (one.name < other.name ? -1 : 1));
  // A layer of one map may lie on a plate of another, so all of them are asked at once.
  const over = layersOver(world, body, place, date);
  for (const { layers } of maps.toReversed()) {
    const saying = over.filter(({ layer }) => layers.includes(layer) && layer.material !== undefined);
    const top =
      saying.findLast(({ layer }) => layer.shown === 'always') ??
      saying.findLast(({ layer }) => layer.shown === 'never');
    if (!top) continue;
    const { material = NOTHING, state, keys } = top.layer;
    const now = keys.findLast((key) => !key.date || !isBefore(date, key.date.date));
    return inState(material, now?.state ?? state);
  }
  const { material = NOTHING, state } = ballAt(world, body, date)?.phase ?? {};
  return material === NOTHING ? undefined : inState(material, state);
}

function inState(material: string, state: string | undefined): Substance {
  return { material, ...(state !== undefined && { state }) };
}
