import { beforeAll, describe, expect, test } from 'vitest';
import type { Building, Style } from '../../contract/buildings.ts';
import type { Clusters, Ground } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import type { World } from '../../contract/world.ts';
import { ballUnder } from '../../cook/block.ts';
import { buildingsOn } from '../../cook/ground/buildings.ts';
import { type Cluster, gather, type House } from '../../cook/ground/clusters.ts';
import type { Standing } from '../../cook/lives/standing.ts';
import { standsOn } from '../../cook/lives/stands.ts';
import { firstTiles, livesPagesOf } from '../../cook/lives/walk.ts';
import { faultsIn } from '../../cook/prove.ts';
import { type Crew, gatherCrew } from '../../cook/work/crew.ts';
import { dressIn, dressOf, dressOfAll } from '../../kit/templates/building/dress.ts';
import { areaOf } from '../../kit/templates/building/polygon.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, entriesAt, noMemory } from './cooked.ts';

/* Houses that stand close together, held against every pair of them. A line in a cluster may be off by a cell or two. */

const GAPS = 8;
const CELL = GAPS / 4;
const OFF = 2.5 * CELL;

function box(east: number, north: number, wide: number, deep: number, turned = 0): Offset[] {
  const [sine, cosine] = [Math.sin(turned), Math.cos(turned)];
  const half = [
    [-wide / 2, -deep / 2],
    [wide / 2, -deep / 2],
    [wide / 2, deep / 2],
    [-wide / 2, deep / 2],
  ] as const;
  return half.map(([x, y]) => [east + x * cosine - y * sine, north + x * sine + y * cosine]);
}

const gathered = (houses: readonly House[]) => gather({ clusters: { gaps: GAPS }, houses });

test('two houses belong together where the gap between them is no wider than the recipe says', () => {
  const beside = (gap: number): House[] => [
    { outline: box(0, 0, 10, 10), height: 6, from: 0 },
    { outline: box(10 + gap, 0, 10, 20), height: 12, from: 0 },
  ];
  const [one, ...others] = gathered(beside(5));
  expect(others).toEqual([]);
  expect(one).toMatchObject({ height: 10, from: 0, houses: [0, 1], covers: [25, 50] });
  expect(one).not.toHaveProperty('to');
  // Two houses of 100 and 200 square metres, and most of what lies between them.
  expect(areaOf((one as Cluster).outline)).toBeGreaterThan(300);
  expect(areaOf((one as Cluster).outline)).toBeLessThan(400);
  expect(gathered(beside(13))).toEqual([]);
});

test('a house that stands alone for some years has a cluster of its own for them', () => {
  const houses: House[] = [
    { outline: box(0, 0, 10, 10), height: 6, from: 0 },
    { outline: box(14, 0, 10, 10), height: 8, from: 1, to: 2 },
    { outline: box(100, 0, 10, 10), height: 8, from: 0 },
  ];
  const told = gathered(houses).map(({ houses, from, to }) => ({ houses, from, to }));
  expect(told).toEqual([
    { houses: [0], from: 0, to: 1 },
    { houses: [0, 1], from: 1, to: 2 },
    { houses: [0], from: 2, to: undefined },
  ]);
});

