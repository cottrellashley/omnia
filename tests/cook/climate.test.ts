import { expect, test } from 'vitest';
import { climateHeldAt } from '../../contract/climate-page.ts';
import { climateAt } from '../../contract/climates.ts';
import type { Pair } from '../../contract/places.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { randomWholes } from '../random.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, entriesAt } from './cooked.ts';
import { opened } from './loader.ts';

/* The climate of a globe, from its recipe to the page that its outside names. */

const HOME = 'block:one/home';
const world = coarser(tinyWorld('one'), 8);

/** The page with the climate of a thing, by what the directory says of that thing. */
async function pageOf({ directory, shelf }: Cooked, of: string) {
  const [entry] = await entriesAt(directory, { holds: 'thing', of });
  const name = entry?.way.at(-1)?.climate;
  return name === undefined ? undefined : opened(shelf, name);
}

test('the outside of a globe names the page, and that tells what the recipe does', async () => {
  const whole = await cooked(world);
  const page = await pageOf(whole, HOME);
  if (!page || !('climate' in page)) throw new Error('This globe has a climate.');
  expect(page.header).toEqual({ contract: 0, holds: 'climate', of: HOME, entries: 2 });
  const [climate] = world.climates;
  if (!climate) throw new Error('The recipe tells of a climate.');
  const random = randomWholes(12n);
  const [first, last] = climate.maps.map(({ date }) => date?.date.day as number) as [number, number];
  for (let round = 0; round < 300; round += 1) {
    const date = { day: Math.round(first + ((last - first) * random(-10, 110)) / 100), nanoseconds: 0 };
    // Between the middles of the wide cells of the recipe the page has cells of its own.
    const place: Pair = [random(-36, 36) * 5 + 2.5, random(-18, 18) * 5 + 2.5];
    const [told, meant] = [climateHeldAt(page.climate, date, place), climateAt(climate, date, place)];
    expect(Math.abs(told.coldest - meant.coldest)).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(Math.abs(told.warmest - meant.warmest)).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(Math.abs(told.rain - meant.rain)).toBeLessThanOrEqual(20);
  }
});

test('no other thing names one', async () => {
  const whole = await cooked(world);
  for (const id of whole.block.things) {
    if (id !== HOME) expect(await pageOf(whole, id)).toBeUndefined();
  }
});

/** The same world with other maps in its climate, on dates of their own. */
function withMaps(count: number, cell: (row: number, column: number) => number): World {
  const rows = (add: number) => {
    return Array.from({ length: 36 }, (_, row) => {
      return Array.from({ length: 72 }, (_, column) => cell(row, column) + add);
    });
  };
  const climates = world.climates.map((climate) => {
    const maps = Array.from({ length: count }, (_, at) => {
      const date = { day: at * 1000, nanoseconds: 0 };
      const doubt = { days: 0, nanoseconds: 0 };
      return { date: { date, doubt }, coldest: rows(-50), warmest: rows(50), rain: rows(1000) };
    });
    return { ...climate, maps };
  });
  return { ...world, climates };
}

test('more maps than a chip has room for stop the cook, and so does a page that is too large', async () => {
  const { atMostMaps, atMostKiB } = limits.line.climate;
  await expect(cooked(withMaps(atMostMaps + 1, () => 0))).rejects.toThrow(
    `The climate of "${HOME}" has ${atMostMaps + 1} maps, and a chip has room for ${atMostMaps}. Leave out the maps that differ least from those before and after them.`,
  );
  // Numbers that follow no order do not pack.
  const random = randomWholes(3n);
  await expect(cooked(withMaps(atMostMaps, () => random(0, 90)))).rejects.toThrow(
    new RegExp(
      `^The climate of "${HOME}" takes [\\d.]+ KiB, and its page may take no more than ${atMostKiB} KiB\\. `,
    ),
  );
});
