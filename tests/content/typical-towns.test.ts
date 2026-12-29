import { beforeAll, describe, expect, test } from 'vitest';
import type { Style } from '../../contract/buildings.ts';
import { onGrid } from '../../contract/climate-page.ts';
import type { Climate } from '../../contract/climates.ts';
import { isInside } from '../../contract/footprints.ts';
import type { KnownGround } from '../../contract/known-ground.ts';
import { STAYS_A_PAGE, STEPS_ACROSS } from '../../contract/lives.ts';
import { daysOfTowns, LAYERS_A_LEVEL, LAYERS_FROM, MOST_COVERS } from '../../contract/made.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { TypicalSet } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import type { Offset } from '../../contract/plane.ts';
import { settledRound } from '../../contract/settled.ts';
import { type Direction, directionIn, FACES, type Tile } from '../../contract/tiles.ts';
import { type InTowns, LAID_ON, type TypicalHouse, type TypicalTowns } from '../../contract/towns.ts';
import type { Surface, TypicalGround } from '../../contract/typical.ts';
import { pageOfKnown } from '../../cook/ground/known.ts';
import { pageOfRules, rulesTooLarge } from '../../cook/outside/typical.ts';
import { dressIn, hasOwnDates } from '../../kit/templates/building/dress.ts';
import { solidAt } from '../../kit/templates/building/packed.ts';
import { coverAt, layerIn, STEPS_OF_WAY } from '../../kit/templates/cover/packed.ts';
import type { SurfaceHere } from '../../kit/templates/typical/here.ts';
import { type StaysMade, staysMade } from '../../kit/templates/typical/page.ts';
import { placedIn } from '../../kit/templates/typical/placed.ts';
import { housesOnLevels, timesCoarser } from '../../kit/templates/typical/sets.ts';
import { onFace } from '../../kit/templates/typical/surfaces.ts';
import type { GroundToMake } from '../../kit/templates/typical/there.ts';
import { heightsOfParts, solidsOnTile } from '../../kit/templates/typical/town/blocks.ts';
import { townsOnGround } from '../../kit/templates/typical/town/ground.ts';
import { type HouseThere, housesIn } from '../../kit/templates/typical/town/houses.ts';
import { asHere } from '../../kit/templates/typical/town/near.ts';
import { laidOut, type TownLaid } from '../../kit/templates/typical/town/plan.ts';
import {
  boxOf,
  dressOfHouse,
  housesOnTile,
  looksSouth,
  reachesInto,
  stylesOf,
} from '../../kit/templates/typical/town/solids.ts';
import { onTileOf } from '../../kit/templates/typical/town/stays.ts';
import { laidInTown } from '../../kit/templates/typical/town/streets.ts';
import {
  type Days,
  furthestIn,
  groundOf,
  HARDLY,
  isIn,
  isMetOn,
  oftenOn,
  reachOn,
  type Suited,
  suitedIn,
  type Town,
  type TownHere,
  townOf,
  whenWithin,
} from '../../kit/templates/typical/town/town.ts';
import { toldBy } from '../kit/made/told.ts';
import { randomWholes } from '../random.ts';
import { cosmos, dateOf } from './sky.ts';

/*
 * The towns that the rules lay on the Earth. Nobody can look up a single house of them. But houses do not stand in one
 * another or on a street, whatever the town, and no age and no part of the world is without any.
 */

const RADIUS = 6_371_000;
const rules = cosmos.typicalGrounds[0]?.towns as TypicalTowns;
const styles = stylesOf(rules);

/** The first of January of a year, as exact dates count days. It is good to a day or two. */
const dayOf = (year: number) => Math.round((year - 2000) * 365.2425);

interface Told {
  readonly at: Pair;
  readonly region: string;
  readonly climate: readonly [coldest: number, warmest: number, rain: number];
  readonly grew: readonly (readonly [year: number, reach: number])[];
  readonly year: number;
}

const grew = (...steps: Told['grew']) => steps;

function tileAt(way: Direction, level: number): Tile {
  const { face, across, up } = onFace(way);
  return { face, level, x: Math.floor(across * 2 ** level), y: Math.floor(up * 2 ** level) };
}

const calledTile = ({ face, x, y }: Tile) => `${face} ${x} ${y}`;

const TOWNS: Readonly<Record<string, Told>> = {
  Rome: {
    at: [12.48, 41.89],
    region: 'southern europe',
    climate: [7, 25, 800],
    grew: grew([-752, 120], [-500, 900], [-200, 1400], [100, 2300]),
    year: 117,
  },
  Paris: {
    at: [2.35, 48.85],
    region: 'western europe',
    climate: [3, 19, 620],
    grew: grew([1000, 200], [1200, 700], [1300, 1100]),
    year: 1330,
  },
  Beijing: {
    at: [116.4, 39.9],
    region: 'eastern asia',
    climate: [-4, 26, 570],
    grew: grew([1000, 1500], [1400, 3500], [1700, 4300]),
    year: 1750,
  },
  Uruk: {
    at: [45.64, 31.32],
    region: 'western asia',
    climate: [11, 36, 120],
    grew: grew([-4000, 600], [-2900, 1300]),
    year: -2500,
  },
  Tenochtitlan: {
    at: [-99.13, 19.43],
    region: 'central america',
    climate: [12, 18, 800],
    grew: grew([1325, 200], [1500, 1900]),
    year: 1500,
  },
  Timbuktu: {
    at: [-3, 16.77],
    region: 'western africa',
    climate: [20, 34, 200],
    grew: grew([1100, 200], [1500, 1100]),
    year: 1550,
  },
  'a village on the Rhine': {
    at: [7.6, 50.4],
    region: 'western europe',
    climate: [2, 18, 650],
    grew: grew([800, 60], [1200, 150]),
    year: 1250,
  },
};

/** A town of shop houses, with more of them on a tile than a page has room for. */
const SINGAPORE: Told = {
  at: [103.82, 1.352],
  region: 'south-eastern asia',
  climate: [26, 28, 2300],
  grew: grew([1800, 750], [1900, 3300]),
  year: 1900,
};

function hereOf(
  { at, region, climate: [coldest, warmest, rain], grew: steps }: Told,
  seed: number,
): TownHere {
  const days = steps.map(([year, reach]) => [dayOf(year), reach] as const);
  return { at, region, climate: { coldest, warmest, rain }, grew: days, seed };
}

function laid(told: Told, seed: number): TownLaid {
  return laidOut(townOf(hereOf(told, seed), RADIUS), rules.plans);
}

/** All houses that stand near the middle of a town on a day, each with the block that it stands in. */
function housesNear(town: TownLaid, day: number, far: number): (HouseThere & { readonly block: number })[] {
  const suited = suitedIn(rules.houses, town.town.of);
  const box = { left: 0 - far, right: far, low: 0 - far, high: far };
  const blocks = town
    .quartersIn(box)
    .flatMap((quarter) => quarter.blocks.map((block) => ({ quarter, block })));
  return blocks.flatMap(({ quarter, block }, at) => {
    if (block.isSquare) return [];
    const houses = housesIn(town.town, quarter, block, suited, styles, { from: day, to: day + 1 });
    // A house may make room for the next on this very day. Then one of the two is there.
    return houses.filter(({ from, to }) => from <= day && to > day).map((house) => ({ ...house, block: at }));
  });
}