test('in a random town each cluster holds what stands close together, and covers all of it', () => {
  const whole = randomWholes(2_028n);
  let [together, apart] = [0, 0];
  for (let round = 0; round < 25; round += 1) {
    const houses = Array.from({ length: 60 }, (): House => {
      const turned = round % 2 === 0 ? 0 : whole(0, 628) / 100;
      const outline = box(whole(-900, 900) / 10, whole(-900, 900) / 10, whole(6, 25), whole(6, 25), turned);
      return { outline, height: whole(3, 30), from: 0 };
    });
    const clusters = gathered(houses);
    const clusterOf = new Map(clusters.flatMap(({ houses }, at) => houses.map((house) => [house, at])));
    const near = lotsWithin(houses, GAPS - OFF);
    const reached = lotsWithin(houses, GAPS + OFF);
    for (const [one, other] of pairs(houses.length)) {
      const isOne = clusterOf.has(one) && clusterOf.get(one) === clusterOf.get(other);
      if (near[one] === near[other]) expect(isOne).toBe(true);
      if (reached[one] !== reached[other]) expect(isOne).toBe(false);
      if (isOne) together += 1;
      else apart += 1;
    }
    for (const { outline, height, houses: its } of clusters) {
      const heights = its.map((house) => (houses[house] as House).height);
      expect(height).toBeGreaterThanOrEqual(Math.min(...heights) - 1e-9);
      expect(height).toBeLessThanOrEqual(Math.max(...heights) + 1e-9);
      for (const corner of its.flatMap((house) => (houses[house] as House).outline)) {
        expect(farFrom(outline, corner)).toBeLessThan(OFF);
      }
      // Nothing is covered that lies further from every house than half a gap.
      for (const corner of outline) {
        const least = Math.min(...its.map((house) => farFrom((houses[house] as House).outline, corner)));
        expect(least).toBeLessThan(GAPS / 2 + OFF);
      }
    }
  }
  expect(together).toBeGreaterThan(1_000);
  expect(apart).toBeGreaterThan(1_000);
});

test('through the years the clusters keep close to what is there, and today they show all of it', () => {
  const whole = randomWholes(1_625n);
  for (let round = 0; round < 10; round += 1) {
    const houses = Array.from({ length: 300 }, (_, at): House => {
      const from = whole(0, 200);
      const outline = box(12 * (at % 20) + whole(0, 3), 30 * Math.floor(at / 20), 10, 14);
      return { outline, height: whole(5, 12), from, ...(whole(0, 2) === 0 && { to: whole(from + 1, 300) }) };
    });
    const clusters = gathered(houses);
    const last = Math.max(...houses.flatMap(({ from, to }) => [from, to ?? from]));
    for (let date = 0; date <= last; date += 1) {
      const isThere = ({ from, to }: { from: number; to?: number }) => from <= date && (to ?? 1e9) > date;
      const shown = clusters.filter(isThere).flatMap((cluster) => cluster.houses);
      // No house is shown twice.
      expect(new Set(shown).size).toBe(shown.length);
      const there = houses.flatMap((house, at) => (isThere(house) ? [at] : []));
      const wrong = [
        ...shown.filter((at) => !there.includes(at)),
        ...there.filter((at) => !shown.includes(at)),
      ];
      // Those that never had a neighbour stand by themselves, and are in no cluster on any date.
      const known = new Set(clusters.flatMap((cluster) => cluster.houses));
      const missed = wrong.filter((at) => known.has(at));
      expect(missed.length).toBeLessThanOrEqual(date === last ? 0 : there.length / 8 + 2);
    }
    // What stays as it is keeps its cluster, so there are far fewer than dates times clusters.
    expect(clusters.length).toBeLessThan(1_500);
  }
});

