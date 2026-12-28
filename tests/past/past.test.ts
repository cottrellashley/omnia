import { describe, expect, test } from 'vitest';
import { Cells } from '../../tools/past/cells.ts';
import type { Box, Building, Point, Ring } from '../../tools/past/facts.ts';
import { Past } from '../../tools/past/past.ts';
import type { Gone } from '../../tools/past/plots.ts';
import { habits, PARK, region, square, ways } from './made-up.ts';

const past = new Past(region, habits, ways, (cells) => new Uint8Array(cells.count).fill(1));
const { dates } = past.rules;

const SQUARES: readonly Box[] = [
  [-1000, -1000, 100, 100],
  [100, -1000, 1200, 100],
  [-1000, 100, 100, 1200],
  [100, 100, 1200, 1200],
];
const found = SQUARES.map((own) => past.in(own, square));
const gone = found.flatMap((one) => one.gone);
const years = found[0]?.years ?? [];

/** The four corners of a house that is gone. */
function cornersOf({ at: [x, y], way: [east, north], width, depth }: Gone): Ring {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([across, up]): Point => {
    const [u, v] = [((across as number) * width) / 2, ((up as number) * depth) / 2];
    return [x + east * u - north * v, y + north * u + east * v];
  });
}

const standing = (year: number) => gone.filter(({ from, to }) => from <= year && year < to);
const isIn = ([west, south, east, north]: Box, [x, y]: Point) =>
  x > west && x < east && y > south && y < north;

describe('the past of a region', () => {
  test('the town grows, and most of what stood once is gone', () => {
    expect(gone.length).toBeGreaterThan(1500);
    const counts = [1645, 1700, 1800, 1900].map((year) => standing(year).length);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(new Set(counts).size).toBe(counts.length);
  });

  test('everything is there for some years, and nothing before the first town', () => {
    for (const { from, to } of [...gone, ...past.streets, ...past.piers]) {
      expect(to).toBeGreaterThan(from);
      expect(from).toBeGreaterThan(1630);
    }
  });

  test('the squares can be worked out in any order, and each by itself', () => {
    const again = new Past(region, habits, ways, (cells) => new Uint8Array(cells.count).fill(1));
    for (const [at, own] of [...SQUARES.entries()].reverse()) {
      expect(again.in(own, square)).toEqual(found[at]);
    }
  });

  test('no house stands in the water, or on ground that was still water', () => {
    for (const house of gone) {
      for (const [x, y] of [...cornersOf(house), house.at]) {
        expect(dates.isWetToday(x, y), house.id).toBe(false);
      }
      expect(dates.groundAt(...house.at), house.id).toBeLessThan(house.from);
    }
  });

  test('no two houses stand on one spot at one time', () => {
    const cells = new Cells(region.box, 1);
    for (const year of [1690, 1775, 1777, 1800, 1850, 1880, 1920, 1949]) {
      const taken = new Uint8Array(cells.count);
      let twice = 0;
      const put = (ring: Ring) =>
        cells.inside({ ring }, (cell) => {
          if (taken[cell]) twice += 1;
          taken[cell] = 1;
        });
      for (const [at, { ring }] of square.buildings.entries()) if ((years[at] as number) <= year) put(ring);
      const own = twice;
      for (const house of standing(year)) put(cornersOf(house));
      expect(twice - own, `in ${year}`).toBeLessThan(taken.reduce((sum, one) => sum + one, 0) / 100);
    }
  });
});

describe('rows of houses', () => {
  const rows = gone.filter(({ sort }) => habits.houses[sort]?.name === 'row house');

  test('a builder put up some houses at once, wall to wall, and they are told as one', () => {
    const plots = rows.map(({ width }) => width / habits.plot.width);
    for (const many of plots) expect(many).toBeCloseTo(Math.round(many), 6);
    expect(Math.max(...plots)).toBeLessThanOrEqual(6);
    expect(plots.filter((many) => many > 1.5).length / plots.length).toBeGreaterThan(0.4);
  });

  test('a house that stands by itself is as wide as somebody built such houses', () => {
    const cottages = gone.filter(({ sort }) => habits.houses[sort]?.name === 'cottage');
    for (const { width } of cottages) {
      expect(width).toBeGreaterThanOrEqual(6);
      expect(width).toBeLessThanOrEqual(7.6);
    }
  });
});

