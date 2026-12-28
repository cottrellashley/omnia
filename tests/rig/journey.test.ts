import { afterEach, describe, expect, test, vi } from 'vitest';
import { film } from '../../apps/rig/film.ts';
import plain from '../../apps/rig/journeys/plain.yaml?raw';
import { type Answered, eyeOf, rideOf } from '../../apps/rig/journeys/ride.ts';
import { journeyIn, lengthOf, viewAt } from '../../apps/rig/journeys/way.ts';
import { FIELD } from '../../apps/rig/shapes/surfaces.ts';
import type { Pair } from '../../contract/places.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  spanBetween,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { randomWholes } from '../random.ts';
import { pretendLaptop, screenOf } from './pretend.ts';

const REFRESH = 1000 / 60;

/** A journey made of the lines that say how its stops differ, and of nothing else. */
function journeyOf(...stops: readonly string[]) {
  const release =
    'release: tried\ncalendar: { name: gregorian, day zero: 2000-01-01 }\npresent: 2000-01-03\naccount: made up';
  const lines = stops.map((stop) => `  - ${stop}`);
  return journeyIn(`${release}\n\n---\njourney: a try\nstops:\n${lines.join('\n')}\n`);
}

function view(ground: string, width: number, date = '2000-01-01'): string {
  const angles = `{ stars: [0, 0], ground: ${ground} }`;
  return `view: { chosen: block:plain/field, pin: { follows: place }, angles: ${angles}, width: ${width}, date: ${date} }`;
}

/** A stop with the way to it, on one line. */
function stop(way: string, ...of: Parameters<typeof view>): string {
  return `{ ${view(...of)}, ${way} }`;
}

describe('the way along a journey', () => {
  const journey = journeyOf(
    view('[0, 0]', 1000),
    stop('leg: 10, ease: steady', '[10, 20]', 10, '2000-01-02'),
    stop('leg: 4', '[10, 40]', 10, '2000-01-02'),
  );

  test('comes to each stop when its leg is over, and stands still before the first and after the last', () => {
    const [first, second, third] = journey.stops.map(({ view }) => view);
    expect(lengthOf(journey)).toBe(14);
    expect(viewAt(journey, -5)).toEqual(first);
    expect(viewAt(journey, 0)).toEqual(first);
    expect(viewAt(journey, 10)).toEqual(second);
    expect(viewAt(journey, 14)).toEqual(third);
    expect(viewAt(journey, 500)).toEqual(third);
  });

  test('zooms by powers at one speed, so that each second makes the picture as many times finer', () => {
    const widths = Array.from({ length: 11 }, (_, second) => viewAt(journey, second).width);
    for (const [second, width] of widths.entries()) expect(width).toBeCloseTo(1000 / 10 ** (second / 5), 8);
  });

  test('sets off and arrives gently, unless it is said to be steady', () => {
    const latitude = (seconds: number) => (viewAt(journey, seconds).angles.ground as Pair)[1];
    expect(latitude(12)).toBeCloseTo(30, 9);
    expect(latitude(10.1) - 20).toBeLessThan(0.1);
    expect(40 - latitude(13.9)).toBeLessThan(0.1);
    // On the steady leg before it, a tenth of a second is a hundredth of the way.
    expect(latitude(0.1)).toBeCloseTo(0.2, 9);
  });

  test('turns the shorter way round', () => {
    const over = journeyOf(view('[170, 0]', 10), stop('leg: 2, ease: steady', '[-170, 0]', 10));
    const longitudes = [0.5, 1, 1.5].map((seconds) => viewAt(over, seconds).angles.ground?.[0] ?? 0);
    expect(longitudes[0]).toBeCloseTo(175, 9);
    expect(Math.abs(longitudes[1] ?? 0)).toBeCloseTo(180, 9);
    expect(longitudes[2]).toBeCloseTo(-175, 9);
  });

  test('keeps its dates exact, and never lets one run back', () => {
    const day = NANOSECONDS_A_SECOND * SECONDS_A_DAY;
    const { stops } = journey;
    const from = stops[0]?.view.date as ExactDate;
    let last = from;
    for (let step = 0; step <= 731; step += 1) {
      const { date } = viewAt(journey, (10 * step) / 731);
      const passed = Number(toNanoseconds(spanBetween(from, date)));
      // A share of a leg is known to one part in 2 to the power of 30, which is less than a tenth of a millisecond here.
      expect(Math.abs(passed - (step / 731) * day)).toBeLessThan(1e5);
      expect(Number.isInteger(date.nanoseconds)).toBe(true);
      expect(compareDates(last, date)).toBeLessThanOrEqual(0);
      last = date;
    }
    expect(last).toEqual(addSpan(from, { days: 1, nanoseconds: 0 }));
  });

  test('that is written wrongly is refused in plain words', () => {
    expect(() => journeyOf(view('[0, 0]', 10), view('[0, 0]', 10))).toThrow(
      'Say how long the way to this stop takes: give a "leg" in seconds.',
    );
  });
});

