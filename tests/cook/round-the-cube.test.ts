import { beforeAll, expect, test } from 'vitest';
import type { StaysPage } from '../../contract/lives.ts';
import type { Direction } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { directoryOn } from '../../cook/directory/reader.ts';
import { livesOn } from '../../cook/lives/lives.ts';
import { levelKept } from '../../cook/lives/place.ts';
import { directoryPage } from '../../cook/page.ts';
import { shelfInMemory } from '../../cook/shelf.ts';
import { randomWholes } from '../random.ts';
import { readOnce } from './cooked.ts';
import { opened, staysNamed } from './loader.ts';
import { crossed, directionAt, type OnFace, shareOf, tileAt, withLength } from './on-cube.ts';
import { type Told, toldBy } from './stays.ts';
import { type InTown, RADIUS, TOWN_RELEASE, townCarried, townsfolk } from './town.ts';

/*
 * What stands where a cook goes wrong most easily: round both poles, the date line, and each edge and corner where faces
 * of the cube meet, below the ball and far above it, on two plates and on none. It is held against a plain search.
 */

const whole = randomWholes(134n);
const PLATES = ['north', 'south', 'none'] as const;

/** The middle of each side of the cube, of each edge and of each corner. Two are the poles, and one lies on the date line. */
const SPOTS = [-1, 0, 1].flatMap((x) => {
  return [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Direction => [x, y, z]));
});

/** How high the ground lies over the ball, in metres. It rises by less than 4 m round a spot. */
const GROUNDS = [-430.7, -0.3, 0, 12.4, 40_000];

interface Placed extends InTown {
  readonly plate: string;
  /** Its place, by the angles of the machine. */
  readonly on: OnFace;
}

/** Forty round each spot, at most 10 km away and mostly far closer. The first of them stand right on it. */
function roundTheCube(): Placed[] {
  const all = townsfolk(6_000);
  const spots = SPOTS.filter((spot) => spot.some((along) => along !== 0));
  return spots.flatMap((spot, of) => {
    const middle = withLength(spot);
    return Array.from({ length: 40 }, (_, at): Placed => {
      const one = all[(of * 40 + at) * 5] as InTown;
      const far = at < PLATES.length ? 0 : 10 ** (whole(-500, 401) / 100) / RADIUS;
      const way = beside(middle, far);
      return {
        ...one,
        way,
        // What this has toward the sky does not count.
        facing: withLength([whole(-99, 100), whole(-99, 100), whole(-99, 100) + 0.5]),
        height: (GROUNDS[of % GROUNDS.length] as number) + whole(0, 4_000) / 1_000,
        plate: PLATES[at % PLATES.length] as string,
        on: shareOf(way),
      };
    });
  });
}