/** All houses of a town whose middle lies in a tile, and which stand there at any time in some days. */
function housesUnder({ town, quartersIn }: TownLaid, tile: Tile, asked: Days): HouseThere[] {
  const on = onTileOf(tile, RADIUS);
  const suited = suitedIn(rules.houses, town.of);
  return quartersIn(boxOf(town, tile, 0)).flatMap((quarter) => {
    const blocks = quarter.blocks.filter((one) => !one.isSquare && reachesInto(on, town, quarter, one));
    return blocks.flatMap((block) => {
      return housesIn(town, quarter, block, suited, styles, asked).filter(({ middle }) => {
        return on.inTile(town.wayOf(middle))?.every((share) => share >= 0 && share < 1);
      });
    });
  });
}

const twiceTheArea = (line: readonly Offset[]) => {
  return line.reduce((sum, [x, y], at) => {
    const [toX, toY] = line[(at + 1) % line.length] as Offset;
    return sum + x * toY - toX * y;
  }, 0);
};

/** The part of one piece of ground that lies in another without a bay, cut off side by side. */
function shared(one: readonly Offset[], other: readonly Offset[]): number {
  const round = twiceTheArea(other) < 0 ? [...other].reverse() : other;
  let left = [...one];
  for (const [at, [fromX, fromY]] of round.entries()) {
    const [toX, toY] = round[(at + 1) % round.length] as Offset;
    const inside = ([x, y]: Offset) => (toX - fromX) * (y - fromY) - (toY - fromY) * (x - fromX);
    left = left.flatMap((place, nth) => {
      const next = left[(nth + 1) % left.length] as Offset;
      const [here, there] = [inside(place), inside(next)];
      const cut = here / (here - there);
      const between: Offset = [place[0] + cut * (next[0] - place[0]), place[1] + cut * (next[1] - place[1])];
      return [...(here >= 0 ? [place] : []), ...(here >= 0 !== there >= 0 ? [between] : [])];
    });
  }
  return Math.abs(twiceTheArea(left)) / 2;
}

/** How far a place lies from a line, in metres. */
function away([x, y]: Offset, line: readonly Offset[]): number {
  const ways = line.slice(1).map(([toX, toY], at) => {
    const [fromX, fromY] = line[at] as Offset;
    const [longX, longY] = [toX - fromX, toY - fromY];
    const along = ((x - fromX) * longX + (y - fromY) * longY) / (longX * longX + longY * longY || 1);
    const share = Math.min(1, Math.max(0, along));
    return Math.hypot(x - fromX - share * longX, y - fromY - share * longY);
  });
  return Math.min(...ways);
}

/** How much roof something has, in square metres. */
const roofOf = ({ outline, yard }: Pick<HouseThere, 'outline' | 'yard'>) => {
  return (Math.abs(twiceTheArea(outline)) - Math.abs(twiceTheArea(yard ?? []))) / 2;
};

describe.for(Object.entries(TOWNS))('%s', ([, told]) => {
  const day = dayOf(told.year);
  const towns = [317, 71].map((seed) => laid(told, seed));

  test('has houses, and all of them lie within its reach', () => {
    for (const town of towns) {
      const houses = housesNear(town, day, 220);
      const reach = reachOn(town.town.of, day);
      expect(houses.length).toBeGreaterThan(reach > 250 ? 300 : 4);
      for (const { outline } of houses) {
        for (const [x, y] of outline) expect(Math.hypot(x, y)).toBeLessThan(reach + 30);
      }
    }
  });

  test('no two of its houses stand in one another', () => {
    const faults: string[] = [];
    for (const town of towns) {
      const houses = housesNear(town, day, 150);
      for (const [at, one] of houses.entries()) {
        for (const other of houses.slice(at + 1)) {
          const apart = Math.hypot(one.middle[0] - other.middle[0], one.middle[1] - other.middle[1]);
          if (apart > 60) continue;
          const both = shared(one.outline, other.outline);
          const smaller = Math.min(...[one, other].map(({ outline }) => Math.abs(twiceTheArea(outline)) / 2));
          // Houses that lean against each other on a bent street share a little of their walls.
          if (both > 0.03 * smaller) {
            faults.push(
              `${one.of.name} and ${other.of.name}: ${both.toFixed(1)} of ${smaller.toFixed(0)} m²`,
            );
          }
        }
      }
    }
    expect(faults).toEqual([]);
  });

  test('at least half of the width of each street is free of houses', () => {
    const faults: string[] = [];
    for (const town of towns) {
      const box = { left: -150, right: 150, low: -150, high: 150 };
      const streets = town.quartersIn(box).flatMap(({ streets: all, placeOf }) =>
        all.map(({ along, across, width }) => {
          const places = Array.from({ length: 25 }, (_, at) => {
            const share = at / 24;
            return placeOf(
              along[0] + share * (along[1] - along[0]),
              across[0] + share * (across[1] - across[0]),
            );
          });
          const [x, y] = [places.map((place) => place[0]), places.map((place) => place[1])];
          const half = width / 2;
          const box = {
            left: Math.min(...x) - half,
            right: Math.max(...x) + half,
            low: Math.min(...y) - half,
            high: Math.max(...y) + half,
          };
          return { places, width, box };
        }),
      );
      for (const { outline, of } of housesNear(town, day, 150)) {
        for (const corner of outline) {
          for (const { places, width, box } of streets) {
            if (corner[0] < box.left || corner[0] > box.right) continue;
            if (corner[1] < box.low || corner[1] > box.high) continue;
            const free = away(corner, places) - width / 2;
            // Where the net of streets leans, two blocks lie nearer to each other than the street between them is wide.
            if (free < -width / 4)
              faults.push(`${of.name}: ${(0 - free).toFixed(1)} m into a street of ${width} m`);
          }
        }
      }
    }
    expect(faults).toEqual([]);
  });

  test('the tiles share out its houses, and each house is in one of them', () => {
    const [town] = towns as [TownLaid];
    const { wayOf } = town.town;
    const under = { isOpen: () => true, heightAt: () => 0 };
    const all = housesNear(town, day, 400).filter(({ middle: [x, y] }) => Math.hypot(x, y) < 200);
    const tiles = new Map(
      Array.from(
        { length: 21 * 21 },
        (_, at): Offset => [((at % 21) - 10) * 40, (Math.floor(at / 21) - 10) * 40],
      ).map((place) => {
        const tile = tileAt(wayOf(place), 15);
        return [calledTile(tile), tile] as const;
      }),
    );
    const { offsetOf } = town.town;
    const seen: Offset[] = [];
    // A page that has no room for all houses of its tile leaves some out.
    const full = new Set<string>();
    for (const [called, tile] of tiles) {
      const houses = [
        ...housesOnTile(rules, town, onTileOf(tile, RADIUS), under, { from: day, to: day + 1 }),
      ];
      expect(houses.every(({ own }) => hasOwnDates(own))).toBe(true);
      if (houses.length === STAYS_A_PAGE) full.add(called);
      for (const { across, up } of houses) {
        seen.push(offsetOf(directionIn(tile, across / STEPS_ACROSS, up / STEPS_ACROSS)));
      }
    }
    expect(all.length).toBeGreaterThan(5);
    let left = 0;
    for (const { middle } of all) {
      const near = seen.filter(([x, y]) => Math.hypot(x - middle[0], y - middle[1]) < 0.05);
      expect(near.length).toBeLessThanOrEqual(1);
      if (near.length === 1) continue;
      left += 1;
      expect(full).toContain(calledTile(tileAt(wayOf(middle), 15)));
    }
    expect(left).toBeLessThan(0.2 * all.length);
  });
});

