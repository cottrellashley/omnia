import { beforeAll, describe, expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import { tileOver } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt, wayTo } from '../../contract/plane.ts';
import { addSpan, compareDates, type ExactDate, type Stretch } from '../../contract/time/dates.ts';
import { BUILT_UP } from '../../contract/years.ts';
import { blockOf } from '../../cook/block.ts';
import type { InRelease } from '../../cook/directory/reader.ts';
import { tilePagesOf } from '../../cook/directory/tiles.ts';
import { wordOf } from '../../cook/map/entries.ts';
import { faultsIn } from '../../cook/prove.ts';
import { shelfInMemory } from '../../cook/shelf.ts';
import { type Crew, gatherCrew } from '../../cook/work/crew.ts';
import { rememberedBy } from '../../cook/work/record.ts';
import { builtOn, type Plan } from '../../cook/years/plans.ts';
import { builtUpTold } from '../../cook/years/walk.ts';
import { builtUpOn, lastsOn, shapesOn } from '../../cook/years/years.ts';
import { shapeOf } from '../oracles/built.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type Cooked, cooked, entriesAt, smallWorld, withPage } from './cooked.ts';
import { buildsOn, houses } from './plans.ts';

/* The map with all that is built as one shape, in a world that is cooked whole and proved. */

const GLOBE: Id = 'block:small/globe';
const MIDDLE: Pair = [12, 12];
const BALL = { radius: 1e6, gaps: 40 };
const NOTHING_ELSE = { look: 'town', plate: 'none' } as const;

const world = smallWorld();
const LASTS = lastsOn(blockOf(world), GLOBE);

/** A town of so many houses. Each stands for some of the last 400 years. */
function townOf(many: number, seed: bigint, across = 1200): Plan[] {
  const random = randomWholes(seed);
  return houses(random, { many, across, size: [10, 60] }, (): Stretch => {
    const from: ExactDate = { day: random(-146_000, 0), nanoseconds: random(0, 86_400) * 1e9 };
    const to = addSpan(from, { days: random(400, 60_000), nanoseconds: 0 });
    return { from, to: compareDates(to, LASTS.to) < 0 ? to : LASTS.to };
  });
}

describe('a world with a town on it', { timeout: 60_000 }, () => {
  const plans = townOf(80, 140n);
  const builds = buildsOn(GLOBE, [{ sheets: [{ middle: MIDDLE, plans }] }], BALL);
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world, undefined, undefined, undefined, builds);
  });

  /** The address of the page that speaks of a tile of the finest level with something on it, and what it says. */
  async function finestPage() {
    const map = await builtUpTold(whole.directory, GLOBE);
    if (!map) throw new Error('No outside names this map.');
    const pages = await tilePagesOf(whole.directory, { of: GLOBE, name: map.name, finest: map.finest });
    const entry = pages
      .flatMap(({ entries = [] }) => entries)
      .find(({ tile, cuts }) => tile.level === map.finest && cuts.some((cut) => 'page' in cut));
    if (!entry) throw new Error('No tile of the finest level has a page.');
    const address: InRelease<'tiles'> = {
      holds: 'tiles',
      of: GLOBE,
      part: BUILT_UP,
      tile: tileOver(entry.tile),
    };
    return { entry, address, entries: await entriesAt(whole.directory, address) };
  }

  /** What the proof says where that page says something else of the tile. */
  async function faultsWhere(change: (entry: TileEntry) => TileEntry): Promise<string[]> {
    const { entry, address, entries } = await finestPage();
    const changed = entries.map((one) => (one === entry ? change(one) : one));
    const shelf = await withPage(whole, {
      address: { ...address, release: world.release.name },
      entries: changed,
    });
    return faultsIn(world, shelf, undefined, builds);
  }

  test('is proved, and has its map in the outside of its globe', async () => {
    expect(await faultsIn(world, whole.shelf, undefined, builds)).toEqual([]);
    const map = await builtUpTold(whole.directory, GLOBE);
    expect(map).toMatchObject({ name: BUILT_UP, detail: 40, finest: 10, plates: [] });
    expect(map?.layers).toHaveLength(1);
    expect(map?.layers[0]).toMatchObject({ name: 'town', look: 'town', change: 'comes and goes' });
  });

  test('is not proved where the outside of its globe forgets the map', async () => {
    const { shelf } = await cooked(world);
    expect(await faultsIn(world, shelf, undefined, builds)).toEqual([
      `The outside of "${GLOBE}" does not name the map "built up", and buildings on it show as one shape.`,
    ]);
  });

  test('is not proved where a tile names no page for a house that stands in it', async () => {
    const faults = await faultsWhere((entry) => ({ ...entry, cuts: [{ from: LASTS.from, nothing: true }] }));
    expect(faults.join('\n')).toMatch(
      /The map "built up" of "block:small\/globe" names no page for \d+ buildings where they stand\.\n {2}The first of them stands from .+ on\./,
    );
  });

  test('is not proved where a tile is not told of on all dates', async () => {
    const faults = await faultsWhere((entry) => ({ ...entry, cuts: entry.cuts.slice(1) }));
    expect(faults).toContain(
      'The map "built up" of "block:small/globe" does not tell of 1 tiles on all of its dates.',
    );
  });

  test('is not proved where a page is too heavy for the line', async () => {
    const faults = await faultsWhere((entry) => ({
      ...entry,
      cuts: entry.cuts.map((cut) => ('page' in cut ? { ...cut, bytes: 30_000 } : cut)),
    }));
    expect(faults.join('\n')).toContain('A tile of the map "built up" of "block:small/globe" takes 30.0 KB');
    expect(faults.join('\n')).toContain('Give what is built up there wider gaps.');
  });

  test('is drawn once, and never again while it stays as it is', async () => {
    const asked: string[] = [];
    const alone = gatherCrew(1);
    const crew: Crew = {
      work(name, given) {
        asked.push(name);
        return alone.work(name, given);
      },
      dismiss: () => alone.dismiss(),
    };
    const again = await cooked(world, crew, whole, undefined, builds);
    expect(asked).toEqual([]);
    expect(again.record).toEqual(whole.record);
    expect([...again.shelf.names()].sort()).toEqual([...whole.shelf.names()].sort());
  });
});

