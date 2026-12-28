import { expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { pageTooLarge } from '../../cook/directory/heavy.ts';
import { cooked, smallWorld } from './cooked.ts';

const of = 'block:small/globe';
const release = 'small';
const [MOST, TOO_MUCH] = [256 * 1024, 300 * 1024];

/** What a page says of one tile in a layer that shows another page on each of so many days. */
const onDays = (layer: string, x: number, days: number): TileEntry => ({
  layer,
  tile: { face: 0, level: 1, x, y: 0 },
  halved: 0,
  cuts: Array.from({ length: days }, (_, day) => {
    return { from: { day, nanoseconds: 0 }, page: 'a'.repeat(32), bytes: 100 };
  }),
  end: { day: days, nanoseconds: 0 },
});

test('a page for tiles that is too large is told with its place, and with what each layer takes and lists', () => {
  const entries = [onDays('land', 0, 3), onDays('town', 0, 1200), onDays('town', 1, 1000)];
  const tile = { face: 2, level: 0, x: 0, y: 0 };
  const page = { address: { release, holds: 'tiles', of, part: 'ground', tile }, entries } as const;
  expect(pageTooLarge(page, MOST)).toBeUndefined();
  const [first, second, ...others] = pageTooLarge(page, TOO_MUCH)?.split('\n') ?? [];
  expect(first).toBe(
    'The directory takes 300.0 KiB, unpacked, for the tiles in tile 0, 0 of face 2 at level 0 of the map "ground" of "block:small/globe". One page of it may take no more than 256 KiB.',
  );
  expect(second).toBe(
    'It lists every date on which one of those tiles changes. Each layer takes, by itself:',
  );
  // Both tiles change on the first 1,000 days, and each day counts once.
  expect(others).toEqual([
    expect.stringMatching(/^ {2}\d+\.\d KiB {2}"town", with 1,200 dates$/),
    expect.stringMatching(/^ {2}0\.\d KiB {2}"land", with 3 dates$/),
    'Give the heaviest layer fewer keys. Or put some of the layers into a map of their own.',
  ]);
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