describe('a town whose recipe asks for clusters', { timeout: 60_000 }, () => {
  const CLUSTERS: Clusters = { gaps: GAPS, upTo: 30, size: 9 };
  /** Six houses in a row, one of which came later, with a tower at their end and a house far from all of them. */
  const ROW = 6;
  const town = builtUp((style): Building[] => {
    const date = { day: 600_000, nanoseconds: 0 };
    const later = { start: { date, doubt: { days: 0, nanoseconds: 0 } } };
    const row = Array.from({ length: ROW }, (_, at): Building => {
      const wallColour = at % 2 === 0 ? '#804020' : '#208040';
      const outline = box(12 * at, 0, 10, 10);
      const sure = at === 0 ? 'example' : 'measured';
      return { style, outline, height: 6 + at, wallColour, sure, ...(at === 0 && { life: later }) };
    });
    const tower: Building = { style, outline: box(12 * ROW, 0, 10, 10), height: 60 };
    return [...row, tower, { style, outline: box(0, 200, 20, 20), height: 5 }];
  });
  let whole: Cooked;
  let standing: readonly Standing[];
  beforeAll(async () => {
    whole = await cooked(town);
    const ground = groundOf(town);
    const [carried] = await buildingsOn(whole.block, ballUnder(whole.block, ground.of)?.of ?? '', noMemory());
    standing = carried?.value.standing ?? [];
  });

  test('has one solid for the row, and leaves the tower and the lonely house by themselves', () => {
    const clusters = standing.filter(({ standsFor }) => standsFor !== undefined);
    const own = standing.filter(({ standsFor }) => standsFor === undefined);
    expect(own).toHaveLength(ROW + 2);
    // All houses of the row come out together, whatever their size.
    expect(own.map(({ size }) => size === CLUSTERS.size)).toEqual([
      ...Array.from({ length: ROW }, () => true),
      false,
      false,
    ]);
    // One cluster is there until the last house of the row is built, and one from then on.
    expect(clusters.map(({ standsFor }) => standsFor)).toEqual([CLUSTERS.size, CLUSTERS.size]);
    const [before, after] = clusters as [Standing, Standing];
    expect(before.life.end).toEqual(after.life.start);
    expect(after.life.start.date).toEqual({ day: 600_000, nanoseconds: 0 });
    // The town does not go under and rise again on that day.
    expect(before.whole).toEqual(after.whole);
    expect(before.whole?.start).toEqual(before.life.start);
    // It is as sure as the least sure of its houses.
    expect([before.sure, after.sure]).toEqual(['measured', 'example']);
    for (const { size } of clusters) expect(size).toBeGreaterThan(12 * (ROW - 2));
  });

  test('keeps what sinks on pages of its own, and is proved without a fault', async () => {
    const { of } = ballUnder(whole.block, groundOf(town).of) ?? { of: '' };
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of });
    const on = entry?.way.findLast(({ id }) => id === of)?.lives?.[0];
    if (!on) throw new Error('No outside tells of what stands there.');
    const first = await firstTiles(whole.block, standsOn, noMemory(), of, on);
    const kinds = new Map<string, Set<boolean>>();
    for (const { entry } of await livesPagesOf(whole.directory, of, on, first)) {
      for (const { page, standsFor } of entry?.pages ?? []) {
        kinds.set(page, (kinds.get(page) ?? new Set()).add(standsFor !== undefined));
      }
    }
    expect([...kinds.values()].every(({ size }) => size === 1)).toBe(true);
    expect(new Set([...kinds.values()].flatMap((kind) => [...kind]))).toEqual(new Set([true, false]));
    expect(await faultsIn(town, whole.shelf)).toEqual([]);
  });

  test('puts no houses together again for a new colour, and does for a new house', async () => {
    const asked: string[] = [];
    const alone = gatherCrew(1);
    const crew: Crew = {
      work(name, given) {
        asked.push(name);
        return alone.work(name, given);
      },
      dismiss: () => alone.dismiss(),
    };
    const change = (changes: Partial<Building>) => {
      return withGround(town, ({ buildings: [one, ...others] }) => {
        return { buildings: [{ ...(one as Building), ...changes }, ...others] };
      });
    };
    await cooked(change({ wallColour: '#123456' }), crew, whole);
    expect(asked).toEqual([]);
    await cooked(change({ outline: box(0, 1, 10, 12) }), crew, whole);
    expect(new Set(asked)).toEqual(new Set(['gather clusters', 'raise buildings']));
  });

  function builtUp(buildings: (style: string) => Building[]): World {
    return withGround(coarser(tinyWorld('one'), 16), ({ styles: [style] }) => {
      return { buildings: buildings((style as Style).name), clusters: CLUSTERS };
    });
  }
});

