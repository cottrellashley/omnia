import { beforeAll, describe, expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import { GUTTER, NUMBERS_IN_TILE } from '../../contract/grids.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt, wayTo } from '../../contract/plane.ts';
import { TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, isDuring, type Stretch } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { insideYears, reachedIn } from '../../contract/years.ts';
import { blockOf } from '../../cook/block.ts';
import { type Shelf, shelfInMemory } from '../../cook/shelf.ts';
import { gatherCrew } from '../../cook/work/crew.ts';
import { rememberedBy } from '../../cook/work/record.ts';
import type { Plan } from '../../cook/years/plans.ts';
import { builtUpOn, lastsOn } from '../../cook/years/years.ts';
import { type Perhaps, shapeOf } from '../oracles/built.ts';
import { randomWholes } from '../random.ts';
import { smallWorld } from './cooked.ts';
import { opened } from './loader.ts';
import { buildsOn, houses, PLACES } from './plans.ts';

/* The map with all that is built as one shape, held against a slow and obviously right version of it. */

const GLOBE = 'block:small/globe';
const [RADIUS, GAPS] = [2e5, 25];

const block = blockOf(smallWorld());
const LASTS = lastsOn(block, GLOBE);

/** The map of some plans, with its pages on a shelf. */
interface Drawn {
  readonly middle: Pair;
  readonly plans: readonly Plan[];
  readonly finest: number;
  readonly entries: readonly TileEntry[];
  readonly shelf: Shelf;
}

async function drawnOf(middle: Pair, plans: readonly Plan[]): Promise<Drawn> {
  const shelf = shelfInMemory();
  const memory = rememberedBy(gatherCrew(1), shelf, undefined);
  const builds = buildsOn(GLOBE, [{ sheets: [{ middle, plans }] }], { radius: RADIUS, gaps: GAPS });
  const map = await builtUpOn(block, GLOBE, builds, memory);
  if (!map) throw new Error('Nothing is built here.');
  return {
    middle,
    plans,
    finest: map.outside.finest,
    entries: map.pages.flatMap(({ entries }) => entries),
    shelf,
  };
}

/** Which numbers of the grid of a tile lie inside at a date, or nothing where the directory names no page. */
async function shownIn({ cuts }: TileEntry, shelf: Shelf, date: ExactDate): Promise<Uint8Array | undefined> {
  const cut =
    cuts[
      notchAt(
        cuts.map(({ from }) => from),
        date,
      )
    ];
  if (!cut) throw new Error('Nothing serves this date.');
  if (!('page' in cut)) return undefined;
  const content = await opened(shelf, cut.page);
  if (!('years' in content)) throw new Error('This page holds no years.');
  const { header, years } = content;
  const reached = reachedIn(header.dates, date);
  const shown = new Uint8Array(NUMBERS_IN_TILE);
  for (let at = 0; at < shown.length; at += 1) {
    const inside = insideYears(years.from[at] as number, years.until[at] as number, reached);
    if (inside > 0) shown[at] = 1;
  }
  return shown;
}

/** What the slow version says of all the numbers of the grid of a tile at a date, or nothing where no plan is near. */
function truthIn({ middle, plans, finest }: Drawn, date: ExactDate): (tile: Tile) => Perhaps[] | undefined {
  const compass = compassAt(middle);
  const standing = plans.filter((plan) => isDuring(date, plan));
  const onBall = standing.map(({ outline }) => outline.map((corner) => wayTo(compass, corner, RADIUS)));
  const { isAside, isCovered } = shapeOf(onBall, { radius: RADIUS, gaps: GAPS, finest });
  const across = TILE_PIXELS + 2 * GUTTER;
  return (tile) => {
    if (isAside(tile)) return undefined;
    const { face, level, x, y } = tile;
    return Array.from({ length: NUMBERS_IN_TILE }, (_, at) => {
      const column = x * TILE_PIXELS + (at % across) - GUTTER;
      // The rows of a grid run from the top, and the pixels of a face are counted from the bottom.
      const row = (y + 1) * TILE_PIXELS - 1 + GUTTER - Math.floor(at / across);
      return isCovered(face, level, column, row);
    });
  };
}

/** How a tile compares with the slow version of it. */
interface Compared {
  readonly tile: Tile;
  readonly wrong: number;
  /** What the slow version leaves open. */
  readonly open: number;
  readonly covered: number;
}

async function comparedAt(drawn: Drawn, date: ExactDate): Promise<Compared[]> {
  const truthOf = truthIn(drawn, date);
  return Promise.all(
    drawn.entries.map(async (entry): Promise<Compared> => {
      const [shown, truth] = [await shownIn(entry, drawn.shelf, date), truthOf(entry.tile)];
      let [wrong, open, covered] = [0, 0, 0];
      for (let at = 0; (shown || truth) && at < NUMBERS_IN_TILE; at += 1) {
        const isCovered = truth ? truth[at] : false;
        if (isCovered === undefined) open += 1;
        else if (isCovered !== (shown?.[at] === 1)) wrong += 1;
        if (isCovered) covered += 1;
      }
      return { tile: entry.tile, wrong, open, covered };
    }),
  );
}

const sumOf = (all: readonly Compared[], count: 'wrong' | 'open' | 'covered') => {
  return all.reduce((sum, one) => sum + one[count], 0);
};

/** The middle of a face is where the town with its years lies, further down. */
const HARD = ['the edge between two faces', 'a corner of three faces', 'a pole'] as const;

describe.each(HARD)('a town on %s that never changes', (where) => {
  const plans = houses(randomWholes(133n), { many: 90, across: 1400, size: [8, 70] }, () => LASTS);
  let drawn: Drawn;
  beforeAll(async () => {
    drawn = await drawnOf(PLACES[where], plans);
  });

  test('is told on every level as the slow version has it, in the gutters as well', async () => {
    const all = await comparedAt(drawn, LASTS.from);
    expect(sumOf(all, 'wrong')).toBe(0);
    expect(sumOf(all, 'covered')).toBeGreaterThan(5000);
    expect(sumOf(all, 'open')).toBeLessThan(sumOf(all, 'covered') / 50);
    const levels = new Set(all.filter(({ covered }) => covered > 0).map(({ tile }) => tile.level));
    expect(levels.size).toBeGreaterThan(6);
  });

  test('has one page for each tile, and one date in it', async () => {
    for (const { cuts, end } of drawn.entries) {
      expect(cuts).toHaveLength(1);
      expect(cuts[0]?.from).toEqual(LASTS.from);
      expect(end).toEqual(LASTS.to);
      const [cut] = cuts;
      if (!cut || !('page' in cut)) continue;
      const { header } = await opened(drawn.shelf, cut.page);
      expect(header).toMatchObject({ holds: 'years', of: GLOBE, part: 'built up', layer: 'town' });
      expect((header as { dates: readonly ExactDate[] }).dates).toEqual([LASTS.from]);
    }
  });
});

const AN_INSTANT_BACK = { days: 0, nanoseconds: -1 };
const justBefore = (date: ExactDate) => addSpan(date, AN_INSTANT_BACK);

describe.each(['the middle of a face', 'a corner of three faces'] as const)(
  'the years of a town on %s',
  (where) => {
    const random = randomWholes(134n);
    const dayOf = (day: number): ExactDate => ({ day, nanoseconds: random(0, 86_400) * 1e9 });
    /** What burned that day, on the 300 years that the town takes to grow. */
    const fire = { day: -60_000, nanoseconds: 3_600e9 };
    const years = (at: number): Stretch => {
      const from = dayOf(random(-110_000, -1_000));
      const isOldAndBurns = at % 3 === 0 && compareDates(from, fire) < 0;
      if (isOldAndBurns) return { from, to: fire };
      const to = dayOf(from.day + random(300, 90_000));
      return { from, to: compareDates(to, LASTS.to) < 0 ? to : LASTS.to };
    };
    const first = houses(random, { many: 260, across: 1400, size: [8, 70] }, years);
    /** Where a house was gone, another went up on the same ground, some of them within the year. */
    const again = first.flatMap(({ outline, to }): Plan[] => {
      const from = addSpan(to, { days: random(20, 9_000), nanoseconds: 0 });
      return compareDates(from, LASTS.to) < 0 ? [{ outline, from, to: LASTS.to }] : [];
    });
    let drawn: Drawn;
    beforeAll(async () => {
      drawn = await drawnOf(PLACES[where], [...first, ...again]);
    });

    /** So many pixels may be shown wrongly for one reason, while so many are covered. */
    const mayDiffer = (covered: number) => Math.min(covered / 8, 2 * Math.sqrt(covered));

    test('are told at any date, but for a few pixels', async () => {
      let wrong = 0;
      for (let round = 0; round < 2; round += 1) {
        const all = await comparedAt(drawn, dayOf(random(-100_000, 300)));
        for (const { wrong, open, covered } of all) {
          // What is open can still be covered.
          expect(wrong).toBeLessThanOrEqual(2 * mayDiffer(covered + open));
        }
        wrong += sumOf(all, 'wrong') / sumOf(all, 'covered');
      }
      expect(wrong / 2).toBeGreaterThan(0);
      expect(wrong / 2).toBeLessThan(0.05);
    });

    test('bring a fire on its day, and not before', async () => {
      const [before, after] = [await comparedAt(drawn, justBefore(fire)), await comparedAt(drawn, fire)];
      for (const { wrong, open, covered } of [...before, ...after]) {
        expect(wrong).toBeLessThanOrEqual(mayDiffer(covered + open));
      }
      expect(sumOf(after, 'covered')).toBeLessThan(0.8 * sumOf(before, 'covered'));
    });
  },
);
