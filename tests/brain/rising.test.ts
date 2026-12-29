import { beforeAll, describe, expect, test } from 'vitest';
import type { PageName } from '../../contract/pages.ts';
import { addSpan, compareDates, type ExactDate, isDuring, spanOf } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { COMES_OUT } from '../../engine/brain/coming.ts';
import type { StaysRead } from '../../engine/brain/lives.ts';
import { staysAsked } from '../../engine/brain/standing.ts';
import type { Known } from '../../engine/plan/known.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { BUSIEST, dateOf, FURTHER, HOUSE, townsfolk, withStandIns } from '../cook/town.ts';
import { ballFrom, type Look, readOf, type TownOnBall, townOnBall, wideAtBall } from './town.ts';
import { chances, WINDOW } from './views.ts';

/*
 * How houses stand out of the ground whose page was not here in time, and what stands in for them until they are out. The
 * tests are the room: they say when each page came, and how the picture before was.
 */

const PICTURE = 1 / 60;

/** Nothing that comes out evenly over so many seconds changes by more than this from one picture to the next. */
const LARGEST_STEP = (1.5 * PICTURE) / COMES_OUT + 1e-9;

/** From one picture to the next at the full speed of the zoom. */
const NARROWER = 2 ** (-limits.content.growing.doublingsPerSecond * PICTURE);

/** How large something has to be to come out, in widths. */
const LARGE = limits.pictures.standing.fromPixels / limits.pictures.size.highPixels;

/** How far out of the ground everything stands, by its number. */
type Out = ReadonlyMap<number, number>;

