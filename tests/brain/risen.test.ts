import { beforeAll, describe, expect, test } from 'vitest';
import { addSpan, type ExactDate, type Span, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { coveredAt, risenAt, tonedAt } from '../../engine/brain/widths.ts';
import type { Known } from '../../engine/plan/known.ts';
import { RimNumbers } from '../../engine/plan/land.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { cooked } from '../cook/cooked.ts';
import { giants } from '../draw/giants/giants.ts';
import { knownFrom } from './cooked.ts';
import { chances, WINDOW } from './views.ts';

/*
 * How the ground close by comes out of the picture from above on the way in: by the width of the view alone, from nothing
 * to all of it. Its hills and all that stands on it rise first, and what covers it follows.
 */

const { coverShows, groundRises, ownColours } = limits.pictures;
const { fromMetres, toMetres } = groundRises;

test('the ground rises with the width alone, and begins and ends softly', () => {
  for (const width of [fromMetres, 2 * fromMetres, 1e26]) expect(risenAt(width)).toBe(0);
  for (const width of [toMetres, toMetres / 2, 1e-9]) expect(risenAt(width)).toBe(1);
  const lots = chances(20n);
  for (let at = 0; at < 1000; at += 1) {
    const wide = lots.between(toMetres, fromMetres);
    const closer = wide * lots.between(0.9, 1);
    expect(risenAt(closer)).toBeGreaterThanOrEqual(risenAt(wide));
    // A picture that is a thousandth closer never differs by more than a few steps of colour.
    expect(risenAt(wide * 0.999) - risenAt(wide)).toBeLessThan(0.004);
  }
  expect(risenAt(fromMetres * 0.999)).toBeLessThan(1e-4);
  expect(1 - risenAt(toMetres * 1.001)).toBeLessThan(1e-4);
});

test('what covers the ground comes out later than its hills and houses do, and as softly', () => {
  for (const width of [fromMetres, 2 * fromMetres, 1e26]) expect(coveredAt(width)).toBe(0);
  for (const width of [coverShows.toMetres, coverShows.toMetres / 2, 1e-9]) expect(coveredAt(width)).toBe(1);
  const lots = chances(21n);
  for (let at = 0; at < 1000; at += 1) {
    const wide = lots.between(coverShows.toMetres, fromMetres);
    const covered = coveredAt(wide);
    expect(covered).toBeGreaterThan(0);
    expect(covered).toBeLessThanOrEqual(risenAt(wide));
    expect(coveredAt(wide * lots.between(0.9, 1))).toBeGreaterThanOrEqual(covered);
    expect(coveredAt(wide * 0.999) - covered).toBeLessThan(0.004);
    // Until it is its turn, nobody sees anything of it: at most this share of what it differs by from the look of the ball.
    if (wide >= coverShows.fromMetres) expect(covered).toBeLessThanOrEqual(1 / 32);
  }
  expect(coveredAt(fromMetres * 0.999)).toBeLessThan(1e-4);
  expect(coveredAt(coverShows.fromMetres)).toBe(1 / 32);
  expect(1 - coveredAt(coverShows.toMetres * 1.001)).toBeLessThan(1e-4);
});

test('a made ground keeps the colours of its globe until all of it is out, and gives them up softly', () => {
  for (const width of [fromMetres, 2 * fromMetres, 1e26]) expect(tonedAt(width)).toBe(0);
  for (const width of [ownColours.toMetres, ownColours.toMetres / 2, 1e-9]) expect(tonedAt(width)).toBe(0);
  expect(ownColours.fromMetres).toBeLessThanOrEqual(coverShows.toMetres);
  const lots = chances(22n);
  for (let at = 0; at < 1000; at += 1) {
    const wide = lots.between(ownColours.toMetres, fromMetres);
    const toned = tonedAt(wide);
    expect(toned).toBeGreaterThanOrEqual(0);
    expect(toned).toBeLessThanOrEqual(1);
    // Wherever the cover shows, it counts in full until its own colours begin to come.
    if (wide >= ownColours.fromMetres && coveredAt(wide) >= 1 / 8) expect(toned).toBe(1);
    // It comes in quickly, while there is little to make up for, and goes as slowly as the cover came.
    const step = Math.abs(tonedAt(wide * 0.999) - toned);
    expect(step).toBeLessThan(wide > ownColours.fromMetres ? 0.02 : 0.004);
    if (wide > ownColours.fromMetres) continue;
    expect(tonedAt(wide * lots.between(0.9, 1))).toBeLessThanOrEqual(toned);
  }
});

describe('a town with hills and houses', { timeout: 60_000 }, () => {
  let known: Known;
  let withoutPages: Known;
  let firstView: Parameters<typeof planOf>[1];
  beforeAll(async () => {
    const whole = await cooked(giants());
    [known, withoutPages] = await Promise.all([knownFrom(whole), knownFrom(whole, () => true)]);
    firstView = whole.world.release.firstView;
  }, 60_000);
  const planAt = (width: number, by = known): Plan => planOf(by, { ...firstView, width }, WINDOW);

  test('shows nothing of itself and asks for no page of it from further up', () => {
    for (const width of [fromMetres, 1.01 * fromMetres, 3 * fromMetres]) {
      const { lands, stays } = planAt(width);
      expect({ lands, stays }).toEqual({ lands: [], stays: [] });
      expect(planAt(width, withoutPages).needs).toEqual([]);
    }
    expect(planAt(0.99 * fromMetres, withoutPages).needs.length).toBeGreaterThan(0);
  });

  test('has its hills and houses as high as it has risen', () => {
    for (const share of [0.9, 0.5, 0.2, 0]) {
      const width = toMetres + share * (fromMetres - toMetres);
      const plan = planAt(width);
      const risen = risenAt(width);
      expect([...plan.lands, ...plan.stays].map((one) => one.risen)).toEqual([risen, risen]);
      expect(plan.lands.map(({ covered }) => covered)).toEqual([coveredAt(width)]);

      // The pages tell their heights in metres over the ball.
      const ball = plan.things.find(({ thing }) => thing === plan.lands[0]?.on)?.radius as number;
      const over = (radius: number) => (radius - ball) * width;
      const tiles = plan.lands.flatMap(({ tiles }) => tiles);
      for (const { heights, radius } of tiles) {
        const { step, lowest } = known.heights(heights?.page as string)?.header ?? { step: 0, lowest: 0 };
        expect((heights?.step ?? 0) * width).toBeCloseTo(step * risen, 9);
        expect(over(radius)).toBeCloseTo(lowest * step * risen, 3);
      }
      const pages = plan.stays.flatMap(({ pages }) => pages);
      for (const { page, radius } of pages) {
        expect(over(radius)).toBeCloseTo((known.stays(page)?.header.base ?? 0) * risen, 3);
      }
      expect([tiles.length, pages.length].every((many) => many > 0)).toBe(true);
    }
  });

  test('has its own colours at every width, because somebody chose them', () => {
    for (const width of [coverShows.fromMetres, ownColours.fromMetres, ownColours.toMetres]) {
      expect(planAt(width).lands.map(({ toned }) => toned)).toEqual([undefined]);
    }
  });

  test('an independent survey brings its shore with its houses while its street colours wait', () => {
    const rims = new RimNumbers();
    for (const width of [11500, 9600, 8400, 6000, 9600]) {
      const { lands, things } = planAt(width);
      const [town] = lands;
      if (!town) throw new Error('Missing town');
      const axes = town.axes;
      const picture = {
        axes,
        map: 'aerial',
        layer: 'land',
        look: 'sea',
        level: 0,
        halved: 0,
        stretched: 1,
        counts: 1,
        tiles: [],
      };
      const globe = { of: town.on, axes, at: [0, 0, 0] as const, radius: 1, gone: 1, picture, layers: [] };
      const read = () => new Float32Array(rims.rows.written.buffer, 12 * 4);
      rims.take({ lands, things, globes: [globe] });
      expect(read()[8]).toBeCloseTo(coveredAt(width), 6);
      expect(read()[11]).toBeCloseTo(risenAt(width), 6);
      rims.take({ lands, things, globes: [] });
      expect(read()[11]).toBe(0);
      rims.take({ lands: [{ ...town, of: town.on }], things, globes: [globe] });
      expect(read()[11]).toBe(0);
    }
  });

  test('rises where the town begins, and not in one picture while time runs', () => {
    const starts = known.outside('block:giants/town')?.life.start.date as ExactDate;
    const landAt = (date: ExactDate, pace: Span) => {
      const { lands } = planOf(known, { ...firstView, width: coverShows.toMetres, date, pace }, WINDOW);
      return [lands[0]?.risen ?? 0, lands[0]?.covered ?? 0];
    };
    const still = { days: 0, nanoseconds: 0 };
    expect(landAt(addSpan(starts, spanOf(-1n)), still)).toEqual([0, 0]);
    expect(landAt(starts, still)).toEqual([1, 1]);
    const aYearASecond = { days: 365, nanoseconds: 0 };
    const pictures = 60 * limits.fastTime.comesAndGoes.seconds;
    let before = [0, 0];
    for (let picture = -2; picture <= pictures + 2; picture += 1) {
      const gone = spanOf(toNanoseconds(aYearASecond) * BigInt(picture), 60n);
      const now = landAt(addSpan(starts, gone), aYearASecond);
      for (const [part, share] of now.entries()) {
        expect(share - (before[part] ?? 0), `picture ${picture}`).toBeLessThan(2.5 / pictures);
        expect(share, `picture ${picture}`).toBeGreaterThanOrEqual(before[part] ?? 0);
      }
      if (picture <= 0) expect(now).toEqual([0, 0]);
      before = now;
    }
    expect(before).toEqual([1, 1]);
  });
});
