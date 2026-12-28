import { hasGround, largestGround } from '../../contract/fit/ground.ts';
import type { Ground } from '../../contract/ground.ts';
import type { HeightsOfTile } from '../../contract/heights.ts';
import type { Pair } from '../../contract/places.ts';
import type { Offset } from '../../contract/plane.ts';
import { type Block, ballUnder } from '../../cook/block.ts';
import type { Shelf } from '../../cook/shelf.ts';
import { opened } from './loader.ts';
import type { Random } from './shapes.ts';

/* The pieces of ground in a world, and their heights as they lie on a shelf. */

/** A ground of a world, with all that a test asks about it. */
export interface Laid {
  readonly block: Block;
  readonly ground: Ground;
  readonly middle: Pair;
  readonly flat: number;
  readonly radius: number;
}

export function laidIn(block: Block): Laid[] {
  return block.things.flatMap((id): Laid[] => {
    const [ground, ball, { place }] = [block.ground(id), ballUnder(block, id), block.thing(id)];
    if (!ground || !ball || !hasGround(ball.phases) || !place || !('ground' in place)) return [];
    return [
      { block, ground, middle: place.ground, flat: place.height ?? 0, radius: largestGround(ball.phases) },
    ];
  });
}

/** Opens a page that has to hold the heights of a tile. */
export async function heightsOn(shelf: Shelf, page: string): Promise<HeightsOfTile> {
  const content = await opened(shelf, page);
  if (!('numbers' in content)) throw new Error(`Page ${page} holds no heights.`);
  return { ...content.header, numbers: content.numbers };
}

/** A place on a ground, as likely near its edge as in its middle. */
export function randomOffset(random: Random, { ground }: Laid): Offset {
  for (;;) {
    const [east, north] = [random(-1000, 1001), random(-1000, 1001)];
    if (east * east + north * north > 1e6) continue;
    return [(east * ground.across) / 2000, (north * ground.across) / 2000];
  }
}
