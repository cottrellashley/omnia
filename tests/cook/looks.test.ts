import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { LOOK_PIXELS } from '../../contract/grids.ts';
import type { EarlierLooks } from '../../contract/looks.ts';
import type { Child } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { withKeys } from '../../cook/map/draw.ts';
import { type MapToCut, mapsToCut } from '../../cook/map/sheets.ts';
import { looksOutOfOrder } from '../../cook/outside/children.ts';
import { looksOf, looksTooLarge, pageOfLooks } from '../../cook/outside/looks.ts';
import { faultsIn } from '../../cook/prove.ts';
import { shelfInMemory } from '../../cook/shelf.ts';
import { type Crew, gatherCrew } from '../../cook/work/crew.ts';
import { rememberedBy } from '../../cook/work/record.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { dateIn, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { type Cooked, cooked, copyOf, entriesAt, fileOf } from './cooked.ts';
import { holdToRecipe } from './held.ts';
import { lookAt, opened } from './loader.ts';
import { randomDate } from './places.ts';
import { drifting } from './restless.ts';
import { type Sheet, sheetsIn } from './truth.ts';

type LayerKey = MapOnGlobe['layers'][number]['keys'][number];

const of = 'block:small/globe';

describe('a globe that changes all over on more dates than the page of its parent has room for', () => {
  const world = drifting(120);
  const sheets = sheetsIn(world);
  let crew: Crew;
  let whole: Cooked;
  let child: Child;
  let earlier: EarlierLooks;
  beforeAll(async () => {
    crew = gatherCrew();
    whole = await cooked(world, crew);
    child = (await childIn(whole)) as Child;
    const [told, ...others] = child.earlier ?? [];
    if (!told || others.length > 0) throw new Error('The one map of the globe has pages of its own.');
    earlier = told;
  });
  afterAll(() => crew.dismiss());

  test('is cooked, and nothing is wrong with it', async () => {
    expect(await faultsIn(world, whole.shelf)).toEqual([]);
  });

  test('keeps every page of its looks within the limit, and that of its parent as well', async () => {
    const { looks, firstPage } = limits.line;
    const pages = earlier.levels.flat().map(({ page }) => fileOf(whole.shelf, page).length);
    expect(Math.max(...pages)).toBeLessThanOrEqual(looks.atMostKiB * 1024);
    const [first] = await entriesAt(whole.directory, { holds: 'thing', of });
    const inside = fileOf(whole.shelf, first?.way.at(-2)?.inside ?? '');
    expect(inside.length).toBeLessThan((firstPage.atMostKiB * 1024) / 3);
  });

  test('has about half as many pages at each further level in time, and one at the last', () => {
    const counts = earlier.levels.map(({ length }) => length);
    expect(counts[0]).toBeGreaterThan(8);
    expect(counts.at(-1)).toBe(1);
    for (const [at, count] of counts.entries()) {
      if (at > 0) expect(count).toBeLessThanOrEqual(Math.ceil((counts[at - 1] as number) * 0.7));
    }
  });

  test('shows from afar on every date what its recipe draws', async () => {
    const random = randomWholes(59n);
    const { until, levels } = earlier;
    // Where one page ends and the next begins, and on the ticks beside that.
    const edges = [until, ...(levels[0] ?? []).map(({ from }) => from)].flatMap((date) => {
      return [-1n, 0n, 1n].map((tick) => dateIn(inOne(date) + tick));
    });
    const start = inOne((sheets[0] as Sheet).lasts.from);
    for (const sheet of sheets) {
      const others = Array.from({ length: 100 }, () => randomDate(random, sheet));
      for (const date of [...edges.filter((date) => inOne(date) >= start), ...others]) {
        const face = random(0, 6);
        const look = await lookAt(whole, sheet, face, date);
        const tile = { face, level: 0, x: 0, y: 0 };
        holdToRecipe(random, sheet, date, { tile, pixels: LOOK_PIXELS, ...look }, 3);
      }
    }
  });

  test('shows at a further level in time a key that is true on its own date, and no later one', async () => {
    const random = randomWholes(61n);
    const last = inOne(earlier.until) - 1n;
    for (let round = 0; round < 100; round += 1) {
      const sheet = sheets[random(0, sheets.length)] as Sheet;
      const [face, halved] = [random(0, 6), random(1, earlier.levels.length)];
      const start = inOne(sheet.lasts.from);
      const date = dateIn(start + ((last - start) * BigInt(random(0, 1000))) / 1000n);
      const { shown } = await lookAt(whole, sheet, face, date, halved);
      const { from } = shown.cut;
      expect(inOne(from)).toBeLessThanOrEqual(inOne(date));
      expect('grid' in shown.cut || 'nothing' in shown.cut).toBe(true);
      const own = await lookAt(whole, sheet, face, from, halved);
      const tile = { face, level: 0, x: 0, y: 0 };
      holdToRecipe(random, sheet, from, { tile, pixels: LOOK_PIXELS, ...own }, 3);
    }
  });

  test('a page that begins late, that is out of order or that does not end where the parent begins is found', () => {
    const maps = mapsToCut(whole.block);
    const said = (levels: EarlierLooks['levels'], until = earlier.until) => {
      return looksOutOfOrder([{ ...child, earlier: [{ ...earlier, until, levels }] }], maps);
    };
    const [first = [], ...further] = earlier.levels;
    expect(said(earlier.levels)).toEqual([]);
    const wrong = [
      said([first.slice(1), ...further]),
      said([first.toReversed(), ...further]),
      said([[], ...further]),
      said(earlier.levels.slice(0, -1)),
      said(earlier.levels, first[0]?.from),
    ];
    for (const faults of wrong) {
      expect(faults).toEqual([
        'The pages with the coarse look of the map "ground" of "block:small/globe" leave out some of its dates.',
      ]);
    }
  });

  test('a page of looks that is not there is found', async () => {
    const shelf = copyOf(whole.shelf);
    const page = earlier.levels[0]?.[2]?.page as PageName;
    shelf.take(page);
    expect(await faultsIn(world, shelf)).toEqual([`The directory leads to page ${page}, and there is none.`]);
  });

  test('one more date is cooked from what was there, and gives what a cook gives that knows nothing of it', async () => {
    const more = drifting(121);
    const [partly, clean] = [await cooked(more, crew, whole), await cooked(more, crew)];
    expect([...partly.shelf.names()].sort()).toEqual([...clean.shelf.names()].sort());
    expect(partly.record).toEqual(clean.record);
  });
});