/** What a town tells its pages of a tile over the 25 years that a page serves for, by the date that they begin at. */
const inPages = (year: number) => ({ from: dayOf(year), to: dayOf(year + 25) });

test.for(Object.entries(TOWNS))('%s keeps a house’s own dates through a change of page', ([, told]) => {
  const town = laid(told, 317);
  const on = onTileOf(tileAt(town.town.wayOf([0, 0]), 15), RADIUS);
  const under = { isOpen: () => true, heightAt: () => 0 };
  const onPage = (year: number) => [...housesOnTile(rules, town, on, under, inPages(year))];
  const before = new Map(onPage(told.year - 25).map((one) => [one.chance, one]));
  const after = onPage(told.year);
  const same = after.filter(({ chance }) => before.has(chance));
  expect(same.length).toBeGreaterThan(0);
  for (const { from, to, chance, own } of same) {
    expect(before.get(chance)?.from).toBe(from);
    expect(before.get(chance)?.to).toBe(to);
    expect(from).toBeLessThan(dayOf(told.year));
    expect(to).toBeGreaterThan(dayOf(told.year));
    expect(hasOwnDates(own)).toBe(true);
  }
});

test('a house has all walls that somebody sees, but for those that another house hides', () => {
  let hidden = 0;
  const faults: string[] = [];
  for (const [name, told] of Object.entries({ ...TOWNS, Singapore: SINGAPORE })) {
    const laidOutHere = laid(told, 317);
    const { wayOf, offsetOf } = laidOutHere.town;
    const { x, y, ...rest } = tileAt(wayOf([0, 0]), 15);
    // The house that hides a wall may stand in the next tile.
    const tiles = [-1, 0, 1].flatMap((right) => {
      return [-1, 0, 1].map((up): Tile => ({ ...rest, x: x + right, y: y + up }));
    });
    const made = tiles.flatMap((tile) => {
      const under = {
        // To the east lies water, and further north a bank that is too steep for a house.
        isOpen: (way: Direction) => offsetOf(way)[0] < 40,
        heightAt: (place: Offset) => Math.min(9, Math.max(0, offsetOf(directionIn(tile, ...place))[1] - 50)),
      };
      const houses = housesOnTile(rules, laidOutHere, onTileOf(tile, RADIUS), under, inPages(told.year));
      return [...houses].map(({ across, up, shape, from, to }) => {
        const place: Offset = [across / STEPS_ACROSS, up / STEPS_ACROSS];
        const middle = offsetOf(directionIn(tile, ...place));
        // The sheet of the town and the one under the house are turned against each other.
        const [c, s] = placedIn(tile, place, RADIUS).sheet.offsetOf(wayOf([middle[0] + 1, middle[1]]));
        const { solid, sight } = solidAt(shape, 0);
        const outline = solid.plan.outline.map(([x, y]): Offset => {
          return [middle[0] + x * c + y * s, middle[1] - x * s + y * c];
        });
        return { from, to, middle, outline, walls: sight.walls };
      });
    });
    for (const { from, to, middle, outline, walls } of made) {
      // Of the tiles further out nobody has asked, so nobody can say what stands at the edge of these.
      if (Math.max(...middle.map(Math.abs)) > 120) continue;
      for (const [at, begins] of outline.entries()) {
        const ends = outline[(at + 1) % outline.length] as Offset;
        if (walls[at]?.look !== 'unseen' || !looksSouth(begins, ends)) continue;
        hidden += 1;
        const [x, y] = [ends[0] - begins[0], ends[1] - begins[1]];
        // On a bent street the two walls lie a little apart.
        const aside = 0.5 / Math.hypot(x, y);
        const before = [0.05, 0.5, 0.95].map(
          (share): Offset => [begins[0] + share * x + aside * y, begins[1] + share * y - aside * x],
        );
        const hides = made.some((other) => {
          return other.from <= from && other.to >= to && before.every((at) => isInside(other.outline, at));
        });
        if (!hides)
          faults.push(`${name}: nothing hides a wall that is ${Math.hypot(x, y).toFixed(1)} m long`);
      }
    }
  }
  expect(faults).toEqual([]);
  expect(hidden).toBeGreaterThan(80);
});

test('a page that has no room for all houses keeps those that stand there the longest of its time', () => {
  const town = laid(SINGAPORE, 317);
  const { wayOf, offsetOf, of } = town.town;
  const tile = tileAt(wayOf([0, 0]), 15);
  const on = onTileOf(tile, RADIUS);
  const under = { isOpen: () => true, heightAt: () => 0 };
  const asked = inPages(SINGAPORE.year);
  const made = [...housesOnTile(rules, town, on, under, asked)];
  const all = housesUnder(town, tile, asked);
  expect(all.length).toBeGreaterThan(STAYS_A_PAGE);
  expect(made.length).toBe(STAYS_A_PAGE);
  const stood = ({ from, to }: Days) => Math.min(to, asked.to) - Math.max(from, asked.from);
  const kept = made.map((house) => {
    const [x, y] = offsetOf(directionIn(tile, house.across / STEPS_ACROSS, house.up / STEPS_ACROSS));
    return { x, y, from: house.from, stood: stood(house) };
  });
  const least = Math.min(...kept.map(({ stood }) => stood));
  const left = all.filter(({ middle: [toX, toY], from }) => {
    return !kept.some(({ x, y, from: begins }) => begins === from && Math.hypot(x - toX, y - toY) < 0.05);
  });
  expect(left.length).toBe(all.length - made.length);
  for (const house of left) expect(stood(house)).toBeLessThanOrEqual(least);
  // Nearly every house of a day in the middle of these years is there.
  const day = (asked.from + asked.to) / 2;
  const onDay = ({ from, to }: Days) => from <= day && to > day;
  expect(made.filter(onDay).length / all.filter(onDay).length).toBeGreaterThan(0.85);
  expect(reachOn(of, day)).toBeGreaterThan(1_000);
});

