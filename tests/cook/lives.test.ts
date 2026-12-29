import { beforeAll, describe, expect, test } from 'vitest';
import {
  FACES_A_PAGE,
  type LivesEntry,
  REACH,
  SHAPES_A_PAGE,
  STAYS_A_PAGE,
  type Stays,
  type StaysPage,
} from '../../contract/lives.ts';
import { asWritten } from '../../contract/page-file.ts';
import type { PageLink, StaysHeader } from '../../contract/pages.ts';
import { type Direction, pixelAt, type Tile } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, spanBetween, spanOf } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { MOST_UNPACKED } from '../../cook/directory/heavy.ts';
import { livesOn, pagesOfStays } from '../../cook/lives/lives.ts';
import { levelKept } from '../../cook/lives/place.ts';
import type { Shape, Standing, Stands } from '../../cook/lives/standing.ts';
import { faultsIn } from '../../cook/prove.ts';
import { randomWholes } from '../random.ts';
import { type Cooked, cooked, copyOf, entriesAt, smallWorld } from './cooked.ts';
import { opened, staysNamed } from './loader.ts';
import { namesOn } from './names.ts';
import { crossed, directionAt, shareOf, tileAt, withLength } from './on-cube.ts';
import { type CookedLives, cookedLives, type Told, toldBy } from './stays.ts';
import {
  dateOf,
  type InTown,
  RADIUS,
  type Spot,
  TOWN_RELEASE,
  townCarried,
  townsfolk,
  wayTo,
  wideCity,
} from './town.ts';

const whole = randomWholes(1_818n);

