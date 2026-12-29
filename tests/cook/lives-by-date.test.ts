import { describe, expect, test } from 'vitest';
import { piecesOver } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate, isDuring } from '../../contract/time/dates.ts';
import { BESIDE, MOST_UNPACKED } from '../../cook/directory/heavy.ts';
import { cutByDate, type Named, type NamedFor, startsOf } from '../../cook/lives/by-date.ts';
import { randomWholes } from '../random.ts';

const whole = randomWholes(158n);

/** What the names in a page may take at the most, and what they take before anybody cuts it. */
const ROOM = MOST_UNPACKED - BESIDE;
const HEAVY = (3 / 4) * MOST_UNPACKED;

const FINEST = 6;
const DAYS = 400;

/** Random pages of stays that are named for some tiles. Some tiles have few of them, and others far too many for one page. */
function randomTiles(): NamedFor[] {
  const [bytes, lasts] = [whole(500, 20_000), whole(2, DAYS)];
  return Array.from({ length: whole(1, 12) }, (): NamedFor => {
    const named = Array.from({ length: whole(1, 120) }, (): Named => {
      const from = whole(0, DAYS);
      return { bytes: whole(200, bytes), dates: { from: on(from), to: on(from + whole(1, lasts)) } };
    });
    return { level: whole(2, FINEST + 1), named };
  });
}

function on(day: number): ExactDate {
  return { day, nanoseconds: 0 };
}

/** What the names for a tile take that are there on any date of a stretch. */
function takenIn({ named }: NamedFor, from: ExactDate, to: ExactDate): number {
  const there = named.filter(
    ({ dates }) => compareDates(dates.from, to) < 0 && compareDates(from, dates.to) < 0,
  );
  return there.reduce((sum, { bytes }) => sum + bytes, 0);
}

function onOneDate({ named }: NamedFor): number {
  return Math.max(
    ...Array.from({ length: 2 * DAYS }, (_, day) => {
      return named.reduce((sum, { bytes, dates }) => sum + (isDuring(on(day), dates) ? bytes : 0), 0);
    }),
  );
}

describe('the directory of what stands on the ground', () => {
  test('is cut by date so that every page has room, wherever each date alone has room', () => {
    let cut = 0;
    for (let round = 0; round < 150; round += 1) {
      const tiles = randomTiles();
      const starts = startsOf(tiles.flatMap(({ named }) => named));
      const pieces = cutByDate(tiles, starts, FINEST);
      expect(pieces.starts[0]).toEqual(starts[0]);
      expect(pieces.together).toHaveLength(FINEST + 1);
      for (const [level, together] of pieces.together.entries()) {
        expect(Math.log2(together) % 1).toBe(0);
        // Whoever goes down by the tiles finds the next one in one page, and not in several.
        expect(together).toBeLessThanOrEqual(pieces.together[level + 1] ?? together);
      }
      for (const tile of tiles) {
        const beside = tiles.filter(({ level }) => level === tile.level);
        if (beside.some((one) => onOneDate(one) > ROOM)) continue;
        for (const { from = starts[0], to = on(2 * DAYS) } of piecesOver({ pieces }, { ...ANY, ...tile })) {
          expect(takenIn(tile, from as ExactDate, to)).toBeLessThanOrEqual(ROOM);
        }
      }
      if (pieces.starts.length > 1) cut += 1;
    }
    expect(cut).toBeGreaterThan(40);
  });

  test('is not cut where all its dates have room in one page, and at such a level it is in one piece', () => {
    let [whole, both] = [0, 0];
    for (let round = 0; round < 150; round += 1) {
      const tiles = randomTiles();
      const pieces = cutByDate(tiles, startsOf(tiles.flatMap(({ named }) => named)), FINEST);
      const heavy = tiles.filter(({ named }) => named.reduce((sum, { bytes }) => sum + bytes, 0) > HEAVY);
      if (heavy.length === 0) expect(pieces.starts).toHaveLength(1);
      const finest = Math.max(...heavy.map(({ level }) => level));
      for (let level = Math.max(0, finest + 1); level <= FINEST; level += 1) {
        expect(piecesOver({ pieces }, { ...ANY, level })).toHaveLength(1);
        if (pieces.starts.length > 1) both += 1;
      }
      if (heavy.length === 0) whole += 1;
    }
    expect(whole).toBeGreaterThan(10);
    expect(both).toBeGreaterThan(10);
  });

  test('never names on one page what stands before and after a date at which nearly everything gives way', () => {
    let apart = 0;
    for (let round = 0; round < 100; round += 1) {
      // A forest, and the town that takes its place. In every third round some old trees stay on.
      const [changes, stays] = [whole(100, 300), round % 3 === 0];
      const tiles = Array.from({ length: whole(2, 8) }, (_, at): NamedFor => {
        const [forest, town] = [
          [0, changes],
          [changes, DAYS],
        ].map(([first = 0, last = 0]) => {
          return Array.from({ length: whole(60, 120) }, (): Named => {
            const from = whole(first, last);
            const to = whole(from + 1, last + 1);
            return { bytes: whole(1_000, 3_000), dates: { from: on(from), to: on(to) } };
          });
        }) as [Named[], Named[]];
        const old = { bytes: 1_000, dates: { from: on(changes - 9), to: on(changes + 9) } };
        return { level: at % (FINEST + 1), named: [...forest, ...town, ...(stays ? [old] : [])] };
      });
      const all = tiles.flatMap(({ named }) => named);
      const pieces = cutByDate(tiles, startsOf(all), FINEST, all);
      if (pieces.starts.length === 1) continue;
      apart += 1;
      const first = startsOf(all).find((date) => date.day >= changes) as ExactDate;
      for (let level = 0; level <= FINEST; level += 1) {
        const over = piecesOver({ pieces }, { ...ANY, level });
        const begins = over.map(({ from }) => from?.day ?? 0);
        // Where some trees stay on, the page may as well change on another day close by.
        const nearest = Math.min(...begins.map((day) => Math.abs(day - first.day)));
        expect(nearest).toBeLessThanOrEqual(stays ? 40 : 0);
      }
      for (const tile of tiles) {
        for (const { from = on(0), to = on(DAYS + 1) } of piecesOver({ pieces }, { ...ANY, ...tile })) {
          expect(takenIn(tile, from, to)).toBeLessThanOrEqual(ROOM);
        }
      }
    }
    expect(apart).toBeGreaterThan(40);
  });

  test('is not cut into pieces that serve nobody where one date alone has no room', () => {
    const always = { bytes: 2 * ROOM, dates: { from: on(0), to: on(DAYS) } };
    const comes = Array.from({ length: DAYS }, (_, day) => ({
      bytes: 100,
      dates: { from: on(day), to: on(day + 1) },
    }));
    const named = [always, ...comes];
    expect(cutByDate([{ level: 3, named }], startsOf(named), FINEST).starts).toHaveLength(1);
  });
});

const ANY = { face: 0, x: 0, y: 0 };
