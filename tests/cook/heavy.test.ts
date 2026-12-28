import { expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import { OWN_BYTES } from '../../contract/lives.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { pageTooLarge } from '../../cook/directory/heavy.ts';
import type { Standing, Stands } from '../../cook/lives/standing.ts';
import { cooked, smallWorld } from './cooked.ts';

const of = 'block:small/globe';
const release = 'small';
const [MOST, TOO_MUCH] = [256 * 1024, 300 * 1024];

/** What a page says of one tile in a layer that so many plates carry. */
const onPlates = (layer: string, plates: number): TileEntry[] => {
  const day = (day: number) => ({ day, nanoseconds: 0 });
  const entry = (plate?: string): TileEntry => ({
    layer,
    ...(plate !== undefined && { plate }),
    tile: { face: 0, level: 1, x: 0, y: 0 },
    halved: 0,
    cuts: [{ from: day(0), page: 'a'.repeat(32), bytes: 100 }],
    end: day(1),
  });
  return plates === 0 ? [entry()] : Array.from({ length: plates }, (_, at) => entry(`plate ${at}`));
};

test('a page for tiles that is too large is told with its place, and with what each layer takes', () => {
  const entries = [...onPlates('land', 0), ...onPlates('town', 1200), ...onPlates('ice', 1)];
  const tile = { face: 2, level: 0, x: 0, y: 0 };
  const page = { address: { release, holds: 'tiles', of, part: 'ground', tile }, entries } as const;
  expect(pageTooLarge(page, MOST)).toBeUndefined();
  const [first, second, ...others] = pageTooLarge(page, TOO_MUCH)?.split('\n') ?? [];
  expect(first).toBe(
    'The directory takes 300.0 KiB, unpacked, for the tiles in tile 0, 0 of face 2 at level 0 of the map "ground" of "block:small/globe". One page of it may take no more than 256 KiB.',
  );
  expect(second).toBe(
    'The pages of a map are cut by date until each has room for its dates. Here one date alone takes too much. Each layer takes, by itself:',
  );
  expect(others).toEqual([
    expect.stringMatching(/^ {2}\d+\.\d KiB {2}"town", carried by 1,200 plates$/),
    expect.stringMatching(/^ {2}0\.\d KiB {2}"ice", carried by 1 plate$/),
    expect.stringMatching(/^ {2}0\.\d KiB {2}"land"$/),
    'Let fewer plates carry the heaviest layer. Or put some of the layers into a map of their own.',
  ]);
});

test('a page for what stands on the ground that is too large is told with its place, and with how many pages it names', () => {
  const tile = { face: 1, level: 9, x: 300, y: 12 };
  const date = { day: 0, nanoseconds: 0 };
  const named = {
    page: 'a'.repeat(32),
    bytes: 100,
    tile,
    heights: [0, 1],
    dates: { from: date, to: date },
    largest: 1,
    reach: 1,
    models: [],
  } as const;
  const entry = {
    pages: Array.from({ length: 1100 }, () => named),
    heights: [0, 1],
    below: [false, false, false, false],
  } as const;
  const address = { release, holds: 'lives', of, part: 'none', tile, piece: 0 } as const;
  expect(pageTooLarge({ address, entries: [entry] }, MOST)).toBeUndefined();
  expect(pageTooLarge({ address, entries: [entry] }, TOO_MUCH)).toBe(
    'The directory takes 300.0 KiB, unpacked, for what stands on "block:small/globe" in tile 300, 12 of face 1 at level 9. One page of it may take no more than 256 KiB.\nIt names 1,100 pages of what stands there. Put fewer things there, or let more of them share a model.',
  );
});

test('any other page that is too large is told by what it holds', () => {
  const entries = [] as const;
  expect(pageTooLarge({ address: { release, holds: 'cover', of }, entries }, TOO_MUCH)).toBe(
    'The directory takes 300.0 KiB, unpacked, for what the zoom shows of "block:small/globe". One page of it may take no more than 256 KiB.',
  );
  expect(pageTooLarge({ address: { release, holds: 'root' }, entries }, TOO_MUCH)).toContain('for its root.');
  expect(pageTooLarge({ address: { release, holds: 'names', piece: 3 }, entries }, TOO_MUCH)).toContain(
    'for piece 3 of the index of names.',
  );
});

test('nothing is cooked where a page of the directory is too large, though it packs well', async () => {
  const world = smallWorld({ 'detail: 200': 'detail: 4000' });
  const things = world.things.map((thing): World['things'][number] => {
    if (thing.id !== 'block:small/tower') return thing;
    return { ...thing, names: thing.names.map((one) => ({ ...one, name: 'a'.repeat(TOO_MUCH) })) };
  });
  const said = await cooked({ ...world, things }).catch((error: Error) => error);
  expect(said).toBeInstanceOf(CannotCook);
  const pages = (said as Error).message
    .split('\n\n')
    .map((words) => / unpacked, for (.*)\. One/.exec(words)?.[1]);
  expect(pages).toEqual(['"block:small/tower"', 'piece 0 of the index of names']);
});

test('nothing is cooked where the directory of what stands on the ground is too large', async () => {
  const world = smallWorld({ 'detail: 200': 'detail: 4000' });
  const doubt = { days: 0, nanoseconds: 0 };
  // They stand ten metres apart. Each has a model of its own, and a page of the directory names them all.
  const standing = Array.from(
    { length: 6_000 },
    (_, at): Standing => ({
      way: toward(1, (at % 100) / 1e5, Math.floor(at / 100) / 1e5),
      facing: [0, 1, 0],
      height: 0,
      life: { start: { date: world.release.start, doubt } },
      size: 10,
      reach: 12,
      sure: 'made up',
      own: new Uint8Array(OWN_BYTES),
      model: { page: at.toString(16).padStart(32, 'f'), bytes: 100 },
    }),
  );
  const stands: Stands = (_, on) => {
    return on === of ? [{ value: { of, radius: 1e6, plate: 'none', standing }, from: ['a crowd'] }] : [];
  };
  const said = await cooked(world, undefined, undefined, stands).catch((error: Error) => error);
  expect(said).toBeInstanceOf(CannotCook);
  expect((said as Error).message).toContain('unpacked, for what stands on "block:small/globe" in tile ');
});

function toward(...[x, y, z]: Direction): Direction {
  const length = Math.sqrt(x * x + y * y + z * z);
  return [x / length, y / length, z / length];
}