describe('what stands today', () => {
  test('all of it stands today, and a year that is known is kept', () => {
    for (const [at, { id, height, built }] of square.buildings.entries()) {
      const year = years[at] as number;
      expect(year).toBeLessThan(region.today);
      if (id === 'known') expect(year).toBeGreaterThanOrEqual((built as readonly [number, number])[0]);
      else expect(year).toBeGreaterThanOrEqual(habits.oldest);
      if (height > 50) expect(year, id).toBeGreaterThanOrEqual(1910);
    }
  });

  test('neighbours that are alike were put up in one go', () => {
    const yearOf = new Map(square.buildings.map(({ id }, at) => [id, years[at] as number]));
    const pairs = square.buildings.flatMap(({ id, ring, height }) => {
      const [x, y] = ring[0] as Point;
      const next = square.buildings.find((one) => one.id === `house/${x + 24}/${y - 8}`);
      return next && next.height === height ? [[yearOf.get(id), yearOf.get(next.id)] as const] : [];
    });
    expect(pairs.length).toBeGreaterThan(200);
    expect(pairs.filter(([one, other]) => one === other).length / pairs.length).toBeGreaterThan(0.4);
  });

  test('a year that is known holds for the neighbours that are alike', () => {
    const { id, ring } = square.buildings.find(
      ({ height, id }) => height === 12 && id.endsWith('/90'),
    ) as Building;
    const told = square.buildings.map((one) =>
      one.id === id ? { ...one, built: [1931, 1932] as const } : one,
    );
    const { years } = past.in(SQUARES[0] as Box, { buildings: told });
    const [x, y] = ring[0] as Point;
    const isBeside = ([u, v]: Point) => v === y && Math.abs(u - x) < 30;
    const beside = told.flatMap(({ ring, height }, at) =>
      height === 12 && isBeside(ring[0] as Point) ? [years[at] as number] : [],
    );
    expect(beside.length).toBeGreaterThan(1);
    for (const year of beside) {
      expect(year).toBe(beside[0]);
      expect(year).toBeGreaterThanOrEqual(1931);
      expect(year).toBeLessThanOrEqual(1932);
    }
  });

  test('the later it came, the likelier something stood on its ground before', () => {
    const had = (least: number, most: number) => {
      const all = square.buildings.flatMap(({ ring }, at) => {
        const [[west, south], , [east, north]] = ring as readonly [Point, Point, Point];
        const middle: Point = [(west + east) / 2, (south + north) / 2];
        const waited = (years[at] as number) - dates.settledAt(...middle);
        if (waited < least || waited >= most) return [];
        return [gone.some(({ at }) => isIn([west - 4, south - 6, east + 4, north + 6], at))];
      });
      expect(all.length).toBeGreaterThan(20);
      return all.filter(Boolean).length / all.length;
    };
    expect(had(0, 25)).toBeLessThan(0.45);
    expect(had(90, 400)).toBeGreaterThan(0.8);
  });

  test('a large block is younger than the streets that ran through it', () => {
    const through = past.streets.filter(({ id }) => id.startsWith('gone/'));
    expect(through.length).toBeGreaterThan(1);
    const block = years[square.buildings.findIndex(({ id }) => id === 'block')] as number;
    for (const { to } of through) {
      expect(to).toBeGreaterThan(1935);
      expect(to).toBeLessThanOrEqual(1965);
      expect(block).toBeGreaterThanOrEqual(to);
    }
  });
});

