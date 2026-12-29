import type { Id } from '../../contract/names.ts';
import type { World } from '../../contract/world.ts';
import { type Block, ballUnder, blockOf } from '../block.ts';
import type { ListedLives } from '../lives/listed.ts';
import { pagesOfStays } from '../lives/lives.ts';
import { coarsestAsked } from '../lives/place.ts';
import type { Carried } from '../lives/standing.ts';
import { standsOn } from '../lives/stands.ts';
import type { PageFile } from '../page.ts';
import { hashOf } from '../pieces.ts';
import type { Memory } from '../work/record.ts';

/** The pages of all that stands on one piece of ground, and none of what stands on others. */
export interface PagesOfGround extends Pick<Carried, 'of' | 'plate' | 'radius'> {
  readonly files: readonly PageFile[];
  readonly list: ListedLives;
}

/**
 * Makes the pages of a piece of ground. The recipes of a city take gigabytes of memory, and so do its pages. So nothing in
 * here holds the world once all that stands on the ground is laid out, and whoever calls this should not either.
 */
export function pagesOfGround(world: World, ground: Id, memory: Memory): Promise<PagesOfGround> {
  const { release } = blockOf(world);
  return carriedBy(world, ground, memory).then((carried) => {
    const { of, plate, radius } = carried;
    return pagesOfStays(carried, release).then((pages) => ({ of, plate, radius, ...pages }));
  });
}

/** All that stands on one piece of ground, and on no other. */
async function carriedBy(world: World, ground: Id, memory: Memory): Promise<Carried> {
  const whole = blockOf(world);
  const block: Block = { ...whole, ground: (id) => (id === ground ? whole.ground(id) : undefined) };
  const ball = ballUnder(whole, ground)?.of;
  const [stands, ...more] = ball === undefined ? [] : await standsOn(block, ball, memory);
  if (!stands || more.length > 0 || stands.value.standing.length === 0) {
    throw new Error(`Nothing stands on the ground of "${ground}", so there is no page to make.`);
  }
  return stands.value;
}

/**
 * The key of the pack that fits a world, out of that world with the sample of the packs for its ground. It changes with
 * whatever could make a page come out otherwise: the cook, the kit, the dates of the release, the place of the ground, and
 * the coarsest tiles that a picture asks for.
 */
export async function keyOf(withSample: World, ground: Id, memory: Memory): Promise<string> {
  const { of, plate, radius, list } = await pagesOfGround(withSample, ground, memory);
  // Two machines may pack one page to two sizes, and it is the same page.
  const pages = list.pages.map(({ entry: { bytes: _, ...entry }, ...page }) => ({ ...page, entry }));
  return hashOf([of, plate, radius, coarsestAsked(radius), list.tiles, pages]).slice(0, DIGITS);
}

const DIGITS = 16;
