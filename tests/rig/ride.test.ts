import { afterEach, expect, test, vi } from 'vitest';
import plain from '../../apps/rig/journeys/plain.yaml?raw';
import { eyeOf, ride, WARM } from '../../apps/rig/journeys/ride.ts';
import { journeyIn, viewAt } from '../../apps/rig/journeys/way.ts';
import type { Eye } from '../../apps/rig/shapes/surfaces.ts';
import { pretendLaptop, type Truth } from './pretend.ts';

/** What the scene was told. It stands in for a scene on a chip. */
const told = vi.hoisted(() => ({ looks: [] as { at: number; eye: Eye }[], tiles: [] as number[] }));

vi.mock('../../apps/rig/shapes/scene.ts', () => ({
  buildScene: async () => ({
    eyes: { look: (eye: Eye) => told.looks.push({ at: performance.now(), eye }) },
    ground: { send: (tiles: number) => told.tiles.push(tiles) },
    passes: ['surfaces', 'gas'].map((name) => ({ name, onto: () => ({ colorAttachments: [] }), draw() {} })),
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  told.looks.length = 0;
  told.tiles.length = 0;
});

const journey = journeyIn(plain);
const ASPECT = 320 / 200;
const REFRESH = 1000 / 60;

/** Plays the journey over the plain field on a made-up laptop, with an input at each of some instants. */
async function played(truth: Omit<Truth, 'refresh'>, inputs: readonly number[] = []) {
  const laptop = pretendLaptop({ refresh: REFRESH, ...truth });
  for (const at of inputs) laptop.at(at, () => laptop.bench.inputs.push(at));
  return laptop.live(ride(laptop.bench, journey));
}

test('a ride looks where the journey is at each moment, and then at views all along it', async () => {
  // The wider the view, the more there is to draw.
  const works = () => 1 + (told.looks.at(-1)?.eye.reach[1] ?? 0) / 100;
  const { needed, ...rode } = await played({ works });
  expect(rode).toMatchObject({ journey: 'over the plain field', seconds: 60, punctual: 100, gaps: [] });
  expect(rode).not.toHaveProperty('trouble');

  const [onTheWay, after] = [told.looks.slice(0, -8), told.looks.slice(-8)];
  expect(rode.pictures).toBe(onTheWay.length - WARM);
  expect(told.tiles).toEqual(onTheWay.map(() => 1));
  const began = onTheWay[WARM]?.at ?? 0;
  for (const { at, eye } of onTheWay)
    expect(eye).toEqual(eyeOf(viewAt(journey, (at - began) / 1000), ASPECT));

  const views = [0, 5, 2, 7, 4, 1, 6, 3].map((view) => viewAt(journey, (60 * (view + 0.5)) / 8));
  expect(after.map(({ eye }) => eye)).toEqual(views.map((view) => eyeOf(view, ASPECT)));
  const widest = Math.max(...views.map(({ width }) => width));
  expect(needed?.most).toBeCloseTo(2 * (1 + widest / 200), 5);
});

test('each input moves the eye to the side or back again, and is answered', async () => {
  const inputs = [5_000.5, 9_000.5, 9_100.5, 30_000.5];
  const { answer } = await played({ works: () => 2 }, inputs);
  expect(answer?.count).toBe(4);
  const began = told.looks[WARM]?.at ?? 0;
  for (const { at, eye } of told.looks.slice(0, -8)) {
    const isAside = inputs.filter((input) => input < at).length % 2 === 1;
    expect(eye).toEqual(eyeOf(viewAt(journey, (at - began) / 1000), ASPECT, isAside ? 0.002 : 0));
  }
});

test('a ride whose chip cannot be timed at the end keeps what it has told, and says why', async () => {
  // Only the first of many alike is drawn. So the ride itself is not touched, and the timing after it is.
  const works = (pass: string) => (/ (?!1$)/.test(pass) ? 0.001 : 3);
  const { needed, trouble, ...rode } = await played({ works });
  expect(needed).toBeUndefined();
  expect(trouble).toMatch(/The chip has left some of them out, so no number is given\.$/);
  expect(rode).toMatchObject({ punctual: 100, chip: { middle: expect.closeTo(6, 5) } });
});