describe('a town whose pages come late', { timeout: 60_000 }, () => {
  const lots = chances(1_807n);
  const town = withStandIns(townsfolk(40_000));
  let on: TownOnBall;
  beforeAll(async () => {
    on = await townOnBall(town);
  }, 60_000);

  /** The room: the pages that it does without at first, and the instant at which each of them comes, in seconds. */
  class Room {
    now = 0;
    /** When each page came or is to come. One that is not told of, or that came at 0, was here all along. */
    readonly comes = new Map<PageName, number>();
    /** Which page stood in the place of each late one, and how far what stands in for others had gone. */
    readonly instead = new Map<PageName, PageName>();
    gone = new Map<PageName, number>();

    get known(): Known {
      const late = new Map(
        [...this.comes.keys()].flatMap((page) => {
          const at = this.comes.get(this.instead.get(page) ?? page) ?? 0;
          return at > 0 && at <= this.now ? [[page, this.now - at] as const] : [];
        }),
      );
      return { ...on.known((page) => (this.comes.get(page) ?? 0) <= this.now), late, gone: this.gone };
    }

    /** Reads what stands in the next picture. */
    read(look: Look, date: ExactDate): StaysRead {
      const read = readOf(this.known, viewOf(look, date), [ballFrom(on.ball, look)]);
      this.gone = new Map();
      for (const { page, gone, instead = [] } of read.stays.flatMap(({ pages }) => pages)) {
        if (gone !== undefined) this.gone.set(page, gone);
        for (const late of instead) this.instead.set(late, page);
      }
      return read;
    }
  }

  /** Every page that a picture asks for. */
  function askedFor(look: Look, date: ExactDate): readonly PageName[] {
    const asked = staysAsked(on.known(), viewOf(look, date), WINDOW, [ballFrom(on.ball, look)]);
    return asked.flatMap(({ pages }) => pages.map(({ page }) => page));
  }

  /** How far out of the ground everything stands in a picture, whatever its size is. */
  function outIn({ stays }: StaysRead): Out {
    const out = new Map<number, number>();
    for (const { page, reached, least, sunk } of stays.flatMap(({ pages }) => pages)) {
      for (const { number, start, end, size } of on.pages.get(page)?.told ?? []) {
        if (start <= reached && reached < end && size >= least) {
          out.set(number, Math.max(out.get(number) ?? 0, 1 - sunk));
        }
      }
    }
    return out;
  }

  function lookFrom(width: number): Look {
    const { spot, height } = lots.oneOf(town);
    return { spot, height, width, heading: lots.between(0, 360), tilt: 0, perspective: 0 };
  }

  const anyDate = () => dateOf(lots.whole(BUSIEST.from, BUSIEST.to));

  /** How many times as large as what begins to come out a house is. */
  const timesLarge = (look: Look) => HOUSE / (LARGE * look.width * wideAtBall(look));

  test('rises evenly in a view that stands, and ends as if all had been here all along', () => {
    let rose = 0;
    for (let round = 0; round < 20; round += 1) {
      const [look, date, room] = [lookFrom(10 ** lots.between(2, 4)), anyDate(), new Room()];
      const isThere = outIn(new Room().read(look, date));
      // No page of another date is here either, so nothing can stand in the place of a late one.
      for (const page of on.pages.keys()) room.comes.set(page, Number.POSITIVE_INFINITY);
      for (const page of askedFor(look, date)) {
        room.comes.set(page, lots.isSo(2) ? 0 : lots.between(0.01, 0.7));
      }
      let before = outIn(room.read(look, date));
      for (let picture = 1; picture < 1.8 / PICTURE; picture += 1) {
        room.now = picture * PICTURE;
        const after = outIn(room.read(look, date));
        for (const number of isThere.keys()) {
          const step = Math.abs((after.get(number) ?? 0) - (before.get(number) ?? 0));
          expect(step, `${number} in ${JSON.stringify(look)}`).toBeLessThan(LARGEST_STEP);
          if (step > 0) rose += 1;
        }
        before = after;
      }
      const read = room.read(look, date);
      expect(read).toEqual(readOf(on.known(), viewOf(look, date), [ballFrom(on.ball, look)]));
      expect(read.isComingOut).toBe(false);
    }
    expect(rose).toBeGreaterThan(10_000);
  });

  test('is the same from picture to picture where nothing is said to be still coming out', () => {
    let stood = 0;
    for (let round = 0; round < 20; round += 1) {
      const [look, date, room] = [lookFrom(10 ** lots.between(2, 4)), anyDate(), new Room()];
      for (const page of askedFor(look, date)) {
        if (lots.isSo(4)) room.comes.set(page, lots.between(0.01, 1.5));
      }
      let before = room.read(look, date);
      for (let picture = 1; picture < 1.8 / PICTURE; picture += 1) {
        const came = [...room.comes.values()].some((at) => at > room.now && at <= picture * PICTURE);
        room.now = picture * PICTURE;
        const read = room.read(look, date);
        if (!came && !before.isComingOut) {
          expect(read).toEqual(before);
          stood += 1;
        }
        before = read;
      }
    }
    expect(stood).toBeGreaterThan(200);
  });

  test('on the way in at full speed nothing is there at once, and no ground is bare that had something on it', () => {
    const met = { late: 0, waited: 0, 'gone for good': 0 };
    for (let round = 0; round < 12; round += 1) {
      const [start, date, room] = [lookFrom(6_000), anyDate(), new Room()];
      let before: { readonly out: Out; readonly look: Look } | undefined;
      for (let width = start.width; width > 300; width *= NARROWER) {
        const look = { ...start, width };
        // What stands in for the houses is here in time, and each page of houses comes some time after it was missed.
        for (const page of askedFor(look, date)) {
          const isOfHouses = on.pages.get(page)?.told.some(({ number }) => number < FURTHER);
          if (isOfHouses && !room.comes.has(page)) room.comes.set(page, room.now + lots.between(0.01, 0.9));
        }
        const out = outIn(room.read(look, date));
        for (const [number, own] of before ? out : []) {
          const was = before?.out.get(number);
          if (number >= FURTHER) continue;
          // A house that has only just come into the picture may stand there already.
          if (was !== undefined) expect(Math.abs(own - was), `${number}`).toBeLessThan(LARGEST_STEP);
          const standIn = out.get(number + FURTHER) ?? 0;
          // At twice the size that begins to go it has to be gone, for a narrower picture knows nothing of it.
          if (timesLarge(look) >= 4) {
            met['gone for good'] += 1;
            continue;
          }
          if (own < 1) met.late += 1;
          if (own < 1 && timesLarge(look) > 2) {
            met.waited += 1;
            expect(standIn, `${number} at ${width} m`).toBe(1);
          }
        }
        before = { out, look };
        room.now += PICTURE;
      }
    }
    for (const many of Object.values(met)) expect(many).toBeGreaterThan(1_000);
  });

  test('what has gone for the houses does not come back for another one that is late', () => {
    let gone = 0;
    for (let round = 0; round < 60; round += 1) {
      const look = lookFrom(HOUSE / LARGE / lots.between(2.2, 5));
      const [date, room] = [anyDate(), new Room()];
      const before = outIn(room.read(look, date));
      for (const page of askedFor(look, date)) if (lots.isSo(3)) room.comes.set(page, 1);
      const after = outIn(room.read(look, date));
      for (const [number, own] of after) {
        // One that has ended by this date may stand there still, in a page that stands in the place of a late one.
        if (number < FURTHER || number >= 2 * FURTHER || !before.has(number)) continue;
        expect(own, `${number} in ${JSON.stringify(look)}`).toBeLessThanOrEqual(before.get(number) ?? 0);
        if (own < 1) gone += 1;
      }
    }
    expect(gone).toBeGreaterThan(100);
  });

  test('whoever moves the date over the end of a page sees nothing go that stays', () => {
    const met = { stays: 0, late: 0 };
    for (let round = 0; round < 200; round += 1) {
      const look = lookFrom(10 ** lots.between(2, 3.5));
      const pages = staysAsked(on.known(), viewOf(look, anyDate()), WINDOW, [
        ballFrom(on.ball, look),
      ]).flatMap(({ pages }) => pages);
      const { to } = lots.oneOf(pages).dates;
      const [last, next] = [addSpan(to, spanOf(-1n)), addSpan(to, spanOf(1_000_000_000n))];
      const room = new Room();
      const before = outIn(room.read(look, last));
      const after = outIn(new Room().read(look, next));
      // All pages that begin there are late.
      for (const { entries } of staysAsked(on.known(), viewOf(look, next), WINDOW, [
        ballFrom(on.ball, look),
      ])) {
        for (const { page, dates } of entries.flatMap(({ pages }) => pages)) {
          if (isDuring(next, dates) && compareDates(dates.from, last) > 0) room.comes.set(page, 0.1);
        }
      }
      for (const now of [0, 0.1, 0.1 + PICTURE, 0.3]) {
        room.now = now;
        const out = outIn(room.read(look, next));
        for (const [number, own] of after) {
          if (before.get(number) !== own) continue;
          met.stays += 1;
          expect(out.get(number), `${number} after ${now} s`).toBe(own);
        }
      }
      met.late += room.comes.size;
    }
    expect(met.stays).toBeGreaterThan(1_000);
    expect(met.late).toBeGreaterThan(50);
  });
});

/** A picture of the town as it was at one date, while time stands still. */
function viewOf({ width }: Look, date: ExactDate): View {
  return { width, date, pace: STILL } as unknown as View;
}