/** Another place on the ball, no further from the first than what reaches so far may be seen over the ground. */
function besides(way: Direction, reach: number): Direction {
  const angle = (whole(0, 3_600) / 1_800) * Math.PI;
  const far = (whole(0, 1_000) / 1_000) * 0.99 * REACH * (reach / RADIUS);
  // Any two directions at right angles to the way will do.
  const aside = withLength(crossed(way, Math.abs(way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const above = crossed(way, aside);
  return withLength(
    [0, 1, 2].map((axis) => {
      const [out, x, y] = [way[axis], aside[axis], above[axis]] as [number, number, number];
      return out + far * (Math.cos(angle) * x + Math.sin(angle) * y);
    }) as [number, number, number],
  );
}

function isIn({ face, level, x, y }: Tile, place: Pick<Told, 'face' | 'across' | 'up'>): boolean {
  const tiles = 2 ** level;
  return place.face === face && Math.floor(place.across * tiles) === x && Math.floor(place.up * tiles) === y;
}

/** What has been cooked of a town, with all its pages of stays read. */
interface Opened {
  readonly onShelf: CookedLives;
  readonly pages: ReadonlyMap<string, OpenedPage>;
}

interface OpenedPage {
  readonly header: StaysHeader;
  readonly stays: Stays;
  readonly told: readonly Told[];
}

async function opening(onShelf: CookedLives): Promise<Opened> {
  const names = [...onShelf.there, ...onShelf.pages.map(({ name }) => name)];
  const open = await Promise.all(
    names.map(async (name) => {
      const page = await opened(onShelf.shelf, name);
      if (!('stays' in page)) throw new Error('This is no page of stays.');
      return [name, { ...page, told: toldBy(page.header, page.stays) }] as const;
    }),
  );
  return { onShelf, pages: new Map(open) };
}

/** Everybody that the pages for a tile have there on a date. */
async function thereIn({ onShelf, pages }: Opened, tile: Tile, date: ExactDate): Promise<Told[]> {
  const lives = { of: 'block:town/ball', ...onShelf.outside };
  const named = await staysNamed(onShelf.read, lives, tile, date);
  return named.flatMap(({ page }) => {
    const { stays, told } = pages.get(page) as OpenedPage;
    const reached = notchAt(stays.dates, date);
    return told.filter(({ start, end }) => start <= reached && reached < end);
  });
}

/** Looks for many of a town from beside them, and finds each. */
async function foundFromBeside(town: readonly InTown[], known: Opened, rounds: number): Promise<void> {
  for (let round = 0; round < rounds; round += 1) {
    const one = town[whole(0, town.length)] as InTown;
    const tile = tileAt(shareOf(besides(one.way, one.reach)), levelKept(RADIUS, one.size, 0) + whole(0, 6));
    const there = await thereIn(known, tile, one.life.start.date);
    expect(there.map(({ number }) => number)).toContain(one.number);
  }
}

/** Reads many tiles on many dates, and holds who is there against the recipe. It gives how many it has found. */
async function foundAgain(town: readonly InTown[], known: Opened, rounds: number): Promise<number> {
  const { coarsest, finest } = known.onShelf.outside;
  const places = town.map(({ way }) => shareOf(way));
  const sizes = Float64Array.from(town, ({ size }) => size);
  const isThere = (number: number, date: ExactDate) => {
    const { start, end } = (town[number] as InTown).life;
    return compareDates(start.date, date) <= 0 && (!end || compareDates(date, end.date) < 0);
  };
  let found = 0;
  for (let round = 0; round < rounds; round += 1) {
    const level = whole(coarsest, finest + 3);
    const tile = tileAt(places[whole(0, town.length)] as Told, level);
    const { life } = town[whole(0, town.length)] as InTown;
    // The very instant at which something comes or goes, one nanosecond before it, and one after.
    const at = whole(0, 2) === 0 ? (life.end?.date ?? TOWN_RELEASE.present) : life.start.date;
    const near = addSpan(at, spanOf(BigInt(whole(-1, 2))));
    // No view goes beyond the present.
    const date = compareDates(near, TOWN_RELEASE.present) > 0 ? TOWN_RELEASE.present : near;
    // What is kept under tiles of this level or of a coarser one is larger than a pixel of the next finer level.
    const least = pixelAt(RADIUS, level + 1);
    const expected = [...sizes.keys()].filter((number) => {
      return (sizes[number] as number) > least && isIn(tile, places[number] as Told) && isThere(number, date);
    });
    const there = await thereIn(known, tile, date);
    const inTile = there.filter((one) => (sizes[one.number] as number) > least && isIn(tile, one));
    expect(inTile.map(({ number }) => number).sort((a, b) => a - b)).toEqual(expected);
    expect(there.every(({ number }) => isThere(number, date))).toBe(true);
    found += expected.length;
  }
  return found;
}

describe('the town', { timeout: 60_000 }, () => {
  let town: readonly InTown[];
  let known: Opened;

  beforeAll(async () => {
    town = townsfolk();
    known = await opening(await cookedLives(town));
  });

  test('is found from beside it as well, by whoever looks at the ground that it leans over', async () => {
    await foundFromBeside(town, known, 2_000);
  });

  test('is found again, on any date and in any tile, by whoever reads the directory', async () => {
    expect(await foundAgain(town, known, 300)).toBeGreaterThan(10_000);
  });

  test('has no page that is too full, and nobody in more than three', () => {
    const copies = new Uint8Array(town.length);
    for (const { header, told } of known.pages.values()) {
      expect(header.entries).toBeLessThanOrEqual(STAYS_A_PAGE);
      expect(header.shapes).toBeLessThanOrEqual(SHAPES_A_PAGE);
      const faces = told.reduce((sum, { number }) => sum + (town[number]?.shape?.faces ?? 0), 0);
      expect(faces).toBeLessThanOrEqual(FACES_A_PAGE);
      for (const { number } of told) copies[number] = (copies[number] as number) + 1;
    }
    expect(copies.every((many) => many >= 1 && many <= 3)).toBe(true);
    expect(copies.reduce((sum, many) => sum + many, 0) / town.length).toBeLessThan(1.5);
    for (const { address, entries } of known.onShelf.directory) {
      expect(JSON.stringify(asWritten(address, entries)).length).toBeLessThan(MOST_UNPACKED);
    }
  });

  test('says the same of whoever lies in two pages, in both of them', () => {
    const seen = new Map<number, unknown>();
    for (const { header, told } of known.pages.values()) {
      // Each page counts along its own dates, and has a list of models of its own.
      for (const { start: _, end: __, began: ___, model, ...one } of told) {
        const same = { ...one, model: header.models[model] };
        if (seen.has(one.number)) expect(same).toEqual(seen.get(one.number));
        seen.set(one.number, same);
      }
    }
    expect(seen.size).toBe(town.length);
  });

  test('stands where the recipe says, turned as it says', () => {
    for (const { header, told } of known.pages.values()) {
      const one = told[whole(0, told.length)] as Told;
      const { way, facing, size, height } = town[one.number] as InTown;
      const { face, across, up } = one;
      expect(face).toBe(shareOf(way).face);
      const at = directionAt(face, across, up);
      const off = Math.hypot(...at.map((along, axis) => along - (way[axis] as number)));
      expect(off * RADIUS).toBeLessThan(size / 1_000);
      expect(Math.abs(one.height - height)).toBeLessThanOrEqual(1 / 1_024);
      // Upward in the tile is a little further up on the face, and to the right of that is the turn.
      const further = directionAt(face, across, up + 1e-7);
      const ahead = further.map((along, axis) => (along - (at[axis] as number)) * 1e7) as [
        number,
        number,
        number,
      ];
      const angle = (one.turn / 65_536) * 2 * Math.PI;
      const right = crossed(ahead, at);
      const faces = ahead.map(
        (along, axis) => Math.cos(angle) * along + Math.sin(angle) * (right[axis] as number),
      );
      const [toward, long] = [
        faces.reduce((sum, along, axis) => sum + along * (facing[axis] as number), 0),
        Math.hypot(...faces),
      ];
      expect(toward / long).toBeGreaterThan(1 - 1e-7);
      expect(header.plate).toBe('none');
    }
  });

  test('gets the same names on every machine', async () => {
    await expect(namesOn(known.onShelf.shelf)).toMatchFileSnapshot('names/town.txt');
  });
});

test('a town whose pages were made at three times is found again as one that was cooked at once', async () => {
  const town = townsfolk(20_000);
  // The large ones, those in the west, and all others. So the three differ in how deep they go, and in where they lie.
  const [large = [], ...others] = [0, 1, 2].map((part) => {
    return town.filter(({ size, spot }) => part === (size > 20 ? 0 : spot[0] < 0 ? 1 : 2));
  });
  for (const some of [large, ...others]) expect(some.length).toBeGreaterThan(200);
  const known = await opening(await cookedLives(large, ...others));
  expect(await foundAgain(town, known, 200)).toBeGreaterThan(1_000);
  await foundFromBeside(town, known, 500);
}, 60_000);

test('a city whose wide tiles are cut by date, and whose narrow ones are not, is found again as well', async () => {
  const city = wideCity();
  const known = await opening(await cookedLives(city));
  const { together, starts } = known.onShelf.outside.pieces;
  expect(starts.length).toBeGreaterThan(1);
  expect(new Set(together).size).toBeGreaterThan(1);
  expect(await foundAgain(city, known, 400)).toBeGreaterThan(1_000);
  await foundFromBeside(city, known, 500);
}, 60_000);

test('whatever comes out in every picture that shows the ground is kept under tiles of one level', async () => {
  const life = { start: { date: dateOf(1_800), doubt } };
  const model = { page: 'a'.repeat(32), bytes: 100 };
  // From 50 metres to 3 km, a hundred of each size.
  const large = townsfolk(3_000)
    .slice(0, 700)
    .map(({ shape: _, ...one }, at): Standing => {
      const size = 50 * 2 ** (at % 7);
      return { ...one, life, size, reach: size, model };
    });
  const { coarsest, finest } = (await cookedLives(large)).outside;
  expect([coarsest, finest]).toEqual([levelKept(RADIUS, 50, 50), levelKept(RADIUS, 50, 50)]);
});

describe('where faces of the cube meet', { timeout: 60_000 }, () => {
  test('everybody is found from the other face too', async () => {
    const corners: readonly Direction[] = [
      [1, 1, 0],
      [1, 0, -1],
      [1, 1, 1],
      [-1, 1, 1],
    ];
    const standing = townsfolk(3_000)
      .slice(0, 400)
      .map((one, at): Standing => {
        const corner = withLength(corners[at % corners.length] as Direction);
        const size = 2 ** (whole(0, 1_200) / 100);
        return { ...one, size, reach: size, way: besides(corner, whole(0, 2) * 4_000) };
      });
    const { outside, pages, shelf, read } = await cookedLives(standing);
    const numbers = new Map<string, readonly number[]>();
    for (const { name } of pages) {
      const page = await opened(shelf, name);
      if ('stays' in page)
        numbers.set(
          name,
          toldBy(page.header, page.stays).map((told) => told.number),
        );
    }
    const lives = { of: 'block:town/ball', ...outside };
    let across = 0;
    for (const [number, { way, size, life }] of standing.entries()) {
      for (let round = 0; round < 20; round += 1) {
        const at = shareOf(besides(way, size));
        const tile = tileAt(at, levelKept(RADIUS, size, 0) + whole(0, 4));
        const named = await staysNamed(read, lives, tile, life.start.date);
        expect(named.flatMap(({ page }) => numbers.get(page))).toContain(number);
        if (at.face !== shareOf(way).face) across += 1;
      }
    }
    expect(across).toBeGreaterThan(200);
  });
});

const doubt = spanOf(0n);

/** The five bytes that tell a test the number of a stay. */
const numbered = (number: number) => Uint8Array.of(number, 0, 0, 0, 0);

/** Cooks a few that stand somewhere, and tells of them in the order of their numbers, each with its dates. */
async function toldOf(standing: readonly Standing[]) {
  const { shelf, pages, directory } = await cookedLives(standing);
  const all = await Promise.all(
    pages.map(async ({ name }) => {
      const page = await opened(shelf, name);
      if (!('stays' in page)) throw new Error('This is no page of stays.');
      const { header, stays } = page;
      return toldBy(header, stays).map((one) => {
        return { ...one, header, dates: [stays.dates[one.start], stays.dates[one.end]] };
      });
    }),
  );
  return { told: all.flat().sort((a, b) => a.number - b.number), directory };
}

/** All that a directory says of pages of stays. */
function named(directory: CookedLives['directory']): readonly StaysPage[] {
  return directory.flatMap(({ entries }) => (entries as readonly LivesEntry[]).flatMap(({ pages }) => pages));
}

describe('a smaller town', { timeout: 60_000 }, () => {
  const town = townsfolk(6_000);
  const namesOf = async (standing: readonly Standing[]) => {
    return (await livesOn(townCarried(standing), TOWN_RELEASE))?.pages.map(({ name }) => name) ?? [];
  };

  test('gets the same pages in whatever order its recipes stand', async () => {
    const shuffled = town
      .map((one) => ({ one, at: whole(0, 1_000_000) }))
      .sort((a, b) => a.at - b.at)
      .map(({ one }) => one);
    expect((await namesOf(shuffled)).sort()).toEqual((await namesOf(town)).sort());
  });

  test('has each of its pages once where all of it lasts through a cut in time', async () => {
    const start = { date: dateOf(1_800), doubt };
    const lasting = town.map((one): Standing => ({ ...one, life: { start } }));
    const names = await namesOf(lasting);
    expect(names.length).toBeGreaterThan(10);
    expect(new Set(names).size).toBe(names.length);
    // One that comes later parts the dates of its own page alone.
    const later = { start: { date: dateOf(1_900), doubt } };
    const [first, ...others] = lasting as [Standing, ...Standing[]];
    const { list } = await pagesOfStays(townCarried([{ ...first, life: later }, ...others]), TOWN_RELEASE);
    const pages = list.pages.map(({ entry }) => entry.page);
    expect(pages.length - new Set(pages).size).toBeLessThanOrEqual(1);
  });

  test('keeps the names of nearly all its pages when one more comes', async () => {
    const before = await namesOf(town);
    const others = townsfolk(6_000, 7n);
    for (let round = 0; round < 20; round += 1) {
      const after = new Set(await namesOf([...town, others[whole(0, others.length)] as InTown]));
      expect(before.filter((name) => !after.has(name)).length).toBeLessThanOrEqual(3);
    }
  });

  test('keeps what a tree has by chance, and how long it lasts, while the tree is told in eight steps', async () => {
    const [{ model, ...one }] = town.filter(({ life }) => life.end) as [InTown];
    const grown = (at: number) => ({
      date: addSpan(dateOf(1_200), { days: 1_800 * at, nanoseconds: 0 }),
      doubt,
    });
    const whole = { start: grown(0), end: grown(8) };
    const steps = Array.from({ length: 8 }, (_, step): Standing => {
      const life = { start: grown(step), end: grown(step + 1) };
      return { ...one, model: model as PageLink, life, whole, size: 2 + 1.5 * step, own: numbered(step) };
    });
    const { told, directory } = await toldOf(steps);
    expect(new Set(told.map(({ chance }) => chance)).size).toBe(1);
    expect(new Set(told.map(({ lasts }) => lasts))).toEqual(new Set([Math.fround(8 * 1_800 * 86_400)]));
    // Each comes and goes at its own time.
    expect(told.map(({ dates }) => dates)).toEqual(
      steps.map(({ life }) => [life.start.date, life.end?.date]),
    );
    for (const { longest } of named(directory)) expect(longest).toEqual({ days: 8 * 1_800, nanoseconds: 0 });
    // A tree that stands still is there for good in every step that it has gone through.
    const still = await toldOf(steps.map((step) => ({ ...step, whole: { start: grown(0) } })));
    expect(still.told.every(({ lasts }) => lasts > 1e30)).toBe(true);
    for (const page of named(still.directory)) expect(page).not.toHaveProperty('longest');
  });

  test('says of whoever is a thing of the tree which one, in each page that holds it, and of nobody else', async () => {
    const things = new Map([
      [7, 'block:town/temple'],
      [640, 'block:town/well'],
      [5_999, 'block:town/oak'],
    ]);
    const withThings = town.map((one) => {
      const id = things.get(one.number);
      return id ? { ...one, id } : one;
    });
    const { shelf, pages } = await cookedLives(withThings);
    const without = new Set(await namesOf(town));
    const found = new Set<number>();
    for (const { name } of pages) {
      const page = await opened(shelf, name);
      if (!('stays' in page)) throw new Error('This is no page of stays.');
      const { header, stays } = page;
      const said = toldBy(header, stays).flatMap(({ number }, row) => {
        const id = things.get(number);
        if (id) found.add(number);
        return id ? [{ row, id }] : [];
      });
      // A page with none of them is the very page that it was.
      if (said.length === 0) expect(without).toContain(name);
      expect(header.things ?? []).toEqual(said);
    }
    expect(found.size).toBe(things.size);
  });

  test('is not cooked where a page could not hold it, and the message says why', async () => {
    const [one] = town as readonly [InTown];
    const { model: _, ...rest } = one;
    const shape = { bytes: new Uint8Array(70_000), faces: 12 };
    await expect(namesOf([{ ...rest, shape }])).rejects.toThrow(
      'Something on "block:town/ball" has a shape of 70000 bytes with 12 faces. A page holds 65536 bytes and 8192 faces. Make it simpler, or cut it in two.',
    );
    await expect(namesOf([{ ...one, height: 40_000 }, one])).rejects.toThrow(
      'The ground on "block:town/ball" rises by',
    );
  });

  test('is not cooked where a spot is too full, and each such spot is told with its place, its dates and its count', async () => {
    const [first] = town as readonly [InTown];
    const at = (day: number) => ({ date: addSpan(dateOf(1_000), { days: day, nanoseconds: 0 }), doubt });
    const crowd = (many: number, spot: Spot, from: number, to?: number) => {
      const life = { start: at(from), ...(to !== undefined && { end: at(to) }) };
      return Array.from({ length: many }, (): Standing => ({ ...first, way: wayTo(spot), life }));
    };
    const said = await refusal([
      ...crowd(600, [0, 0], 0),
      ...crowd(1_100, [500, 0], 0, 200),
      ...crowd(512, [0, 900], 0),
    ]);
    const [still, brief, ...more] = said.split('\n\n').sort((a, b) => a.length - b.length);
    const room =
      'One page has to hold them all, and it has room for 512 things, 65,536 bytes, 8,192 faces and 255 models. Give them places of their own.';
    expect(still).toBe(
      `On one spot of "block:town/ball", at longitude 100, latitude 20, 600 things stand at some time from 0999-12-31 00:00:00 until 2000-01-01 00:00:00. They have 0 bytes of shapes, 0 faces and 1 model. ${room}`,
    );
    // 500 m to the east is 0.0061 degrees there.
    expect(brief).toContain(
      'at longitude 100.0061, latitude 20, 1,100 things stand at some time from 0999-12-31 00:00:00 until 1000-07-19 00:00:00.',
    );
    expect(more).toEqual([]);
    // Few things are too much as well, where their shapes are heavy.
    const { model: _, ...rest } = first;
    const shape = { bytes: new Uint8Array(40_000), faces: 12 };
    expect(await refusal([rest, rest].map((one) => ({ ...one, shape })))).toContain(
      '2 things stand at some time from',
    );
  });

  test('is not cooked where things are older than the release, and each is told with its place and its date', async () => {
    const [first] = town as readonly [InTown];
    const early = Array.from({ length: 13 }, (_, at): Standing => {
      const date = addSpan(TOWN_RELEASE.start, { days: -1 - at, nanoseconds: 0 });
      return { ...first, way: wayTo([0, 0]), life: { start: { date, doubt } } };
    });
    const said = (await refusal([...early, first])).split('\n\n');
    expect(said).toHaveLength(11);
    // The earliest comes first.
    expect(said[0]).toMatch(
      /^Something stands on "block:town\/ball" from -\d+-\d\d-\d\d 00:00:00, at longitude 100, latitude 20\. The release starts later than that, on -\d+-\d\d-\d\d 00:00:00\. Give it a later start\.$/,
    );
    expect(said.at(-1)).toBe('There are 3 more like these.');
  });

  /** The words with which the cook refuses a town. */
  async function refusal(standing: readonly Standing[]): Promise<string> {
    const said = await namesOf(standing).catch((error: Error) => error);
    expect(said).toBeInstanceOf(CannotCook);
    return (said as Error).message;
  }
});

describe('a world with a town on it', { timeout: 60_000 }, () => {
  const world = smallWorld();
  const { present, start } = world.release;
  const town = townsfolk(3_000);
  /** It stands in for the models, whose pages nobody has made. */
  const hut = town.find(({ shape }) => shape)?.shape as Shape;
  /** What came to the town in its last 700 years, with those years shifted to where this world has them. */
  const standing = town.flatMap(({ life, model: _, ...one }): Standing[] => {
    const moved = ({ date, doubt }: DateWithDoubt) => {
      return { date: addSpan(date, spanBetween(TOWN_RELEASE.present, present)), doubt };
    };
    const from = moved(life.start);
    if (compareDates(from.date, addSpan(start, { days: 110_000, nanoseconds: 0 })) < 0) return [];
    const shape = one.shape ?? hut;
    return [{ ...one, shape, life: { start: from, ...(life.end && { end: moved(life.end) }) } }];
  });
  const stands: Stands = (_, of) => {
    if (of !== 'block:small/globe') return [];
    return [{ value: { ...townCarried(standing), of, radius: 1e6 }, from: ['the town'] }];
  };
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world, undefined, undefined, stands);
  });

  test('is proved: each page is two requests away, and none is missing or too many', async () => {
    const pages = whole.record.makings.filter(({ sort }) => sort === 'stays' || sort === 'lives');
    expect(pages.length).toBeGreaterThan(10);
    expect(await faultsIn(world, whole.shelf, stands)).toEqual(
      await faultsIn(world, (await cooked(world)).shelf),
    );
  });

  test('is not proved where the outside of its globe forgets the town', async () => {
    const { shelf } = await cooked(world);
    const said = 'The outside of "block:small/globe" does not say that anything stands on its plate "none".';
    expect(await faultsIn(world, shelf, stands)).toContain(said);
  });

  test('is not proved where a page of stays, or one of the directory for them, is gone', async () => {
    for (const sort of ['stays', 'lives']) {
      const making = whole.record.makings.find((making) => making.sort === sort);
      const [name = ''] = making?.pages ?? [];
      const shelf = copyOf(whole.shelf);
      shelf.take(name);
      const faults = await faultsIn(world, shelf, stands);
      expect(faults).toContain(`The directory leads to page ${name}, and there is none.`);
    }
  });

  test('tells in the outside of its globe between which levels something stands, and from when on', async () => {
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of: 'block:small/globe' });
    const outside = entry?.way.find(({ id }) => id === 'block:small/globe');
    expect(outside?.lives).toHaveLength(1);
    const first = standing.map(({ life }) => life.start.date).sort(compareDates)[0];
    expect(outside?.lives?.[0]?.pieces.starts[0]).toEqual(first);
    expect(outside?.lives?.[0]?.plate).toBe('none');
  });

  test('comes out the same after an earlier cook', async () => {
    const again = await cooked(world, undefined, whole, stands);
    expect([...again.shelf.names()].sort()).toEqual([...whole.shelf.names()].sort());
    expect(again.record).toEqual(whole.record);
  });
});
