import { describe, expect, test } from 'vitest';
import { GUTTER } from '../../contract/grids.ts';
import { ACROSS_COLOUR } from '../../contract/pictures.ts';
import { TILE_PIXELS } from '../../contract/tiles.ts';
import { light, lookedUp, type Sheet, sheetsOf } from './sheets.ts';

/*
 * New York has the finest pictures of the Earth, because the way down leads into it. A pixel of level 5 is 1.2 km wide,
 * and one of level 12 is 9.5 m wide. A person who zooms sees all of them, one after another. So each has to have the
 * colours of the one before it, and to lie in the same place, or the ground would jump.
 */

const [COARSEST, FINEST] = [5, 12] as const;
const levels = new Map(
  Array.from({ length: FINEST - COARSEST + 2 }, (_, nth) => COARSEST - 1 + nth).map((level) => [
    level,
    sheetsOf('earth', level),
  ]),
);
const at = (level: number) => levels.get(level) as readonly Sheet[];
type Place = readonly [lon: number, lat: number];

/** The mean colour of the land in a square of a tile, from its left and its top, or nothing where most of it is water. */
function meanIn(tile: Uint8Array, left: number, top: number, side: number): readonly number[] | undefined {
  const [sum, count] = [[0, 0, 0], { land: 0 }];
  for (let down = top; down < top + side; down += 1) {
    for (let right = left; right < left + side; right += 1) {
      const pixel = 4 * ((GUTTER + down) * ACROSS_COLOUR + GUTTER + right);
      // A pixel at the shore is half water.
      if ((tile[pixel + 3] as number) < 140) continue;
      for (const part of [0, 1, 2]) sum[part] = (sum[part] as number) + (tile[pixel + part] as number);
      count.land += 1;
    }
  }
  return count.land > 0.6 * side ** 2 ? sum.map((part) => part / count.land) : undefined;
}

/** How far each tile of a level is in its mean colour from the quarter of the coarser tile that shows the same ground. */
function stepsInto(finer: readonly Sheet[], coarser: readonly Sheet[]): readonly (readonly number[])[] {
  return finer.flatMap((sheet) =>
    sheet.tiles.flatMap((tile, nth) => {
      const x = sheet.x + (nth % sheet.across);
      const y = sheet.y + sheet.up - 1 - Math.floor(nth / sheet.across);
      const [over, half] = [[Math.floor(x / 2), Math.floor(y / 2)] as const, TILE_PIXELS / 2];
      const parent = coarser.find((one) => {
        const [column, row] = [over[0] - one.x, over[1] - one.y];
        return one.face === sheet.face && column >= 0 && column < one.across && row >= 0 && row < one.up;
      });
      if (!parent) return [];
      const above = parent.tiles[
        (parent.up - 1 - (over[1] - parent.y)) * parent.across + over[0] - parent.x
      ] as Uint8Array;
      const mine = meanIn(tile, 0, 0, TILE_PIXELS);
      const theirs = meanIn(above, (x % 2) * half, (1 - (y % 2)) * half, half);
      return mine && theirs ? [mine.map((part, one) => part - (theirs[one] as number))] : [];
    }),
  );
}

describe('the colours of the ground', () => {
  test.each([6, 7, 8, 9, 10, 11, 12])('of level %i are those of the level over it', (level) => {
    const steps = stepsInto(at(level), at(level - 1));
    expect(steps.length).toBeGreaterThan(40);
    // Out of 255. Nobody sees one step, and hardly anybody three.
    for (const part of [0, 1, 2]) {
      const mean = steps.reduce((sum, step) => sum + (step[part] as number), 0) / steps.length;
      expect(Math.abs(mean)).toBeLessThan(1);
    }
    expect(Math.max(...steps.flat().map(Math.abs))).toBeLessThan(3);
  });

  test('of level 5 are near those of the globe, which was seen in another summer', () => {
    const steps = stepsInto(at(5), at(4));
    for (const part of [0, 1, 2]) {
      const mean = steps.reduce((sum, step) => sum + (step[part] as number), 0) / steps.length;
      expect(Math.abs(mean)).toBeLessThan(4);
    }
  });
});

describe('the looks of the ground before today', () => {
  // Nobody took these pictures. The finer levels know more of the land than the coarser ones, so they step further apart.
  test.each([1600, 1840, 1950])('of the year %i keep their colours from level to level', (year) => {
    const looks = [6, 7, 8, 9, 10, 11].map((level) => sheetsOf('earth', level, year));
    for (const [nth, finer] of looks.slice(1).entries()) {
      const steps = stepsInto(finer, looks[nth] as readonly Sheet[]);
      expect(steps.length).toBeGreaterThan(25);
      for (const part of [0, 1, 2]) {
        const mean = steps.reduce((sum, step) => sum + (step[part] as number), 0) / steps.length;
        expect(Math.abs(mean)).toBeLessThan(3);
      }
      expect(Math.max(...steps.flat().map(Math.abs))).toBeLessThan(13);
    }
  });

  test('show Manhattan as woods in 1600, and as a town at its southern end in 1840', () => {
    const [downtown, uptown] = [
      [-74.0085, 40.7105],
      [-73.945, 40.81],
    ] as const satisfies readonly Place[];
    const isGreen = ([red = 0, green = 0, blue = 0]: readonly number[]) => green > red && green > blue;
    const [before, then] = [1600, 1840].map((year) => sheetsOf('earth', 10, year)) as [
      readonly Sheet[],
      readonly Sheet[],
    ];
    expect([downtown, uptown].map(([lon, lat]) => isGreen(lookedUp(before, lon, lat, 2)))).toEqual([
      true,
      true,
    ]);
    expect([downtown, uptown].map(([lon, lat]) => isGreen(lookedUp(then, lon, lat, 2)))).toEqual([
      false,
      true,
    ]);
  });
});