/** The solids that stand for houses from further up, by how many times they were made coarser. */
const COARSER = [1, 2, 3] as const;

test.for([0, ...COARSER])('the entire roof stays on land when made coarser %i times', (coarser) => {
  const town = laid(SINGAPORE, 317);
  const { wayOf, offsetOf } = town.town;
  const tile = tileAt(wayOf([0, 0]), 15 - coarser);
  const on = onTileOf(tile, RADIUS);
  // A straight shoreline through the middle of the tile, with water to the east.
  const shore = offsetOf(directionIn(tile, 0.5, 0.5))[0];
  const isOpen = (way: Direction, _: Offset, room: number) => offsetOf(way)[0] + room < shore;
  const day = dayOf(SINGAPORE.year);
  const made = coarser === 0 ? housesOnTile : solidsOnTile(coarser);
  const houses = [...made(rules, town, on, { isOpen, heightAt: () => 0 }, { from: day, to: day + 1 })];
  expect(houses.length).toBeGreaterThan(0);
  for (const { across, up, shape } of houses) {
    // A row can reach beyond its tile. Its stored origin sits at the tile edge.
    const { sheet } = placedIn(tile, [across / STEPS_ACROSS, up / STEPS_ACROSS], RADIUS);
    const [x, y] = offsetOf(sheet.way);
    const [right, ahead] = sheet.offsetOf(wayOf([x + 1, y]));
    const { outline } = solidAt(shape, 0).solid.plan;
    // Allow for the rounding of the footprint on the page.
    const east = outline.map(([a, b]) => x + a * right + b * ahead);
    expect(Math.max(...east)).toBeLessThan(shore + 0.05);
  }
});

test('the high and low parts of a street keep their order, roof area and volume when seen as a row', () => {
  const low = { height: 5 };
  const high = { height: 16 };
  const houses = [low, { height: 9 }, high];
  for (const average of [6, 10, 14]) {
    for (const picked of [[high, low, low], [high, high, low], [high, low], [low], [high]]) {
      const heights = heightsOfParts(average, houses, picked);
      expect(heights).toHaveLength(picked.length);
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(low.height - 1e-8);
      expect(Math.max(...heights)).toBeLessThanOrEqual(high.height + 1e-8);
      expect(heights.reduce((sum, one) => sum + one, 0)).toBeCloseTo(picked.length * average);
      if (picked.length > 1) expect(heights[0]).toBeGreaterThan(heights.at(-1) as number);
    }
  }
});

test('only a plain face made of wood acquires boards, and the recipe stays as it was', () => {
  const plain = rules.styles.filter(({ walls }) => walls === 'plain');
  expect(plain.some(({ material }) => material === 'wood')).toBe(true);
  for (const style of plain) {
    const faced = styles.get(style.name);
    if (style.material === 'wood' && style.floor) {
      expect(faced).toMatchObject({ walls: 'boarded', floor: style.floor, roof: style.roof });
      expect(faced?.bay).toBeGreaterThan(0);
    } else expect(faced).toEqual(style);
  }
});

describe.for(COARSER)('made coarser %i times', (coarser) => {
  const levels = housesOnLevels({ towns: rules }, RADIUS);

  test.for(Object.entries(TOWNS))('%s has as much roof as its houses have', ([, told]) => {
    const [day, town] = [dayOf(told.year), laid(told, 317)];
    const tile = tileAt(town.town.wayOf([0, 0]), 15 - coarser);
    expect(timesCoarser(RADIUS, tile.level)).toBe(coarser);
    const on = onTileOf(tile, RADIUS);
    const under = { isOpen: () => true, heightAt: () => 0 };
    const asked = { from: day, to: day + 1 };
    const solids = [...solidsOnTile(coarser)(rules, town, on, under, asked)];
    const houses = housesUnder(town, tile, asked);
    expect(solids.some(({ own }) => hasOwnDates(own))).toBe(false);
    const roofOfSolids = solids.reduce((sum, { shape }) => {
      const { outline, yards } = solidAt(shape, 0).solid.plan;
      return sum + roofOf({ outline, yard: yards[0] ?? [] });
    }, 0);
    const roofOfHouses = houses.reduce((sum, house) => sum + roofOf(house), 0);
    expect(solids.length).toBeLessThanOrEqual(houses.length);
    expect(solids.length).toBeLessThanOrEqual(512);
    // A page of the directory says how far they reach, so that none is missing at the edge of a picture.
    const { reach } = levels.find(({ level }) => level === tile.level) as TypicalSet;
    for (const { shape } of solids) {
      for (const corner of solidAt(shape, 0).solid.plan.outline) {
        expect(Math.hypot(...corner)).toBeLessThan(reach);
      }
    }
    // Only a few houses are looked at for each solid. In a village there are few solids, so there it is less near.
    const within = houses.length > 200 ? 0.15 : 0.3;
    expect(Math.abs(roofOfSolids / roofOfHouses - 1)).toBeLessThan(within);
  });
});

