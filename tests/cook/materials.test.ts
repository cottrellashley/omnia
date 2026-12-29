import { beforeAll, describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { WayDown } from '../../contract/way-down.ts';
import { waysUntold } from '../../cook/directory/materials.ts';
import { directoryOn } from '../../cook/directory/reader.ts';
import { faultsIn } from '../../cook/prove.ts';
import { type Cooked, cooked, copyOf, entriesAt, withPage } from './cooked.ts';
import { opened } from './loader.ts';
import { matterWorld } from './samples.ts';

/* What the directory says of a material: the whole way down from each of its states. */

let world: Cooked;
beforeAll(async () => {
  world = await cooked(matterWorld());
});

const waysOf = (part: string, from = world) => entriesAt(from.directory, { holds: 'material', part });
const english = (name: string) => [{ name, language: 'en' }];

/** What the page of a material says when a test has put other words in the place of some. */
async function wayInto(part: string, others: Readonly<Record<string, string>>): Promise<WayDown> {
  const [way] = await waysOf(part, await cooked(matterWorld(others)));
  if (!way) throw new Error('Each material has a state.');
  return way;
}

test('a world of samples has nothing wrong in it', async () => {
  expect(await faultsIn(world.world, world.shelf)).toEqual([]);
});

test('the page of a material tells each step of the way down from each state, from the first sample on', async () => {
  const [solid, molten, ...others] = await waysOf('rock');
  expect(others).toEqual([]);
  expect(molten).toEqual({ state: 'molten', names: english('Rock'), steps: [] });
  expect(solid).toMatchObject({ state: 'solid', names: english('Rock') });
  const link = { page: expect.any(String), bytes: expect.any(Number) };
  expect(solid?.steps).toEqual([
    {
      specimen: 'block:matter/stone',
      names: english('A stone'),
      shows: 'picture',
      reach: 0.01,
      top: 0.008,
      next: [0, 0, 0.004],
      // One line speaks for all, and three others for the pieces. Two of those say the same.
      sure: ['example', 'worked out'],
      words: [],
      ...link,
    },
    {
      specimen: 'block:matter/grain',
      names: english('A grain'),
      shows: 'picture',
      reach: 1e-4,
      next: [0, 0, 0],
      oneBeat: 1e-6,
      // No line names the pieces, so the one that names nothing speaks for them, and the one for the names does not.
      sure: ['made up'],
      words: [{ names: english('A bead'), at: [0, 0, 2e-5], widest: 1e-3 }],
      ...link,
    },
    {
      specimen: 'block:matter/idea',
      names: english('An idea'),
      shows: 'diagram',
      reach: 1e-7,
      sure: ['untested'],
      words: [],
      ...link,
    },
  ]);
});

test('a state has the names of its own where it has any, and a material without a sample has no way down', async () => {
  const [liquid, frozen] = await waysOf('water');
  expect(liquid?.names).toEqual(english('Water'));
  expect(liquid?.steps.map(({ specimen }) => specimen)).toEqual([
    'block:matter/drop',
    'block:matter/mote',
    'block:matter/idea',
  ]);
  expect(frozen).toEqual({ state: 'frozen', names: english('Ice'), steps: [] });
  expect(await waysOf('brick')).toEqual([{ state: 'fired', names: english('Brick'), steps: [] }]);
});

test('each step names the page of its own sample, with its size, and ways that meet name the same one', async () => {
  const ways = await Promise.all(world.block.materials.map((part) => waysOf(part)));
  const steps = ways.flat(2).flatMap(({ steps }) => steps);
  expect(new Set(steps.map(({ specimen }) => specimen)).size).toBe(world.block.specimens.length);
  const pages = new Map<Id, string>();
  for (const { specimen: id, page, bytes, shows } of steps) {
    const content = await opened(world.shelf, page);
    if (!('specimen' in content)) throw new Error('This is a page of something else.');
    expect(content.header.of).toBe(id);
    expect(content.specimen.entry.shows).toBe(shows);
    expect(world.shelf.bytes(page)).toBe(bytes);
    expect(pages.get(id) ?? page).toBe(page);
    pages.set(id, page);
  }
});

describe('how a material looks from outside', () => {
  test('where its first sample is a block of grains, all of them give back their light together', async () => {
    const [solid] = await waysOf('rock');
    // Three parts of white and one of black give back three quarters of the light. On a screen that is no 191 of 255.
    expect(solid?.outside?.wash).toBe('#e1e1e1');
    expect(solid?.outside?.rough).toBeCloseTo(0.75 * 0.2 + 0.25 * 0.6, 12);
    // A block of 0.01 m has room for five grains along each side, and those of the black sort are half as wide.
    expect(solid?.outside?.grains).toEqual([
      { wash: '#ffffff', rough: 0.2, size: expect.closeTo(0.002, 12), share: 0.75 },
      { wash: '#000000', rough: 0.6, size: expect.closeTo(0.001, 12), share: 0.25 },
    ]);
  });

  test('where it is a block that was cut out of something, as that block', async () => {
    const { outside } = await wayInto('water', {
      '[{ ball: { radius: 0.01 }, wash: "#8fb0c0", clear: 0.9 }]':
        '[{ ball: { radius: 0.001 }, wash: "#8fb0c0" }, { block: { box: [0.01, 0.01, 0.01], worn: 0.001 }, wash: "#9e6e5c", rough: 0.9 }]',
    });
    expect(outside).toEqual({ wash: '#9e6e5c', rough: 0.9, grains: [] });
  });

  test('where one side of that block lies in the surface, the step and the page both say so', async () => {
    const one = '[{ ball: { radius: 0.01 }, wash: "#8fb0c0", clear: 0.9 }]';
    const two =
      '[{ ball: { radius: 0.001 }, wash: "#8fb0c0" }, { block: { box: [0.01, 0.01, 0.01], worn: 0.001 }, wash: "#9e6e5c" }]';
    const drop = 'specimen: block:matter/drop\n';
    const floating = await wayInto('water', { [one]: two });
    expect(floating.steps[0]).not.toHaveProperty('isBlock');
    const others = { [one]: two, [drop]: `${drop}top: 0.005\n` };
    const world = await cooked(matterWorld(others));
    const [cut] = await waysOf('water', world);
    expect(cut?.steps[0]).toMatchObject({ top: 0.005, isBlock: true });
    // It is the second form of the first piece.
    const content = await opened(world.shelf, cut?.steps[0]?.page ?? '');
    expect('specimen' in content && content.specimen.entry.cutOut).toEqual([0, 1]);
  });

  test('where the recipe tells of that surface, as told, and the page holds how it looks', async () => {
    const drop = 'specimen: block:matter/drop\n';
    const told = 'surface: { wash: "#77705f", rough: 0.9, look: gravelly, wide: 0.002 }';
    const world = await cooked(matterWorld({ [drop]: `${drop}top: 0.005\n${told}\n` }));
    const [way] = await waysOf('water', world);
    expect(way?.outside).toEqual({ wash: '#77705f', rough: 0.9, grains: [] });
    expect(way?.steps[0]).not.toHaveProperty('isBlock');
    const content = await opened(world.shelf, way?.steps[0]?.page ?? '');
    if (!('specimen' in content)) throw new Error('This page holds a specimen.');
    const { surfaces, round = -1 } = content.specimen.entry;
    const reach = way?.steps[0]?.reach ?? 0;
    expect(surfaces[round]).toEqual({
      wash: '#77705f',
      rough: 0.9,
      clear: 0,
      glow: 0,
      look: 'gravelly',
      wide: expect.closeTo(0.002 / reach, 12),
    });
  });

  test('where it is anything else, it lies halfway between the two sides of what fills it', async () => {
    const [liquid] = await waysOf('water');
    expect(liquid?.outside).toEqual({ wash: '#bcbcbc', rough: 0.2, grains: [] });
  });

  test('the shares of the grains come to 1, whatever they come to in the recipe', async () => {
    const { outside } = await wayInto('rock', { 'share: 6': 'share: 0.07', 'share: 2': 'share: 0.03' });
    const shares = outside?.grains.map(({ share }) => share) ?? [];
    expect(shares).toEqual([expect.closeTo(0.7, 12), expect.closeTo(0.3, 12)]);
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 12);
  });
});

