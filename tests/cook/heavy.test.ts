import { describe, expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import { type LivesEntry, OWN_BYTES, type StaysPage } from '../../contract/lives.ts';
import { nameAt } from '../../contract/pages.ts';
import type { Direction } from '../../contract/tiles.ts';
import { piecesOver } from '../../contract/tiles-by-date.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, spanBetween } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { pageTooLarge } from '../../cook/directory/heavy.ts';
import type { Standing, Stands } from '../../cook/lives/standing.ts';
import { directoryPage } from '../../cook/page.ts';
import { faultsIn } from '../../cook/prove.ts';
import { cooked, copyOf, entriesAt, smallWorld } from './cooked.ts';
import { shareOf, tileAt } from './on-cube.ts';
import { cookedLives } from './stays.ts';
import { dateOf, wayTo } from './town.ts';

const of = 'block:small/globe';
const release = 'small';
const [MOST, TOO_MUCH] = [256 * 1024, 300 * 1024];

/** What a page says of one tile in a layer that so many plates carry. */
const onPlates = (layer: string, plates: number): TileEntry[] => {
  const day = (day: number) => ({ day, nanoseconds: 0 });
  const entry = (plate?: string): TileEntry => ({
    layer,
    ...(plate !== undefined && { plate }),
    tile: { face: 0, level: 1, x: 0, y: 0 },
    halved: 0,
    cuts: [{ from: day(0), page: 'a'.repeat(32), bytes: 100 }],
    end: day(1),
  });
  return plates === 0 ? [entry()] : Array.from({ length: plates }, (_, at) => entry(`plate ${at}`));
};

test('a page for tiles that is too large is told with its place, and with what each layer takes', () => {
  const entries = [...onPlates('land', 0), ...onPlates('town', 1200), ...onPlates('ice', 1)];
  const tile = { face: 2, level: 0, x: 0, y: 0 };
  const page = { address: { release, holds: 'tiles', of, part: 'ground', tile }, entries } as const;
  expect(pageTooLarge(page, MOST)).toBeUndefined();
  const [first, second, ...others] = pageTooLarge(page, TOO_MUCH)?.split('\n') ?? [];
  expect(first).toBe(
    'The directory takes 300.0 KiB, unpacked, for the tiles in tile 0, 0 of face 2 at level 0 of the map "ground" of "block:small/globe". One page of it may take no more than 256 KiB.',
  );
  expect(second).toBe(
    'The pages of a map are cut by date until each has room for its dates. Here one date alone takes too much. Each layer takes, by itself:',
  );
  expect(others).toEqual([
    expect.stringMatching(/^ {2}\d+\.\d KiB {2}"town", carried by 1,200 plates$/),
    expect.stringMatching(/^ {2}0\.\d KiB {2}"ice", carried by 1 plate$/),
    expect.stringMatching(/^ {2}0\.\d KiB {2}"land"$/),
    'Let fewer plates carry the heaviest layer. Or put some of the layers into a map of their own.',
  ]);
});

describe('a page for what stands on the ground that is too large', () => {
  const tile = { face: 1, level: 9, x: 300, y: 12 };
  const on = (day: number) => ({ day, nanoseconds: 0 });
  let made = 0;
  /** So many pages of stays that serve some days, each with copies of so many models that no other has. */
  const pagesOf = (many: number, models: number, from = 0, to = 10): StaysPage[] => {
    const model = () => {
      made += 1;
      return { page: `${made}`.padStart(32, 'b'), bytes: 100 };
    };
    const page = () => ({
      page: 'a'.repeat(32),
      bytes: 100,
      tile,
      heights: [0, 1] as const,
      dates: { from: on(from), to: on(to) },
      largest: 1,
      reach: 1,
      models: Array.from({ length: models }, model),
    });
    return Array.from({ length: many }, page);
  };
  const { value: calendar } = calendarOf({ name: 'gregorian', dayZero: '1900-01-01' });
  const saidOf = (...pages: readonly StaysPage[]) => {
    const entry = { pages, heights: [0, 1], below: [false, false, false, false] } as const;
    const address = { release, holds: 'lives', of, part: 'none', tile, piece: 0 } as const;
    expect(pageTooLarge({ address, entries: [entry] }, MOST, calendar)).toBeUndefined();
    return pageTooLarge({ address, entries: [entry] }, TOO_MUCH, calendar)?.split('\n') ?? [];
  };

  test('is told with its place, with the date on which most stands there, and with what the models take', () => {
    const [first, second, third, ...more] = saidOf(...pagesOf(100, 20), ...pagesOf(200, 20, 4, 5));
    expect(first).toBe(
      'The directory takes 300.0 KiB, unpacked, for what stands on "block:small/globe" in tile 300, 12 of face 1 at level 9. One page of it may take no more than 256 KiB.',
    );
    // The side looks toward longitude 90. The middle of the tile lies 7.8 degrees to the right on it, and 42.8 down.
    expect(second).toBe(
      'Most stands there on 1900-01-05 00:00:00, round longitude 97.82227, latitude -42.53581. For that date alone it names 300 pages of what stands there. That takes 377.3 KiB, of which 356.3 KiB are the names of models.',
    );
    expect(third).toBe(
      'The dates are cut until each page has room, and one date cannot be cut. Let more of what stands there share a model, or put fewer things there on that date.',
    );
    expect(more).toEqual([]);
  });

  test('is not told to share its models where that would not help', () => {
    const [, second, third] = saidOf(...pagesOf(4_000, 0));
    expect(second).toContain('it names 4,000 pages of what stands there.');
    expect(third).toBe(
      'The dates are cut until each page has room, and one date cannot be cut. Put fewer things there on that date, or put them further apart.',
    );
  });

  test('is told to wait for another one where it has room for any one date', () => {
    const days = Array.from({ length: 10 }, (_, day) => pagesOf(150, 0, day, day + 1));
    const [, second, third] = saidOf(...days.flat());
    expect(second).toContain('it names 150 pages of what stands there.');
    expect(third).toBe(
      'So this page has room for one date. The dates are cut for all tiles of a level together, and another one of them still takes too much on one date. Mend that one first.',
    );
  });
});

test('any other page that is too large is told by what it holds', () => {
  const entries = [] as const;
  expect(pageTooLarge({ address: { release, holds: 'cover', of }, entries }, TOO_MUCH)).toBe(
    'The directory takes 300.0 KiB, unpacked, for what the zoom shows of "block:small/globe". One page of it may take no more than 256 KiB.',
  );
  expect(pageTooLarge({ address: { release, holds: 'root' }, entries }, TOO_MUCH)).toContain('for its root.');
  expect(pageTooLarge({ address: { release, holds: 'names', piece: 3 }, entries }, TOO_MUCH)).toContain(
    'for piece 3 of the index of names.',
  );
});

test('nothing is cooked where a page of the directory is too large, though it packs well', async () => {
  const world = smallWorld({ 'detail: 200': 'detail: 4000' });
  const things = world.things.map((thing): World['things'][number] => {
    if (thing.id !== 'block:small/tower') return thing;
    return { ...thing, names: thing.names.map((one) => ({ ...one, name: 'a'.repeat(TOO_MUCH) })) };
  });
  const said = await cooked({ ...world, things }).catch((error: Error) => error);
  expect(said).toBeInstanceOf(CannotCook);
  const pages = (said as Error).message
    .split('\n\n')
    .map((words) => / unpacked, for (.*)\. One/.exec(words)?.[1]);
  expect(pages).toEqual(['"block:small/tower"', 'piece 0 of the index of names']);
});

test('nothing is cooked where the directory of what stands on the ground is too large', async () => {
  const world = smallWorld({ 'detail: 200': 'detail: 4000' });
  const doubt = { days: 0, nanoseconds: 0 };
  // They stand ten metres apart. Each has a model of its own, and a page of the directory names them all.
  const standing = Array.from(
    { length: 6_000 },
    (_, at): Standing => ({
      way: toward(1, (at % 100) / 1e5, Math.floor(at / 100) / 1e5),
      facing: [0, 1, 0],
      height: 0,
      life: { start: { date: world.release.start, doubt } },
      size: 10,
      reach: 12,
      sure: 'made up',
      own: new Uint8Array(OWN_BYTES),
      model: { page: at.toString(16).padStart(32, 'f'), bytes: 100 },
    }),
  );
  const stands: Stands = (_, on) => {
    return on === of ? [{ value: { of, radius: 1e6, plate: 'none', standing }, from: ['a crowd'] }] : [];
  };
  const said = await cooked(world, undefined, undefined, stands).catch((error: Error) => error);
  expect(said).toBeInstanceOf(CannotCook);
  const { message } = said as Error;
  expect(message).toContain('unpacked, for what stands on "block:small/globe" in tile ');
  expect(message).toMatch(
    /Most stands there on [-\d]+ [:\d]+, round longitude 0(\.\d+)?, latitude 0(\.\d+)?\. For that/,
  );
  expect(message).toContain(
    'Let more of what stands there share a model, or put fewer things there on that date.',
  );
});

describe('a busy town with many models', { timeout: 60_000 }, () => {
  const doubt = { days: 0, nanoseconds: 0 };
  /** 250 things close together, each with a model of its own. The group says when they are there, and how large they are. */
  const groupOf = (group: number, year: number, years: number, size: number): Standing[] => {
    const start = { date: dateOf(year), doubt };
    const end = { date: dateOf(year + years), doubt };
    return Array.from({ length: 250 }, (_, at): Standing => {
      return {
        way: wayTo([at % 20, Math.floor(at / 20)]),
        facing: [0, 0, 1],
        height: 0,
        life: { start, end },
        size,
        reach: size,
        sure: 'made up',
        own: new Uint8Array(OWN_BYTES),
        model: { page: (group * 250 + at).toString(16).padStart(32, 'f'), bytes: 100 },
      };
    });
  };
  /** The directory of a town: its largest page, what is wrong with it, its pieces, and the pages that it names. */
  const directoryOf = async (standing: readonly Standing[]) => {
    const { directory, outside } = await cookedLives(standing);
    const pages = await Promise.all(
      directory.map(async (page) => ({ page, unpacked: (await directoryPage(page)).unpacked })),
    );
    return {
      largest: Math.max(...pages.map(({ unpacked }) => unpacked)),
      faults: pages.flatMap(({ page, unpacked }) => pageTooLarge(page, unpacked) ?? []),
      pieces: outside.pieces.starts.length,
      named: new Map(
        (directory as readonly { entries: readonly LivesEntry[] }[]).flatMap(({ entries }) => {
          return entries.flatMap(({ pages }) => pages.map((page) => [page.page, page] as const));
        }),
      ),
    };
  };

  test('is cut by date until its directory has room, and is cooked', async () => {
    const markets = Array.from({ length: 40 }, (_, year) => groupOf(year, 1_900 + year, 0.9, 3));
    const { largest, faults, pieces, named } = await directoryOf(markets.flat());
    expect(faults).toEqual([]);
    expect(largest).toBeLessThanOrEqual(MOST);
    expect(pieces).toBeGreaterThan(1);
    // Its pages are few, and each of them has many models. In one piece they would take far more than there is room for.
    expect(named.size).toBeLessThan(200);
    expect(JSON.stringify([...named.values()]).length).toBeGreaterThan(1.5 * MOST);
  });

  test('is not proved where a page of the directory is gone, whichever piece of the dates it speaks of', async () => {
    const world = smallWorld();
    const later = spanBetween(dateOf(2_000), world.release.present);
    const moved = ({ date }: DateWithDoubt) => ({ date: addSpan(date, later), doubt });
    const standing = Array.from({ length: 20 }, (_, year) => groupOf(year, 1_970 + year, 0.9, 3))
      .flat()
      .map(({ life: { start, end }, ...one }): Standing => {
        return { ...one, life: { start: moved(start), ...(end && { end: moved(end) }) } };
      });
    const carried = { of, radius: 1e6, plate: 'none', standing };
    const stands: Stands = (_, on) => (on === of ? [{ value: carried, from: ['a town'] }] : []);
    const whole = await cooked(world, undefined, undefined, stands);
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of });
    const outside = entry?.way.find(({ id }) => id === of)?.lives?.[0];
    if (!outside) throw new Error('No outside tells of the town.');
    const { pieces, coarsest } = outside;
    const tile = tileAt(shareOf((standing[0] as Standing).way), coarsest);
    const dated = piecesOver({ pieces }, tile);
    expect(dated.length).toBeGreaterThan(1);
    for (const { piece = 0 } of dated) {
      const name = await nameAt({ release, holds: 'lives', of, part: 'none', tile, piece });
      const shelf = copyOf(whole.shelf);
      shelf.take(name);
      expect(await faultsIn(world, shelf, stands)).toContain(
        `The directory leads to page ${name}, and there is none.`,
      );
    }
  });

  test('is refused only where one date alone takes too much', async () => {
    const [sizes, lengths] = [[3, 6, 12, 24, 48, 96] as const, [1_000, 10_000, 100_000, 1_000_000] as const];
    const outcomes: string[] = [];
    // The more of the town is there on all of the dates, the less a cut by date can do for it.
    for (let always = 12; always <= 21; always += 1) {
      const there = Array.from({ length: always }, (_, group) => {
        const years = lengths[Math.floor(group / sizes.length)] as number;
        return groupOf(group, 1_990 - years, years, sizes[group % sizes.length] as number);
      });
      const comes = Array.from({ length: 4 }, (_, year) => groupOf(100 + year, 1_900 + 8 * year, 0.9, 3));
      const { faults, pieces } = await directoryOf([...there, ...comes].flat());
      if (faults.length > 0) expect(faults.join()).toContain('and one date cannot be cut.');
      outcomes.push(faults.length > 0 ? 'refused' : pieces > 1 ? 'cut' : 'whole');
    }
    expect([...new Set(outcomes)]).toEqual(['whole', 'cut', 'refused']);
  });
});

function toward(...[x, y, z]: Direction): Direction {
  const length = Math.sqrt(x * x + y * y + z * z);
  return [x / length, y / length, z / length];
}