describe('the journey over the plain field', () => {
  const journey = journeyIn(plain);

  test('lasts a minute', () => {
    expect(lengthOf(journey)).toBe(60);
  });

  test('sees ground in every part of every picture, on screens as wide as 16 to 9', () => {
    const half = (FIELD.tilesAcross * FIELD.side) / 2;
    for (let seconds = 0; seconds <= 60; seconds += 0.1) {
      for (const aspect of [1.2, 1.6, 16 / 9]) {
        const { middle, reach } = eyeOf(viewAt(journey, seconds), aspect, 0.002);
        const [across, away] = [Math.abs(middle[0]) + reach[0], Math.abs(middle[1]) + reach[1] * Math.SQRT2];
        expect(across, `${seconds} s`).toBeLessThan(half);
        // The hills at the far edge stand up into the picture, so only the flat of the field is asked for.
        expect(away, `${seconds} s`).toBeLessThan(half);
      }
    }
  });

  test('is lit at every date, by a lamp that goes round', () => {
    const lamps = Array.from({ length: 121 }, (_, at) => eyeOf(viewAt(journey, at / 2), 1.6).lamp);
    for (const [right, away, up] of lamps) {
      expect(Math.hypot(right, away, up)).toBeCloseTo(1, 12);
      expect(up).toBeGreaterThan(0.25);
    }
    const sides = lamps.map(([right]) => right);
    expect(Math.min(...sides)).toBeLessThan(-0.8);
    expect(Math.max(...sides)).toBeGreaterThan(0.8);
  });

  test('is seen a little to the side after an input, and by the width of the picture', () => {
    const view = viewAt(journey, 20);
    const [before, after] = [eyeOf(view, 1.6), eyeOf(view, 1.6, 0.002)];
    expect(after.middle[0] - before.middle[0]).toBeCloseTo(0.002 * view.width, 9);
    expect({ ...after, middle: before.middle }).toEqual(before);
  });
});

describe('what a ride tells', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Plays pictures on a made-up laptop while inputs come at odd moments, and tells how long each one truly took. */
  async function ridden(soonest?: number) {
    const laptop = pretendLaptop({ refresh: REFRESH, works: (pass) => (pass === 'surfaces' ? 6 : 1.5) });
    const [inputs, answered]: [number[], Answered[]] = [[], []];
    const random = randomWholes(8n);
    for (let at = 40; at < 3500; at += random(60, 140)) laptop.at(at + 0.25, () => inputs.push(at + 0.25));
    const passes = ['surfaces', 'gas'].map((name) => ({
      name,
      onto: () => ({ colorAttachments: [] }),
      draw() {},
    }));
    const pictures = await laptop.live(
      film(laptop.bench, {
        passes,
        enough: (drawn) => drawn >= 240,
        before(picture, doing) {
          for (const input of inputs.splice(0)) answered.push({ input, picture });
          doing('thinking', () => laptop.spend(0.5));
        },
      }),
    );
    laptop.bench.chip.held.set('tiles', 3 * 2 ** 20).set('eye', 2 ** 19);
    const { chip, rhythm } = laptop.bench;
    const ride = rideOf({ chip, rhythm: { ...rhythm, ...(soonest && { soonest }) } }, pictures, answered);
    const seen = screenOf(laptop.made, REFRESH);
    const took = answered.map(({ input, picture }) => (seen[picture] ?? 0) - input);
    return { ride, took };
  }

  test('is how long each input took until the screen showed it', async () => {
    const { ride, took } = await ridden();
    expect(took.length).toBeGreaterThan(20);
    expect(ride.answer?.count).toBe(took.length);
    expect(ride.answer?.most).toBeCloseTo(Math.max(...took), 5);
    expect(ride.answer?.middle).toBeCloseTo(
      took.sort((a, b) => a - b)[Math.ceil(took.length / 2) - 1] ?? 0,
      5,
    );
    // It waits for the next refresh, and is seen at the one after that.
    expect(Math.min(...took)).toBeGreaterThan(REFRESH);
    expect(Math.max(...took)).toBeLessThan(2 * REFRESH);
  });

  test('is later by what the browser needs beyond the least', async () => {
    const [{ ride: least }, { ride: more }] = [await ridden(), await ridden(3)];
    expect(more.answer?.p95).toBeCloseTo((least.answer?.p95 ?? 0) + 2 * REFRESH, 5);
    expect(more.interval).toEqual(least.interval);
  });

  test('is what each pass and each doing took, and what the engine holds on the chip', async () => {
    const { ride } = await ridden();
    expect(ride).toMatchObject({ pictures: 240, punctual: 100, held: 3.5 });
    expect(ride.chip?.p95).toBeCloseTo(7.5, 5);
    expect(ride.passes.surfaces?.middle).toBeCloseTo(6, 5);
    expect(ride.passes.gas?.middle).toBeCloseTo(1.5, 5);
    expect(ride.doings.thinking?.middle).toBeCloseTo(0.5, 5);
  });

  test('is no answer where no input came', async () => {
    const laptop = pretendLaptop({ refresh: REFRESH, works: () => 5, hasTimer: false });
    const pictures = await laptop.live(film(laptop.bench, { passes: [], enough: (drawn) => drawn > 5 }));
    const ride = rideOf(laptop.bench, pictures, []);
    expect(ride).not.toHaveProperty('answer');
    expect(ride).not.toHaveProperty('chip');
  });
});