test('a cluster has the light of the colours of its houses, by how much each of them covers', () => {
  const style: Style = { name: 'hut', walls: 'render', roof: { shape: 'flat', look: 'tar' } };
  const hut = (wallColour: string) => {
    return dressOf(
      { style: 'hut', outline: [], height: 4, wallColour, roofColour: '#808080' } as Building,
      style,
    );
  };
  const [black, white] = [hut('#000000'), hut('#ffffff')];
  const wall = (counts: readonly number[]) => dressIn(dressOfAll([black, white], counts)).wallColour;
  for (const [counts, share] of [
    [[1, 0], 0],
    [[0, 1], 1],
    [[1, 1], 0.5],
    [[300, 100], 0.25],
  ] as const) {
    // Red and blue are kept in 31 steps, and what a screen is told goes by the root of the light.
    for (const part of wall(counts)) expect(Math.abs(part / 255 - Math.sqrt(share))).toBeLessThan(1 / 31);
  }
  expect(dressIn(dressOfAll([black, white], [1, 1])).roofColour).toEqual(dressIn(black).roofColour);
});

function groundOf({ parts }: World): Ground {
  const [ground] = parts.filter((part) => part.kind === 'ground');
  return ground as Ground;
}

function withGround(world: World, change: (ground: Ground) => Partial<Ground>): World {
  const parts = world.parts.map((part) => (part.kind === 'ground' ? { ...part, ...change(part) } : part));
  return { ...world, parts };
}

function* pairs(many: number): Generator<readonly [number, number]> {
  for (let one = 0; one < many; one += 1)
    for (let other = one + 1; other < many; other += 1) yield [one, other];
}

/** For each house the first of all that it hangs together with, by gaps of no more than so many metres. */
function lotsWithin(houses: readonly House[], gap: number): number[] {
  const lot = houses.map((_, at) => at);
  const firstOf = (at: number): number => (lot[at] === at ? at : firstOf(lot[at] as number));
  for (const [one, other] of pairs(houses.length)) {
    const [a, b] = [houses[one] as House, houses[other] as House];
    const between = Math.min(
      ...a.outline.map((corner) => farFrom(b.outline, corner)),
      ...b.outline.map((corner) => farFrom(a.outline, corner)),
      ...(doCross(a.outline, b.outline) ? [0] : []),
    );
    if (between > gap) continue;
    const [first, second] = [firstOf(one), firstOf(other)];
    lot[Math.max(first, second)] = Math.min(first, second);
  }
  return lot.map((_, at) => firstOf(at));
}

function doCross(a: readonly Offset[], b: readonly Offset[]): boolean {
  const side = ([aX, aY]: Offset, [bX, bY]: Offset, [x, y]: Offset) =>
    (bX - aX) * (y - aY) - (bY - aY) * (x - aX);
  return a.some((from, at) => {
    const to = a[(at + 1) % a.length] as Offset;
    return b.some((start, place) => {
      const end = b[(place + 1) % b.length] as Offset;
      return (
        side(from, to, start) * side(from, to, end) < 0 && side(start, end, from) * side(start, end, to) < 0
      );
    });
  });
}

/** How far a place lies from an outline, and 0 inside of it. */
function farFrom(outline: readonly Offset[], [x, y]: Offset): number {
  let [isInside, least] = [false, Number.POSITIVE_INFINITY];
  for (const [at, [toX, toY]] of outline.entries()) {
    const [fromX, fromY] = outline.at(at - 1) as Offset;
    if (fromY > y !== toY > y && x < fromX + ((y - fromY) / (toY - fromY)) * (toX - fromX))
      isInside = !isInside;
    const [alongX, alongY] = [toX - fromX, toY - fromY];
    const share = ((x - fromX) * alongX + (y - fromY) * alongY) / (alongX * alongX + alongY * alongY);
    const on = Math.min(1, Math.max(0, share));
    least = Math.min(least, Math.hypot(x - fromX - on * alongX, y - fromY - on * alongY));
  }
  return isInside ? 0 : least;
}