test('every level has land and water where they are', () => {
  const [land, water] = [127.5, 127.5];
  // Places that anybody can look up on a map. The second list is for the levels that are fine enough to tell them.
  const wide = { 'New Jersey': [-74.5, 40.5], 'Long Island': [-73.1, 40.85] } as const;
  const sea = { Atlantic: [-73.3, 40.3], 'Long Island Sound': [-73.1, 41.05] } as const;
  for (const level of [5, 6, 7]) {
    for (const [name, [lon, lat]] of Object.entries(wide)) {
      expect(lookedUp(at(level), lon, lat)[3], `${name} at level ${level}`).toBeGreaterThan(land);
    }
    for (const [name, [lon, lat]] of Object.entries(sea)) {
      expect(lookedUp(at(level), lon, lat)[3], `${name} at level ${level}`).toBeLessThan(water);
    }
  }
  const near = {
    'Governors Island': [-74.0165, 40.6895],
    'the Great Lawn in Central Park': [-73.9665, 40.7813],
    'the airport named after Kennedy': [-73.785, 40.645],
  } as const;
  const wet = { 'the Upper Bay': [-74.045, 40.665], 'the Hudson': [-74.012, 40.765] } as const;
  for (const level of [10, 11, 12]) {
    for (const [name, [lon, lat]] of Object.entries(near)) {
      expect(lookedUp(at(level), lon, lat)[3], `${name} at level ${level}`).toBeGreaterThan(land);
    }
    for (const [name, [lon, lat]] of Object.entries(wet)) {
      expect(lookedUp(at(level), lon, lat)[3], `${name} at level ${level}`).toBeLessThan(water);
    }
  }
  // Liberty Island is 300 m long.
  expect(lookedUp(at(12), -74.0445, 40.6892)[3]).toBeGreaterThan(land);
  expect(lookedUp(at(12), -74.0445, 40.6855)[3]).toBeLessThan(water);
});

describe('Manhattan', () => {
  /** So many places on a line, moved to its right by so many metres. */
  function along([from, to]: readonly [Place, Place], aside: number, many = 120): readonly Place[] {
    const narrower = Math.cos((from[1] * Math.PI) / 180);
    const [east, north] = [(to[0] - from[0]) * narrower, to[1] - from[1]];
    const off = aside / 111_195 / Math.hypot(east, north);
    return Array.from({ length: many }, (_, nth): Place => {
      const share = (nth + 0.5) / many;
      return [
        from[0] + (to[0] - from[0]) * share + (north * off) / narrower,
        from[1] + north * share - east * off,
      ];
    });
  }
  const colour = (place: Place) => lookedUp(at(12), ...place);
  const isGreen = (place: Place) => {
    const [red = 0, green = 0, blue = 0] = colour(place);
    return green > red && green > blue;
  };
  const share = (places: readonly Place[], holds: (place: Place) => boolean) => {
    return places.filter(holds).length / places.length;
  };

  test('has Central Park between its four corners, and the town begins beside them', () => {
    // The circles and squares at its corners, from the south-west round to the north-west.
    const [one, two, three, four] = [
      [-73.9819, 40.7681],
      [-73.973, 40.7644],
      [-73.9494, 40.7968],
      [-73.958, 40.8003],
    ] as const satisfies readonly Place[];
    for (const [from, to] of [
      [one, two],
      [two, three],
      [three, four],
      [four, one],
    ] as const) {
      // Going round this way the park lies to the left. A museum and a few lakes and playing fields lie in it.
      expect(share(along([from, to], -90), isGreen)).toBeGreaterThan(0.6);
      expect(share(along([from, to], 90), isGreen)).toBeLessThan(0.3);
    }
  });

  test('has its avenues as dark lines between paler roofs', () => {
    // Two stretches of 3 km. Where nothing but blots is drawn, all lines beside each other are equally light.
    const avenues = [
      [
        [-73.9743, 40.7506],
        [-73.9542, 40.779],
      ],
      [
        [-74.0049, 40.7449],
        [-73.9925, 40.7616],
      ],
    ] as const;
    for (const avenue of avenues) {
      const lines = Array.from({ length: 17 }, (_, nth) => 10 * nth - 80).map((aside) => {
        const places = along(avenue, aside);
        return places.reduce((sum, place) => sum + light(colour(place)), 0) / places.length;
      });
      expect(Math.max(...lines) - Math.min(...lines)).toBeGreaterThan(6);
    }
  });

  test('has no ponds between its towers, where their shadows are as dark as water', () => {
    // Midtown, from 34th to 59th Street and from Eighth to Third Avenue.
    const [south, north] = [
      [-73.9933, 40.7525],
      [-73.982, 40.768],
    ] as const satisfies readonly Place[];
    const places = Array.from({ length: 40 }, (_, nth) => 40 * nth).flatMap((aside) => {
      return along([south, north], aside, 40);
    });
    expect(share(places, (place) => (colour(place)[3] as number) < 128)).toBe(0);
  });
});