test.for([
  ['Beijing', 0],
  ['Tenochtitlan', 12],
] as const)('%s lies by the compass, %i degrees from north to the east', ([name, turned]) => {
  const bearings = [317, 71, 5].map((seed) => {
    const town = laid(TOWNS[name] as Told, seed);
    const quarters = town.quartersIn({ left: -400, right: 400, low: -400, high: 400 });
    return quarters.flatMap(({ blocks, placeOf }) =>
      blocks.map(({ along, across: [low] }) => {
        const [from, to] = along.map((share) => placeOf(share, low)) as [Offset, Offset];
        return 90 - (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
      }),
    );
  });
  // The long side of a block lies across the way to the north.
  for (const bearing of bearings.flat()) expect(Math.abs(bearing - turned - 90)).toBeLessThan(4.001);
  // No two of them lie quite alike.
  const own = bearings.map(([first]) => (first as number).toFixed(2));
  expect(new Set(own).size).toBe(bearings.length);
});

test('ground that two towns reach belongs to the one that came there first, on every date', () => {
  const paris = TOWNS.Paris as Told;
  // A village that is older than the city, and stands where the city comes to only later.
  const village: Told = { ...paris, at: [2.361, 48.853], grew: grew([700, 60], [1100, 180], [1300, 260]) };
  const both = [hereOf(paris, 317), hereOf(village, 6)];
  const towns = both.map((of) => townOf(of, RADIUS));
  /** The year in which a town first came to a place, looked for year by year. */
  const cameTo = (town: Town, way: Direction) => {
    for (let year = 700; year < 1400; year += 1) {
      if (reachOn(town.of, dayOf(year)) >= town.needs(town.offsetOf(way))) return year;
    }
    return Number.POSITIVE_INFINITY;
  };
  const count = [0, 0];
  for (const year of [1150, 1250, 1390]) {
    const day = dayOf(year);
    const ground = townsOnGround(rules, { from: day, to: day, all: both }, RADIUS);
    for (let at = 0; at < 400; at += 1) {
      const place: Offset = [((at % 20) - 4) * 90, (Math.floor(at / 20) - 7) * 90];
      const way = (towns[0] as Town).wayOf(place);
      const came = towns.map((town) => cameTo(town, way)) as [number, number];
      if (came.every((year) => year === Number.POSITIVE_INFINITY)) continue;
      // Two that came in one and the same year are too near for this way of looking.
      if (Math.abs(came[0] - came[1]) < 2) continue;
      const whose = came[0] < came[1] ? 0 : 1;
      expect(ground.isOf(whose, way), `${place} in ${year}`).toBe(true);
      expect(ground.isOf(1 - whose, way), `${place} in ${year}`).toBe(false);
      count[whose] = (count[whose] as number) + 1;
    }
  }
  expect(Math.min(...count)).toBeGreaterThan(20);
});

describe('a town that comes to a village between the fields', () => {
  /** It grows for 400 years, stays as large as it is for 100 more, and then it is left. */
  const town = hereOf(
    { ...(TOWNS.Paris as Told), grew: grew([1000, 200], [1200, 700], [1400, 2000], [1499, 2000], [1500, 0]) },
    317,
  );
  const village: TownHere = {
    ...hereOf({ ...(TOWNS.Paris as Told), at: [2.361, 48.853], grew: grew([700, 180]) }, 6),
    isVillage: true,
  };
  const both = [town, village];
  const [ofTown, ofVillage] = both.map((of) => townOf(of, RADIUS)) as [Town, Town];
  const groundIn = (days: Days) => townsOnGround(rules, { ...days, all: both }, RADIUS);

  test('takes its ground place by place, and leaves it to the village once it is gone', () => {
    const met = { both: 0, village: 0, town: 0 };
    for (const year of [900, 1150, 1210, 1230, 1250, 1270, 1290, 1420, 1510]) {
      const day = dayOf(year);
      const ground = groundIn({ from: day, to: day });
      const count = { village: 0, town: 0 };
      for (let at = 0; at < 400; at += 1) {
        const place: Offset = [((at % 20) - 9.5) * 18, (Math.floor(at / 20) - 9.5) * 18];
        const way = ofVillage.wayOf(place);
        const isTownThere = reachOn(town, day) >= ofTown.needs(ofTown.offsetOf(way));
        expect(ground.isOf(1, way), `${place} in ${year}`).toBe(!isTownThere);
        if (isTownThere) expect(ground.isOf(0, way), `${place} in ${year}`).toBe(true);
        count[isTownThere ? 'town' : 'village'] += 1;
      }
      met[count.town === 0 ? 'village' : count.village === 0 ? 'town' : 'both'] += 1;
    }
    // Before and after the town, on its way over the village, and while it is all round.
    expect(met.village).toBeGreaterThanOrEqual(3);
    expect(met.both).toBeGreaterThanOrEqual(3);
    expect(met.town).toBeGreaterThanOrEqual(1);
  });

  test('takes each house on the day on which it comes there, and no wall is missing until then', () => {
    const asked = { from: dayOf(1200), to: dayOf(1300) };
    const ground = groundIn(asked);
    const laidOutHere = ground.all[1] as TownLaid;
    const count = { stays: 0, goes: 0, gone: 0 };
    const tiles = new Map(
      Array.from({ length: 49 }, (_, at): Tile => {
        return tileAt(ofVillage.wayOf([((at % 7) - 3) * 100, (Math.floor(at / 7) - 3) * 100]), 15);
      }).map((tile) => [calledTile(tile), tile]),
    );
    for (const tile of tiles.values()) {
      const on = onTileOf(tile, RADIUS);
      const under = { isOpen: () => true, heightAt: () => 0 };
      const alone = [...housesOnTile(rules, laidOutHere, on, under, asked)];
      const goesOn = (way: Direction) => ground.goesOn(1, way);
      const left = [...housesOnTile(rules, laidOutHere, on, { ...under, goesOn }, asked)];
      const called = ({ across, up, from }: { across: number; up: number; from: number }) => {
        return `${across} ${up} ${from}`;
      };
      const still = new Map(left.map((house) => [called(house), house]));
      expect(still.size).toBe(left.length);
      for (const house of alone) {
        const way = directionIn(tile, house.across / STEPS_ACROSS, house.up / STEPS_ACROSS);
        const [came] = whenWithin(town, ofTown.needs(ofTown.offsetOf(way)));
        const comes = came?.from ?? Number.POSITIVE_INFINITY;
        const there = still.get(called(house));
        still.delete(called(house));
        // A place on a page is good to some millimetres. The edge of the town takes no two days for that.
        if (comes <= Math.max(house.from, asked.from) - 2) expect(there).toBeUndefined();
        if (comes <= Math.max(house.from, asked.from)) count.gone += 1;
        else {
          expect(Math.abs((there?.to ?? 0) - Math.min(house.to, comes)) < 2).toBe(true);
          count[comes < house.to ? 'goes' : 'stays'] += 1;
        }
      }
      expect([...still.keys()]).toEqual([]);
    }
    expect(Math.min(count.stays, count.goes)).toBeGreaterThan(5);
  });
});

/** The covers of any tile of a town that lies among fields or on something else, in the year of which it is told. */
function coveredTown(
  told: Told,
  { is, kind }: { readonly is: Surface; readonly kind: string } = { is: 'land', kind: 'field' },
): {
  readonly town: Town;
  readonly day: number;
  readonly pageOn: (tile: Tile, holds?: 'covers' | 'houses') => StaysMade;
} {
  const typical = cosmos.typicalGrounds[0] as TypicalGround;
  const [which] = typical.kinds.flatMap(({ name }, at) => (name === kind ? [at] : []));
  const land: SurfaceHere = { is, kinds: [[which as number, 255, 255, 255, 255]], things: [] };
  const from = { day: dayOf(told.year), nanoseconds: 0 };
  const all = [hereOf(told, 317)];
  const none = () => {
    throw new Error('There is land all round, so no map is asked for.');
  };
  const ground: GroundToMake = {
    rules: typical,
    radius: RADIUS,
    here: { surfaces: [land] },
    towns: { from: from.day, to: from.day, all },
    pages: { gridOf: none, pictureOf: none },
  };
  return {
    town: townOf(all[0] as TownHere, RADIUS),
    day: from.day,
    pageOn: (tile, holds = 'covers') => staysMade(ground, { holds, of: rules.of, plate: 'none', tile, from }),
  };
}

/** Which of what people laid down in a town lies highest at a place of a tile, or nothing where none of it does. */
function laidAt(page: StaysMade, place: Direction): string | undefined {
  const { tile } = page.header;
  let [most, highest] = [-1, undefined as string | undefined];
  for (const { place: at, own, shape } of toldBy(page)) {
    const layer = layerIn(own) % LAYERS_A_LEVEL;
    if (layer < LAYERS_FROM.towns * MOST_COVERS || layer < most) continue;
    const { sheet } = placedIn(tile, at, RADIUS);
    const [offset, piece] = [sheet.offsetOf(place), coverAt(page.stays.shapes, shape)];
    const isThere =
      piece.width === undefined ? isInside(piece.line, offset) : away(offset, piece.line) < piece.width / 2;
    if (!isThere) continue;
    const on = LAID_ON[Math.floor(layer / MOST_COVERS) - LAYERS_FROM.towns];
    [most, highest] = [layer, on];
  }
  return highest;
}

/** Towns whose streets were paved in their year, and one of them as it is today, with a pavement along each street. */
const PAVED: Readonly<Record<string, Told>> = {
  Rome: TOWNS.Rome as Told,
  Paris: TOWNS.Paris as Told,
  Beijing: TOWNS.Beijing as Told,
  Tenochtitlan: TOWNS.Tenochtitlan as Told,
  'the Paris of today': {
    ...(TOWNS.Paris as Told),
    grew: grew([1000, 200], [1300, 1100], [1800, 2500], [2020, 9000]),
    year: 2020,
  },
};

test.for(Object.entries(PAVED))(
  'a place in %s lies on the same street in every tile, however small',
  ([, told]) => {
    const { town, day, pageOn } = coveredTown(told);
    const reach = reachOn(town.of, day);
    const large = tileAt(town.wayOf([0.3 * reach, 0.2 * reach]), 16);
    const seen = pageOn(large);
    const wholes = randomWholes(29n);
    const met = new Map<string | undefined, number>();
    for (let nth = 0; nth < 90; nth += 1) {
      // Well away from the rim of the large tile, and on no line between two of the 16 times 16 small ones in it.
      const [right, up] = [0, 1].map(() => (wholes(4, 11) + wholes(5, 95) / 100) / 16) as [number, number];
      const way = directionIn(large, right, up);
      const on = laidAt(seen, way);
      met.set(on, (met.get(on) ?? 0) + 1);
      for (const level of [18, 20]) {
        expect(laidAt(pageOn(tileAt(way, level)), way), `${right}, ${up} on level ${level}`).toBe(on);
      }
    }
    // Else this would say nothing of streets.
    expect(met.get('streets')).toBeGreaterThan(5);
  },
);

test('streets, pavements and yards keep clear of a narrow channel, even when both ends are dry', () => {
  const told = PAVED['the Paris of today'] as Told;
  const town = laid(told, 317);
  const day = dayOf(told.year);
  const box = { left: -320, right: 320, low: -320, high: 320 };
  const isOpen = ([x]: Offset, room: number) => Math.abs(x) > 3 + room;
  const pieces = [...laidInTown(rules, town, { box, day, from: day, least: 1, isOpen })];
  // Both banks still have streets close to the water.
  for (const bank of [-1, 1]) {
    const close = pieces.filter(({ line }) => line.some(([x]) => bank * x > 0 && bank * x < 45));
    expect(close.some(({ on }) => LAID_ON[on] === 'streets')).toBe(true);
  }
  for (const { line, width = 0 } of pieces) {
    const side = Math.sign((line[0] as Offset)[0]);
    expect(line.every(([x]) => side * x > 3 + width / 2)).toBe(true);
  }
});

test('new street sections wait for the town to reach them within a page of growth', () => {
  const town = laid({ ...(TOWNS.Paris as Told), grew: grew([1300, 200], [1325, 900]) }, 317);
  const box = { left: -420, right: 420, low: -420, high: 420 };
  const [from, day] = [dayOf(1300), dayOf(1312)];
  const pieces = [...laidInTown(rules, town, { box, day, from, least: 1, isOpen: () => true })];
  const streets = pieces.filter(({ on }) => LAID_ON[on] === 'streets');
  expect(streets.some((street) => street.from === undefined)).toBe(true);
  expect(streets.some((street) => street.from !== undefined)).toBe(true);
  for (const { line, from: since = from } of streets) {
    expect(since).toBeLessThanOrEqual(day);
    for (const [at, [x, y]] of line.slice(1).entries()) {
      const [a, b] = line[at] as Offset;
      const needs = town.town.needs([(x + a) / 2, (y + b) / 2]);
      const arrived = whenWithin(town.town.of, needs)[0] as Days;
      expect(since).toBe(Math.max(from, arrived.from));
    }
  }
});

test.for([
  ['a field', { is: 'land', kind: 'field' }, true],
  ['a glacier', { is: 'ice on land', kind: 'ice sheet' }, false],
  ['ice on the sea', { is: 'ice on the sea', kind: 'sea ice' }, false],
  ['a lake', { is: 'sea', kind: 'sea' }, false],
] as const)('where all the ground is %s, a town builds there or not', ([, on, builds]) => {
  const { town, pageOn } = coveredTown(TOWNS.Paris as Told, on);
  const tile = tileAt(town.wayOf([0, 0]), 15);
  const laid = toldBy(pageOn(tile)).filter(({ own }) => {
    return layerIn(own) % LAYERS_A_LEVEL >= LAYERS_FROM.towns * MOST_COVERS;
  });
  expect(laid.length > 0, `${laid.length} streets and yards`).toBe(builds);
  const { entries } = pageOn(tile, 'houses').header;
  expect(entries > 0, `${entries} houses`).toBe(builds);
});

test.for(Object.entries(TOWNS))('all that covers the ground of %s can be told on any tile', ([, told]) => {
  const { town, day, pageOn } = coveredTown(told);
  const { of, wayOf } = town;
  const far = 0.95 * reachOn(of, day);
  for (const place of [
    [0, 0],
    [far, 0],
    [0, far],
    [-far, 0],
    [0, -far],
  ] satisfies Offset[]) {
    for (const level of [12, 14, 16]) {
      const tile = tileAt(wayOf(place), level);
      const page = pageOn(tile);
      expect(page.header.entries).toBeGreaterThan(0);
      expect(page.header.entries).toBeLessThanOrEqual(512);
      const pieces = toldBy(page).map(({ own, shape }) => {
        const nth = Math.floor((layerIn(own) % LAYERS_A_LEVEL) / MOST_COVERS);
        const way = own[3] as number;
        return { nth, begins: way % 16, ends: STEPS_OF_WAY - (way >> 4), shape };
      });
      for (const { shape } of pieces) {
        const { line, width } = coverAt(page.stays.shapes, shape);
        expect(line.length).toBeGreaterThanOrEqual(width === undefined ? 3 : 2);
      }
      // A street is there in full before the grass or the soil under it comes out.
      const lowest = pieces.filter(({ nth }) => nth === 0);
      const laidOnIt = pieces.filter(({ nth }) => nth >= LAYERS_FROM.towns);
      const last = Math.max(0, ...laidOnIt.map(({ ends }) => ends));
      for (const { begins } of lowest) expect(begins).toBeGreaterThanOrEqual(last);
    }
  }
});

test('no grass grows in the towns where it hardly rains', () => {
  const under = Object.entries(TOWNS).map(([name, told]) => [name, groundOf(rules, hereOf(told, 1))]);
  expect(Object.fromEntries(under)).toEqual({
    Rome: 'town',
    Paris: 'town',
    Beijing: 'town',
    Uruk: 'dry town',
    Tenochtitlan: 'town',
    Timbuktu: 'dry town',
    'a village on the Rhine': 'town',
  });
  const { kinds } = cosmos.typicalGrounds[0] as TypicalGround;
  const dry = kinds.find(({ name }) => name === 'dry town');
  expect(dry?.covers.filter(({ cover }) => cover.includes('grass'))).toEqual([]);
});

test('no two towns are laid out alike', () => {
  const turns = Array.from({ length: 40 }, (_, seed) => {
    const [quarter] = laid(TOWNS.Paris as Told, seed).quartersIn({ left: -5, right: 5, low: -5, high: 5 });
    const [[fromX, fromY], [toX, toY]] = [quarter?.placeOf(0, 0), quarter?.placeOf(1, 0)] as [Offset, Offset];
    return Math.round((Math.atan2(toY - fromY, toX - fromX) * 180) / Math.PI);
  });
  expect(new Set(turns).size).toBeGreaterThan(30);
});

test('houses of one sort stand in many shades, and one house has the same in every page', () => {
  const [house] = rules.houses.filter(({ name }) => name === 'Roman block of flats') as [TypicalHouse];
  const style = styles.get(house.style) as Style;
  const dresses = Array.from({ length: 200 }, (_, seed) => dressOfHouse({ of: house, seed }, style));
  expect(new Set(dresses.map((dress) => dress.join())).size).toBeGreaterThan(30);
  const again = Array.from({ length: 200 }, (_, seed) => dressOfHouse({ of: { ...house }, seed }, style));
  expect(again).toEqual(dresses);
  // None of them is another colour. Red stays the strongest part of a roof of tiles, and blue the weakest.
  for (const { roofColour, walls, roofing } of dresses.map(dressIn)) {
    const [red, green, blue] = roofColour;
    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThanOrEqual(blue);
    expect([walls, roofing]).toEqual([
      dressIn(dresses[0] as Uint8Array).walls,
      dressIn(dresses[0] as Uint8Array).roofing,
    ]);
  }
});

test('the engine can open the page that holds all of these rules', async () => {
  const typical = cosmos.typicalGrounds[0] as TypicalGround;
  const since = { day: -1_000_000, nanoseconds: 0 };
  const page = await pageOfRules({ rules: typical, radius: RADIUS, since, yearZero: dayOf(0) });
  expect(rulesTooLarge(typical, page)).toBeUndefined();
  const { value: bytes = new Uint8Array() } = await unpacked(page.file as Uint8Array<ArrayBuffer>);
  const { value, fault } = await contentIn(page.name, bytes);
  expect(fault).toBeUndefined();
  expect(value).toMatchObject({ typical, header: { holds: 'typical', zero: dayOf(0) } });
});

test('a plot has one house at a time, for as long as the town is there', () => {
  const town = laid(TOWNS.Rome as Told, 4);
  const suited = suitedIn(rules.houses, town.town.of);
  const box = { left: -60, right: 60, low: -60, high: 60 };
  const asked = { from: dayOf(-700), to: dayOf(1900) };
  let many = 0;
  for (const quarter of town.quartersIn(box)) {
    for (const block of quarter.blocks.slice(0, 3)) {
      const onPlots = new Map<number, HouseThere[]>();
      for (const house of housesIn(town.town, quarter, block, suited, styles, asked)) {
        onPlots.set(house.plot.seed, [...(onPlots.get(house.plot.seed) ?? []), house]);
      }
      for (const houses of onPlots.values()) {
        many += houses.length;
        const inOrder = [...houses].sort((one, other) => one.from - other.from);
        for (const [at, { from, to }] of inOrder.entries()) {
          expect(to).toBeGreaterThan(from);
          expect(inOrder[at + 1]?.from ?? to).toBeGreaterThanOrEqual(to);
        }
      }
    }
  }
  expect(many).toBeGreaterThan(500);
});

/** A place in each part of the world where many people live, with its coldest month, its warmest month and its rain. */
const PLACES: Readonly<Record<string, readonly [Pair, coldest: number, warmest: number, rain: number]>> = {
  'northern europe': [[-0.1, 51.5], 5, 18, 620],
  'western europe': [[6.9, 50.9], 2, 19, 800],
  'southern europe': [[14.3, 40.8], 9, 25, 950],
  'eastern europe': [[30.5, 50.4], -4, 20, 620],
  'northern africa': [[31.2, 30], 14, 28, 30],
  'western africa': [[-5.6, 7.5], 24, 28, 1200],
  'middle africa': [[15.3, -4.3], 23, 27, 1400],
  'eastern africa': [[37, -1.5], 17, 21, 900],
  'southern africa': [[28, -26], 10, 20, 700],
  'western asia': [[44.4, 33.3], 10, 35, 150],
  'central asia': [[66.9, 39.6], 2, 28, 340],
  'southern asia': [[83, 25.3], 16, 34, 1000],
  'eastern asia': [[112.4, 34.6], 0, 27, 600],
  'south-eastern asia': [[100.5, 13.7], 26, 30, 1600],
  'northern america': [[-90, 38.6], 0, 27, 1000],
  caribbean: [[-69.9, 18.5], 25, 28, 1400],
  'central america': [[-99.1, 19.4], 13, 18, 800],
  'south america': [[-72, -13.5], 10, 13, 700],
  'australia and new zealand': [[151.2, -33.9], 13, 23, 1200],
  melanesia: [[145.8, -5.2], 26, 28, 3000],
  micronesia: [[158.2, 6.9], 27, 28, 4500],
  polynesia: [[-171.8, -13.8], 26, 28, 2900],
};

describe('no part of the world and no age is without houses', () => {
  test.for(rules.regions)('%s', (region) => {
    const [at, coldest, warmest, rain] = PLACES[region] as readonly [Pair, number, number, number];
    const there = { at, region, climate: { coldest, warmest, rain }, grew: [], seed: 0 } as const;
    const [houses, plans] = [suitedIn(rules.houses, there), suitedIn(rules.plans, there)];
    // Nobody lived on the small islands of the Pacific long before that.
    const first = ['micronesia', 'polynesia'].includes(region) ? -750 : -9000;
    const without: string[] = [];
    for (let year = first; year <= 2020; year += 250) {
      for (const reach of [100, 1500]) {
        const day = dayOf(year);
        const most = (all: readonly Suited<InTowns>[]) =>
          Math.max(0, ...all.map((one) => oftenOn(one, day, reach)));
        if (most(houses) === 0) without.push(`houses in ${year}, ${reach} m`);
        if (most(plans) === 0) without.push(`plans in ${year}, ${reach} m`);
      }
    }
    expect(without).toEqual([]);
  });
});

describe('no street in any part of the world and any age is a lawn', () => {
  test.for(rules.regions)('%s', (region) => {
    const [at, coldest, warmest, rain] = PLACES[region] as readonly [Pair, number, number, number];
    const there = { at, region, climate: { coldest, warmest, rain }, grew: [], seed: 0 } as const;
    const streets = suitedIn(rules.covers, there).filter(({ of }) => of.on === 'streets');
    const wrong: string[] = [];
    for (let year = -9000; year <= 2020; year += 20) {
      for (const reach of [100, 500, 1500]) {
        const met = streets.filter((one) => isMetOn(one, dayOf(year), reach));
        const shareOf = (all: typeof met) => all.reduce((sum, { share }) => sum + share, 0);
        const paved = shareOf(met.filter(({ of }) => of.cover !== 'trodden earth'));
        const isGreen = met.some(({ of }) => of.cover.includes('grass'));
        // Where people paved their streets, hardly a town is without. Everywhere else a street is trodden earth.
        const isBare = shareOf(met) - paved > (paved > 0 ? paved / 100 : 1);
        if (met.length === 0 || isGreen || isBare) wrong.push(`${year}, ${reach} m`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('a town that came to a sudden end has its streets for as long as it has houses', () => {
  /** A town that was buried in the year 79, a few years after its pages begin, and one that burned down late in theirs. */
  const ENDS = [79, 97] as const;
  test.for(ENDS)('in the year %i', (end) => {
    const told: Told = {
      ...(TOWNS.Rome as Told),
      at: [14.487, 40.75],
      grew: grew([-599, 40], [-200, 400], [end, 440], [end + 1, 0]),
      year: 70,
    };
    const here = hereOf(told, 11);
    const middle = townOf(here, RADIUS).wayOf([60, 40]);
    for (let year = 60; year < 130; year += 1) {
      const { from, to } = daysOfTowns({ day: dayOf(year), nanoseconds: 0 }, 1);
      const ground = townsOnGround(rules, { from, to, all: [here] }, RADIUS);
      const isLivedIn = reachOn(here, dayOf(year)) > 0;
      if (isLivedIn) expect(ground.isInTown(middle), `${year}`).toBe(true);
      // The streets are left for the rest of the days of one page, and no longer.
      if (from > dayOf(end + 1)) expect(ground.isInTown(middle), `${year}`).toBe(false);
    }
  });

  test('and a village that gives way to the next one has the streets of the next one', () => {
    const { from, to } = daysOfTowns({ day: dayOf(1500), nanoseconds: 0 }, 1);
    const turns = Math.round(from + (to - from) / 5);
    const village = { ...hereOf(TOWNS.Rome as Told, 11), isVillage: true } as const;
    const before = {
      ...village,
      grew: [[from - 30_000, 90] as const, [turns - 1, 90] as const, [turns, 0] as const],
    };
    const after = { ...village, seed: 12, grew: [[turns, 90] as const] };
    const ground = townsOnGround(rules, { from, to, all: [before, after] }, RADIUS);
    expect(ground.day).toBe((from + to) / 2);
    expect(reachOn(before, ground.day)).toBe(0);
    expect(reachOn(after, ground.day)).toBe(90);
  });
});

describe('an old house stays until another one takes its place', () => {
  test.for(rules.regions)('%s', (region) => {
    const [at, coldest, warmest, rain] = PLACES[region] as readonly [Pair, number, number, number];
    const town = laid(
      {
        at,
        region,
        climate: [coldest, warmest, rain],
        grew: grew([1000, 200], [1500, 1300], [1850, 4000], [1900, 9000], [2020, 25_000]),
        year: 2020,
      },
      23,
    );
    // The part that was built between 1300 and 1500, whose narrow plots have no room for most houses of today.
    const suited = suitedIn(rules.houses, town.town.of);
    const quarters = town.quartersIn({ left: 900, right: 1150, low: -125, high: 125 });
    const manyIn = (year: number) => {
      const asked = { from: dayOf(year), to: dayOf(year) + 1 };
      return quarters.flatMap((quarter) => {
        const blocks = quarter.blocks.filter(({ isSquare }) => !isSquare);
        return blocks.flatMap((block) => housesIn(town.town, quarter, block, suited, styles, asked));
      }).length;
    };
    const [then, now] = [manyIn(1900), manyIn(2020)];
    expect(now).toBeGreaterThan(0.9 * then);
  });
});

describe('all the towns of the table', () => {
  let all: readonly TownHere[] = [];

  beforeAll(async () => {
    const { name, file } = await pageOfKnown(cosmos.knownGrounds[0] as KnownGround);
    const { value: page } = await unpacked(file);
    const { value } = page ? await contentIn(name, page) : {};
    if (!value || !('known' in value) || !value.known.towns) throw new Error('This page has no towns.');
    const { towns } = value.known;
    const known = new Map<number, number>();
    const given = {
      climate: onGrid(cosmos.climates[0] as Climate),
      // Here a day counts, because a plan and a town may begin in the same year.
      dayOf: (year: number) => {
        const words = `${year < 0 ? '-' : ''}${String(Math.abs(year)).padStart(4, '0')}-01-01`;
        const day = known.get(year) ?? dateOf(words).day;
        known.set(year, day);
        return day;
      },
    };
    const round = FACES.flatMap((_, face) => settledRound(towns, RADIUS, { face, level: 0, x: 0, y: 0 }));
    const once = new Map(round.map((town) => [town.at.join(), town]));
    all = [...once.values()].map((town) => asHere(town, given));
  });

  test('hardly one has the streets of something else, such as those of a village', () => {
    expect(all.length).toBeGreaterThan(8_000);
    const wrong = all.filter((town) => {
      const [first] = whenWithin(town, 1);
      if (!first) return false;
      const plan = laidOut(townOf(town, RADIUS), rules.plans).quarterAt(0, 0)?.plan;
      const one = suitedIn(rules.plans, town).find(({ of }) => of === plan);
      if (!plan || !one || one.share < 0.01) return true;
      return !isIn(plan.reach, furthestIn(town, { from: first.from, to: one.days.to }));
    });
    const told = wrong.map(({ at, region }) => `${region} ${at.map((degrees) => degrees.toFixed(1))}`);
    expect(wrong.length, told.slice(0, 20).join('; ')).toBeLessThan(all.length / 1_000);
  });

  test.for([1960, 1990, 2020])('nobody builds with straw in the middle of one in %i', (year) => {
    const day = dayOf(year);
    const ofStraw = new Set(
      rules.styles.filter(({ roof }) => roof.look === 'thatch').map(({ name }) => name),
    );
    expect(ofStraw.size).toBeGreaterThan(5);
    const strawy = all.filter((town) => {
      const reach = reachOn(town, day);
      if (reach < 700) return false;
      let [straw, sum] = [0, 0];
      for (const one of suitedIn(rules.houses, town)) {
        const often = oftenOn(one, day, reach) * (isIn(one.of.out, 0.2) ? 1 : HARDLY.inPlace);
        sum += often;
        if (ofStraw.has(one.of.style)) straw += often;
      }
      return straw > sum / 100;
    });
    expect(strawy.map(({ at, region }) => `${region} ${at.join()}`)).toEqual([]);
  });
});
