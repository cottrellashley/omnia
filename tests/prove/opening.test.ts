import { expect, test } from 'vitest';
import { type Shelf, shelfInMemory } from '../../cook/shelf.ts';
import { pagesOfOpening } from '../../tools/prove/opening.ts';
import { openRelease } from '../../tools/prove/release.ts';
import { WINDOW } from '../../tools/prove/steps.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';

/** A shelf with these pages alone. */
function shelfWith(shelf: Shelf, names: readonly string[]): Shelf {
  return { ...shelfInMemory(), read: (name) => (names.includes(name) ? shelf.read(name) : undefined) };
}

test.for(WORLDS)(
  'the first picture of world %s is whole with the pages of its opening, and not without one',
  {
    timeout: 60_000,
  },
  async (name) => {
    const { shelf } = await cooked(coarser(tinyWorld(name), 4));
    const pages = await pagesOfOpening(shelf, name);
    const names = pages.map((page) => page.name);
    expect(names.length).toBeGreaterThan(5);
    expect(new Set(names).size).toBe(names.length);

    const firstWith = async (some: readonly string[]) => {
      const { known, planned } = await openRelease(shelfWith(shelf, some), name);
      return planned(known.release.firstView, WINDOW);
    };
    const whole = await openRelease(shelf, name);
    expect(await firstWith(names)).toEqual(await whole.planned(whole.known.release.firstView, WINDOW));
    // Pages of the directory may be missing from a world, and then there is nothing. All others that are named have to be there.
    for (const { name: left, isOfDirectory } of pages) {
      if (!isOfDirectory) await expect(firstWith(names.filter((one) => one !== left))).rejects.toThrow(left);
    }
  },
);