test('one house more changes the pages of the tiles that it touches, and no others', async () => {
  const block = blockOf(world);
  const town = townOf(500, 141n, 5000);
  const more: Plan = {
    outline: [
      [310, 300],
      [340, 300],
      [340, 330],
      [310, 330],
    ],
    from: { day: -30_000, nanoseconds: 0 },
    to: LASTS.to,
  };
  const entriesOf = async (plans: readonly Plan[]) => {
    const memory = rememberedBy(gatherCrew(1), shelfInMemory(), undefined);
    const builds = buildsOn(GLOBE, [{ sheets: [{ middle: MIDDLE, plans }] }], BALL);
    const map = await builtUpOn(block, GLOBE, builds, memory);
    return new Map(map?.pages.flatMap(({ entries }) => entries).map((entry) => [wordOf(entry.tile), entry]));
  };
  const [before, after] = [await entriesOf(town), await entriesOf([...town, more])];
  const compass = compassAt(MIDDLE);
  const alone = shapeOf([more.outline.map((corner) => wayTo(compass, corner, BALL.radius))], {
    ...BALL,
    finest: 10,
  });
  let [changed, same] = [0, 0];
  for (const [word, { tile, cuts }] of after) {
    if (JSON.stringify(before.get(word)?.cuts) === JSON.stringify(cuts)) {
      same += cuts.some((cut) => 'page' in cut) ? 1 : 0;
      continue;
    }
    changed += 1;
    expect(alone.isAside(tile)).toBe(false);
  }
  // On the coarser levels the house is smaller than half a pixel.
  expect(changed).toBeGreaterThan(0);
  expect(same).toBeGreaterThan(changed);
});

describe('what the recipes have built', () => {
  test('is every building of a ground that says so, each for the years that it stands', () => {
    const block = blockOf(tinyWorld('two'));
    const all = block.things.flatMap((of) => builtOn(block, of).map(({ value }) => value));
    expect(all).toHaveLength(1);
    const [{ sheets, ...shape }] = all as [(typeof all)[number]];
    expect(shape).toMatchObject({ look: 'town', gaps: 24 });
    const [ground] = block.things.flatMap((of) => block.ground(of) ?? []);
    const { present } = block.release;
    const lives =
      ground?.buildings.map(({ life }) => life ?? ground.life ?? block.thing(ground.of).life) ?? [];
    expect(sheets).toHaveLength(1);
    expect(sheets[0]?.plans.map(({ outline }) => outline)).toEqual(
      ground?.buildings.map(({ outline }) => outline),
    );
    expect(sheets[0]?.plans.map(({ from }) => from)).toEqual(lives.map(({ start }) => start.date));
    for (const [at, { to }] of (sheets[0]?.plans ?? []).entries()) {
      const end = lives[at]?.end?.date;
      if (end) expect(to).toEqual(end);
      else expect(compareDates(to, present)).toBeGreaterThan(0);
    }
  });

  test('has a layer for each look, and the width of its gaps in the name where one look has two', () => {
    const plans = townOf(3, 142n);
    const sheets = [{ middle: MIDDLE, plans }];
    const layersOf = (shapes: Parameters<typeof buildsOn>[1]) => {
      const shown = shapesOn(blockOf(world), GLOBE, buildsOn(GLOBE, shapes, BALL));
      return shown.map(({ layer, plate }) => [layer, plate]);
    };
    expect(layersOf([{ ...NOTHING_ELSE, sheets }])).toEqual([['town', undefined]]);
    expect(layersOf([{ sheets }, { look: 'camp', sheets, plate: 'east' }])).toEqual([
      ['town', undefined],
      ['camp', 'east'],
    ]);
    expect(layersOf([{ sheets }, { gaps: 90, sheets }])).toEqual([
      ['town 40 m', undefined],
      ['town 90 m', undefined],
    ]);
    expect(layersOf([{ sheets: [{ middle: MIDDLE, plans: [] }] }])).toEqual([]);
  });
});