describe('a page of a material that is not as the recipes have it is found', () => {
  const toldWith = async (change: (ways: readonly WayDown[]) => readonly WayDown[]) => {
    const page = {
      address: { release: 'matter', holds: 'material', part: 'rock' } as const,
      entries: change(await waysOf('rock')),
    };
    return waysUntold(world.block, directoryOn(await withPage(world, page), 'matter'));
  };
  const otherSolid = (change: (way: WayDown) => WayDown) => {
    return toldWith(([solid, ...others]) => (solid ? [change(solid), ...others] : []));
  };
  const UNTOLD =
    'The page of the material "rock" does not tell the way down from its state "solid" as the recipes have it.';

  test('where nothing is wrong, nothing is said', async () => {
    expect(await toldWith((ways) => ways)).toEqual([]);
  });

  test.each<[string, (way: WayDown) => WayDown]>([
    ['a way that ends too soon', (way) => ({ ...way, steps: way.steps.slice(0, -1) })],
    ['a way that leaves out a step', (way) => ({ ...way, steps: way.steps.toSpliced(1, 1) })],
    ['a way the other way round', (way) => ({ ...way, steps: way.steps.toReversed() })],
    [
      'a diagram that passes for a picture',
      (way) => ({ ...way, steps: way.steps.map((step) => ({ ...step, shows: 'picture' })) }),
    ],
    [
      'a sample that is made up and does not say so',
      (way) => ({ ...way, steps: way.steps.map((step) => ({ ...step, sure: ['measured'] })) }),
    ],
    ['no look from outside', ({ outside: _, ...way }) => way],
    ['the name of another material', (way) => ({ ...way, names: english('Water') })],
  ])('%s', async (_, change) => {
    expect(await otherSolid(change)).toEqual([UNTOLD]);
  });

  test('a state that is left out, and one that no recipe has', async () => {
    expect(await toldWith((ways) => ways.slice(1))).toHaveLength(2);
    expect(await toldWith((ways) => [...ways, { state: 'airy', names: english('Rock'), steps: [] }])).toEqual(
      ['The page of the material "rock" tells of a state that its recipe does not have.'],
    );
  });

  test('a page of a material or of a sample that is not there', async () => {
    const [solid] = await waysOf('rock');
    const [stone] = solid?.steps ?? [];
    if (!stone) throw new Error('The rock leads to a stone.');
    const without = copyOf(world.shelf);
    without.take(stone.page);
    expect(await faultsIn(world.world, without)).toEqual([
      `The directory leads to page ${stone.page}, and there is none.`,
    ]);
    const page = { address: { release: 'matter', holds: 'material', part: 'brick' } as const, entries: [] };
    const bare = await withPage(world, page);
    expect(await faultsIn(world.world, bare)).toEqual([
      UNTOLD.replace('rock', 'brick').replace('solid', 'fired'),
    ]);
  });
});

test('samples that no page can hold stop the cook, and it tells of all of them at once', async () => {
  const wrong = matterWorld({
    'apart: 2e-5': 'apart: 9e-5',
    '{ ball: { radius: 0.01 }, wash: "#8fb0c0", clear: 0.9 }':
      '{ solid: { corners: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]] }, wash: "#8fb0c0" }',
  });
  await expect(cooked(wrong)).rejects.toThrow(
    [
      '"piece 1" of "block:matter/drop" has corners that all lie in one plane, so they hold no solid. Move one of them.',
      '"piece 1" of "block:matter/grain" is a crowd of 20 copies that lie 0.00009 m apart, and its box has no room for so many. Give a larger "box", a smaller "apart", or fewer.',
    ].join('\n\n'),
  );
});