/** What the page of the parent holds of the globe. */
async function childIn({ directory, shelf }: Cooked): Promise<Child | undefined> {
  const [entry] = await entriesAt(directory, { holds: 'thing', of });
  const page = await opened(shelf, entry?.way.at(-2)?.inside ?? '');
  return 'children' in page ? page.children.find(({ outside }) => outside.id === of) : undefined;
}

test('a map that ended before the present is told on pages of its own up to its end, and the page of the parent leaves it out', async () => {
  const end: ExactDate = { day: 0, nanoseconds: 0 };
  const world = drifting(12);
  const parts = world.parts.map((part) => {
    const life = world.things.find(({ id }) => id === part.of)?.life;
    if (part.kind !== 'map on a globe' || !life) return part;
    return { ...part, life: { ...life, end: { date: end, doubt: { days: 0, nanoseconds: 0 } } } };
  });
  const past: World = { ...world, parts };
  const [today, over] = [await cooked(world), await cooked(past)];
  expect((await childIn(today))?.looks.length).toBeGreaterThan(0);
  const child = await childIn(over);
  expect(child?.looks).toEqual([]);
  expect(child?.earlier?.map(({ until }) => until)).toEqual([end]);
  expect(await faultsIn(past, over.shelf)).toEqual([]);
  const random = randomWholes(73n);
  for (const sheet of sheetsIn(past)) {
    for (let look = 0; look < 12; look += 1) {
      const [face, date] = [random(0, 6), randomDate(random, sheet)];
      const tile = { face, level: 0, x: 0, y: 0 };
      const shown = await lookAt(over, sheet, face, date);
      holdToRecipe(random, sheet, date, { tile, pixels: LOOK_PIXELS, ...shown }, 3);
    }
  }
});

test('a page of looks takes no more room in memory than it may, however plain and small all is that it shows', async () => {
  const world = drifting(400);
  const parts = world.parts.map((part) => {
    if (part.kind !== 'map on a globe') return part;
    return { ...part, layers: part.layers.map((layer) => ({ ...layer, keys: layer.keys.map(withSpecks) })) };
  });
  const block = blockOf({ ...world, parts });
  const crew = gatherCrew(1);
  const memory = rememberedBy(crew, shelfInMemory(), undefined);
  const [map] = mapsToCut(block);
  const { earlier } = looksOf(await withKeys(map as MapToCut, memory));
  await crew.dismiss();
  const sizes = earlier?.levels.flat().map(({ grids }) => {
    return grids.reduce((sum, { byteLength }) => sum + byteLength, 0);
  });
  // The grids are so plain that the first pages are full of them, and not of what they take over the line.
  expect(Math.max(...(sizes ?? []))).toBeGreaterThan(240 * 1024);
  expect(Math.max(...(sizes ?? []))).toBeLessThanOrEqual(256 * 1024);
});

/** A key with a speck of one degree in place of each outline on the four faces round the equator. */
function withSpecks(key: LayerKey): LayerKey {
  const shapes = key.shapes.slice(0, 4).map(({ outline }) => {
    const [[east, north]] = outline as [Pair];
    return { outline: [[east, north] as const, [east + 1, north] as const, [east, north + 1] as const] };
  });
  return { ...key, shapes };
}

test('a page with the look on one date that is too large is refused, and says what to do', async () => {
  const from: ExactDate = { day: 0, nanoseconds: 0 };
  const map = { of: 'block:small/globe', name: 'ground' };
  const random = randomWholes(67n);
  const grids = Array.from({ length: 30 }, () => Uint8Array.from({ length: 5184 }, () => random(0, 256)));
  const large = await pageOfLooks(map, { entries: [], grids });
  expect(looksTooLarge(map, from, await pageOfLooks(map, { entries: [], grids: [] }), undefined)).toBe(
    undefined,
  );
  expect(looksTooLarge(map, from, large, undefined)?.split('\n')).toEqual([
    expect.stringMatching(
      /^The coarse look of the map "ground" of "block:small\/globe" takes 15\d\.\d KiB on .*, and one page of it may take no more than 128 KiB\.$/,
    ),
    'Let fewer plates carry its layers. Or put some of the layers into a map of their own.',
  ]);
});