/** Another direction, so many radians from the first. */
function beside(way: Direction, far: number): Direction {
  if (far === 0) return way;
  const angle = (whole(0, 3_600) / 1_800) * Math.PI;
  const aside = withLength(crossed(way, Math.abs(way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const above = crossed(way, aside);
  const along = (axis: 0 | 1 | 2) => {
    return way[axis] + far * (Math.cos(angle) * aside[axis] + Math.sin(angle) * above[axis]);
  };
  return withLength([along(0), along(1), along(2)]);
}

/** Everybody that the pages have on a plate, in a tile on a date, by whoever goes by the outside and the directory. */
type Finder = (plate: string, on: OnFace, level: number, date: ExactDate) => Promise<Told[]>;

const standing = roundTheCube();
const numbered = new Map(standing.map((one) => [one.number, one]));
let found: Finder;

beforeAll(async () => {
  const shelf = shelfInMemory();
  const outsides = new Map<string, NonNullable<Awaited<ReturnType<typeof livesOn>>>['outside']>();
  for (const plate of PLATES) {
    const own = standing.filter((one) => one.plate === plate);
    const lives = await livesOn({ ...townCarried(own), plate }, TOWN_RELEASE);
    if (!lives) throw new Error('Nothing stands here.');
    outsides.set(plate, lives.outside);
    for (const page of lives.pages) shelf.put(page);
    for (const page of lives.directory) shelf.put(await directoryPage(page));
  }
  const read = readOnce(directoryOn(shelf, TOWN_RELEASE.name));
  const pages = new Map<string, { readonly dates: readonly ExactDate[]; readonly told: readonly Told[] }>();
  const pageOf = async ({ page }: StaysPage) => {
    const known = pages.get(page);
    if (known) return known;
    const content = await opened(shelf, page);
    if (!('stays' in content)) throw new Error('This is no page of stays.');
    const { header, stays } = content;
    const opens = { dates: stays.dates, told: toldBy(header, stays) };
    pages.set(page, opens);
    return opens;
  };
  found = async (plate, on, level, date) => {
    const outside = outsides.get(plate);
    if (!outside) throw new Error(`Nothing stands on the plate ${plate}.`);
    const named = await staysNamed(read, { of: 'block:town/ball', ...outside }, tileAt(on, level), date);
    const there = await Promise.all(
      named.map(async (page) => {
        const { dates, told } = await pageOf(page);
        const reached = notchAt(dates, date);
        return told.filter(({ start, end }) => start <= reached && reached < end);
      }),
    );
    return there.flat();
  };
}, 60_000);

function isThere({ life: { start, end } }: Placed, date: ExactDate): boolean {
  return compareDates(start.date, date) <= 0 && (!end || compareDates(date, end.date) < 0);
}

test('everybody round the poles, the edges and the corners is found where and when they stand, on their own plate', async () => {
  let many = 0;
  for (const one of standing) {
    const { life, on, plate, size } = one;
    const level = levelKept(RADIUS, size, 0) + whole(0, 3);
    const tile = tileAt(on, level);
    // The instant at which it comes or goes, and one nanosecond before it.
    for (const date of [life.start.date, ...(life.end ? [life.end.date] : [])]) {
      for (const at of [date, addSpan(date, spanOf(-1n))]) {
        const there = await found(plate, on, level, at);
        const numbers = there.map(({ number }) => number);
        expect(new Set(numbers).size).toBe(numbers.length);
        expect(numbers.filter((number) => numbered.get(number)?.plate !== plate)).toEqual([]);
        expect(numbers.filter((number) => !isThere(numbered.get(number) as Placed, at))).toEqual([]);
        const expected = standing.filter((other) => {
          if (other.plate !== plate || !isThere(other, at) || levelKept(RADIUS, other.size, 0) > level)
            return false;
          const its = tileAt(other.on, level);
          return its.face === tile.face && its.x === tile.x && its.y === tile.y;
        });
        expect(numbers).toEqual(expect.arrayContaining(expected.map(({ number }) => number)));
        many += expected.length;
      }
    }
  }
  expect(many).toBeGreaterThan(2_000);
});

test('each of them stands as the recipe says there: its place, its height and the way that it faces', async () => {
  for (const { life, on, plate, size, number, way, height, facing } of standing) {
    const there = await found(plate, on, levelKept(RADIUS, size, 0), life.start.date);
    const told = there.find((one) => one.number === number) as Told;
    expect(Math.abs(told.height - height)).toBeLessThanOrEqual(1 / 1_024);
    const at = directionAt(told.face, told.across, told.up);
    const off = Math.hypot(at[0] - way[0], at[1] - way[1], at[2] - way[2]);
    expect(off * RADIUS).toBeLessThan(size / 1_000);
    // Upward in the tile is a little further up on the face, and the turn goes to the right of that.
    const further = directionAt(told.face, told.across, told.up + 1e-7);
    const ahead = withLength([further[0] - at[0], further[1] - at[1], further[2] - at[2]]);
    const right = crossed(ahead, at);
    const angle = (told.turn / 65_536) * 2 * Math.PI;
    const faces = ([0, 1, 2] as const).map((axis) => {
      return Math.cos(angle) * ahead[axis] + Math.sin(angle) * right[axis];
    });
    const high = facing[0] * way[0] + facing[1] * way[1] + facing[2] * way[2];
    const level = withLength(
      [0, 1, 2].map((axis) => (facing[axis] as number) - high * (way[axis] as number)) as never,
    );
    const toward = level.reduce((sum, along, axis) => sum + along * (faces[axis] as number), 0);
    expect(toward).toBeGreaterThan(1 - 1e-6);
  }
});