describe('what is known wins over what is worked out', () => {
  test('the town holds as many hectares as somebody measured', () => {
    const { cells, land, settled } = dates.reach;
    for (const [year, hectares] of [
      [1700, 8],
      [1800, 50],
      [1900, 170],
    ] as const) {
      let count = 0;
      for (let cell = 0; cell < cells.count; cell += 1) {
        if (land[cell] !== 0 && (settled[cell] as number) <= year) count += 1;
      }
      expect((count * cells.step * cells.step) / 10_000, `in ${year}`).toBeCloseTo(hectares, 0);
    }
  });

  test('a town begins at its own founding, however far the first one has come', () => {
    expect(dates.settledAt(800, 800)).toBeGreaterThanOrEqual(1755);
    expect(dates.settledAt(800, 800)).toBeLessThan(1800);
    expect(dates.settledAt(-500, 0)).toBeLessThan(1665);
    expect(dates.settledAt(800, 0)).toBeGreaterThan(dates.settledAt(800, 800));
  });

  test('a fire takes its share, and only what stood inside its line', () => {
    const ring: Box = [-600, -270, -300, -10];
    const before = standing(1776.6).filter(({ at }) => isIn(ring, at));
    const burnt = before.filter(({ to }) => to === 1776.7);
    expect(before.length).toBeGreaterThan(40);
    expect(burnt.length / before.length).toBeGreaterThan(0.65);
    expect(burnt.length / before.length).toBeLessThan(0.95);
    expect(gone.filter(({ at, to }) => to === 1776.7 && !isIn([-608, -278, -292, -2], at))).toEqual([]);
  });

  test('where all was cleared nothing stands until the ground is built on again', () => {
    const ring: Box = [-95, -395, 295, -205];
    expect(standing(1954).filter(({ at }) => isIn(ring, at)).length).toBeGreaterThan(0);
    expect(standing(1960).filter(({ at }) => isIn(ring, at))).toEqual([]);
    for (const [at, building] of square.buildings.entries()) {
      if (isIn(ring, building.ring[0] as Point)) expect(years[at] as number).toBeGreaterThanOrEqual(1975);
    }
    const closed = past.streets.flatMap((street) => (street.closed ? [street.closed] : []));
    expect(closed.length).toBeGreaterThan(0);
    for (const years of closed) expect(years).toEqual([1955, 1980]);
  });

  test('where a known building stood nothing is made up in its years', () => {
    const inside = gone.filter(({ at }) => isIn([-430, 6, -380, 40], at));
    for (const { from, to } of inside) expect(to <= 1720 || from >= 1850).toBe(true);
    expect(inside.length).toBeGreaterThan(0);
  });

  test('ground that was water once comes up between its two dates, the older land first', () => {
    const near = [dates.groundAt(-625, 0), dates.groundAt(-625, 200)];
    const far = [dates.groundAt(-695, 0), dates.groundAt(-695, 200)];
    for (const year of [...near, ...far]) {
      expect(year).toBeGreaterThanOrEqual(1780);
      expect(year).toBeLessThanOrEqual(1820);
    }
    expect(Math.max(...near)).toBeLessThan(Math.min(...far));
  });
});

describe('the open country and the shore', () => {
  test('a farm stands on cleared land until the town comes', () => {
    const farms = gone.filter(({ sort }) => habits.houses[sort]?.name === 'farmhouse');
    expect(farms.length).toBeGreaterThan(10);
    for (const { at, from, to } of farms) {
      expect(from).toBeGreaterThan(dates.clearedAt(...at));
      expect(to).toBeLessThanOrEqual(Math.max(dates.settledAt(...at), habits.last));
    }
  });

  test('nobody builds in the park', () => {
    const [low, , high] = PARK.ring as readonly [Point, Point, Point];
    expect(gone.filter(({ at, sort }) => sort < 2 && isIn([...low, ...high], at))).toEqual([]);
  });

  test('a road joins the two towns before the streets come', () => {
    expect(past.roads).toHaveLength(1);
    const road = past.streets.filter(({ road }) => road !== undefined);
    expect(road.length).toBeGreaterThan(3);
    for (const { road: since, from } of road) expect(since).toBeLessThan(from);
  });

  test('piers reach from the shore into the water', () => {
    expect(past.piers.length).toBeGreaterThan(3);
    for (const { at, from } of past.piers) expect(dates.isWet(...at, from)).toBe(true);
  });
});
