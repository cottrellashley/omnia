import { afterEach, expect, test, vi } from 'vitest';
import type { Film } from '../../apps/look/films.ts';
import { play } from '../../apps/rig/journeys/films.ts';
import { WARM } from '../../apps/rig/journeys/ride.ts';
import type { Point } from '../../apps/rig/strays.ts';
import { pretendLaptop, type Truth } from './pretend.ts';

/* A film that is played on a made-up laptop, so that all that is read of it is known beforehand. */

const REFRESH = 1000 / 60;
/** What the film was told to show, and when. */
const told = vi.hoisted(() => ({ shows: [] as { at: number; seconds: number }[], looks: [] as number[] }));

vi.mock('../../apps/look/films.ts', async (original) => {
  const film: Film = {
    passes: ['surfaces', 'ink'].map((name) => ({ name, onto: () => ({ colorAttachments: [] }), draw() {} })),
    parts: [
      { shows: 'a zoom', until: 4 },
      { shows: 'a night', until: 6 },
    ],
    shares: { surfaces: ['surfaces'], ink: ['ink'] },
    show: (seconds) => told.shows.push({ at: performance.now(), seconds }),
    // The picture is 200 pixels high, and its one point lies half a pixel off its line.
    async trace(seconds): Promise<Point[]> {
      told.looks.push(seconds);
      return [{ drawn: [10, 20.5], place: [10, 20], way: [1, 0] }];
    },
  };
  return { ...(await original<typeof import('../../apps/look/films.ts')>()), buildFilm: async () => film };
});

afterEach(() => {
  vi.unstubAllGlobals();
  told.shows.length = 0;
  told.looks.length = 0;
});

async function played(truth: Omit<Truth, 'refresh'>) {
  const laptop = pretendLaptop({ refresh: REFRESH, ...truth });
  return laptop.live(play(laptop.bench, 'town'));
}

/** The night has more to draw than the zoom, and the ink takes a quarter of each picture. */
function works(name: string): number {
  const whole = (told.shows.at(-1)?.seconds ?? 0) < 4 ? 2 : 6;
  return name.startsWith('ink') ? whole / 4 : (3 * whole) / 4;
}

test('a film goes on with the clock, and then the chip is timed in each of its parts', async () => {
  const { parts, needed, shares, ...rode } = await played({ works });
  expect(rode).toMatchObject({ seconds: 6, punctual: 100, gaps: [] });
  expect(rode).not.toHaveProperty('trouble');

  const [onTheWay, after] = [told.shows.slice(0, -6), told.shows.slice(-6)];
  expect(rode.pictures).toBe(onTheWay.length - WARM);
  const began = onTheWay[WARM]?.at ?? 0;
  for (const [nth, { at, seconds }] of onTheWay.entries()) {
    expect(seconds).toBeCloseTo(nth < WARM ? 0 : (at - began) / 1000, 9);
  }
  // The middle of each part first, because a slow laptop gets no further.
  expect(after.map(({ seconds }) => Math.round(1000 * seconds))).toEqual([2000, 5000, 667, 4333, 3333, 5667]);

  expect(parts?.map(({ shows }) => shows)).toEqual(['a zoom', 'a night']);
  for (const [part, whole] of [2, 6].entries()) {
    expect(parts?.[part]?.needed.middle).toBeCloseTo(whole, 5);
    expect(parts?.[part]?.needed.most).toBeCloseTo(whole, 5);
    expect(parts?.[part]?.passes.ink?.most).toBeCloseTo(whole / 4, 5);
  }
  expect(needed?.most).toBeCloseTo(6, 5);
  expect(shares?.surfaces.most).toBeCloseTo(4.5, 5);
  expect(shares?.ink.most).toBeCloseTo(1.5, 5);
});

test('no moment counts for two passes, where the chip starts on a picture before it is done with the last', async () => {
  const { parts, needed, shares } = await played({ works, overlap: 5 });
  for (const [part, whole] of [2, 6].entries()) {
    expect(parts?.[part]?.needed.most).toBeCloseTo(whole, 5);
    expect(parts?.[part]?.passes.surfaces?.most).toBeCloseTo((3 * whole) / 4, 5);
    expect(parts?.[part]?.passes.ink?.most).toBeCloseTo(whole / 4, 5);
  }
  expect(needed?.most).toBeCloseTo(6, 5);
  expect((shares?.surfaces.most ?? 0) + (shares?.ink.most ?? 0)).toBeCloseTo(6, 5);
});

test('the strokes of a film are followed all through it, in pixels of the picture that the limits count in', async () => {
  const { strokes } = await played({ works });
  expect(told.looks).toHaveLength(6 * 30);
  expect(Math.min(...told.looks)).toBeCloseTo(1 / 60, 9);
  expect(Math.max(...told.looks)).toBeCloseTo(6 - 1 / 60, 9);
  expect(strokes?.stray.middle).toBeCloseTo((0.5 * 720) / 200, 9);
});

test('a film whose chip cannot be timed keeps the rest of what it has told, and says why', async () => {
  // Only the first of many alike is drawn. So the film itself is not touched, and the timing after it is.
  const { trouble, needed, parts, strokes, ...rode } = await played({
    works: (pass) => (/ (?!1$)/.test(pass) ? 0.001 : 3),
  });
  expect(trouble).toMatch(/The chip has left some of them out, so no number is given\.$/);
  expect(needed).toBeUndefined();
  expect(parts).toEqual([]);
  expect(rode).toMatchObject({ punctual: 100, chip: { middle: expect.closeTo(6, 5) } });
  expect(strokes?.stray.count).toBe(6 * 30);
});

test('without a timer on the chip a film has no cost, and still counts as a film', async () => {
  const film = await played({ works, hasTimer: false });
  expect(film).not.toHaveProperty('needed');
  expect(film).not.toHaveProperty('shares');
  expect(film).toMatchObject({ parts: [], punctual: 100 });
});
