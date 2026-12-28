import type { Id } from '../../contract/names.ts';
import type { Block } from '../block.ts';
import { distanceTo } from '../outside/sizes.ts';

/** Something in space, and how far it ever lies from the middle of the picture: at the least, and at the most. */
export interface Beside {
  readonly id: Id;
  /** Whether the thing that is shown lies in it. Then only its ball counts here. The rest of what is in it comes by itself. */
  readonly isRound: boolean;
  readonly nearest: number;
  readonly furthest: number;
}

/**
 * What lies in space round a thing: whatever it lies in, and all that lies in that beside it, from the thing outward.
 *
 * Only how far each lies from what it lies in is counted, and not where. An orbit brings it to every side in time. On the
 * way in, the middle of the picture goes from what a thing lies in to the thing itself. All of that way lies within these
 * distances too.
 */
export function* roundOf(block: Block, id: Id): Generator<Beside> {
  let [inside, middle]: [Id, Beside] = [id, { id, isRound: true, nearest: 0, furthest: 0 }];
  for (;;) {
    const { parent, place } = block.thing(inside);
    if (parent === undefined) return;
    const distance = distanceTo(place);
    // Something that stands on the ground has all of that ground beside it.
    if (distance === undefined) {
      yield { id: parent, isRound: true, nearest: 0, furthest: Number.POSITIVE_INFINITY };
      return;
    }
    middle = { ...beyond(middle, distance), id: parent, isRound: true };
    yield middle;
    for (const other of block.children(parent)) {
      const far = distanceTo(block.thing(other).place);
      if (other === inside || far === undefined) continue;
      yield { ...beyond(middle, far), id: other, isRound: false };
    }
    inside = parent;
  }
}

/** What lies in space in a thing, but not in its middle. */
export function* besideTheMiddleOf(block: Block, id: Id): Generator<Beside> {
  for (const child of block.children(id)) {
    const distance = distanceTo(block.thing(child).place);
    if (distance === 0) yield* besideTheMiddleOf(block, child);
    else if (distance !== undefined)
      yield { id: child, isRound: false, nearest: distance, furthest: distance };
  }
}

/** How far something lies that is so far from another, on whichever side of it. */
function beyond({ nearest, furthest }: Pick<Beside, 'nearest' | 'furthest'>, distance: number) {
  return {
    nearest: Math.max(0, nearest - distance, distance - furthest),
    furthest: furthest + distance,
  };
}
