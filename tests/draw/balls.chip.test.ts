import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { AxesSeen, LookSeen, Plan, Shadow, ThingSeen } from '../../engine/plan/plan.ts';
import type { OpenPage, PinnedBrowser } from '../../tools/browser/browser.ts';
import { ballAt, ballWith, lampAt, planByHand, SIDE } from './by-hand.ts';
import { startBrowser } from './kept.ts';

/* Balls, drawn on the software chip from plans that are written by hand. */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 60_000;

let browser: PinnedBrowser;
let open: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  open = await browser.open('tests/draw/page/index.html', { width: SIDE, height: SIDE });
  await open.page.waitForFunction(() => 'drawing' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

type Colour = readonly number[];

/** The colours of a picture, so many pixels to the right of its middle and above it. */
async function drawn(plan: Plan): Promise<(right: number, up: number) => Colour> {
  await open.page.evaluate((plan) => globalThis.drawing.draw(plan), plan);
  const { data } = PNG.sync.read(await open.page.screenshot());
  expect(open.faults).toEqual([]);
  return (right, up) => {
    const first = 4 * ((SIDE / 2 - 1 - up) * SIDE + SIDE / 2 + right);
    return [...data.subarray(first, first + 3)];
  };
}

const sun = lampAt('sun', [300, 200, 900], 5);

describe('a ball with many layers', { timeout: PATIENCE }, () => {
  const it = ballAt('it', [0, 0, 0], 0.4);
  const axes = it.ball?.axes ?? [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const layer = (name: string, look: string): LookSeen => {
    return {
      map: 'ground',
      layer: name,
      look,
      axes,
      faces: Array.from({ length: 6 }, () => ({ now: 'whole' })),
    };
  };
  const under = Array.from({ length: 24 }, (_, at) => layer(`${at}`, at % 2 ? 'sea' : 'land'));

  test.for(['ice', 'sea', 'land'])('shows the uppermost, which is %s', async (look) => {
    const top = layer('top', look);
    const seen = async (it: ThingSeen) => {
      const at = await drawn(planByHand({ things: [it], lamps: [sun] }));
      return [at(0, 0), at(90, 40), at(-60, 120), at(20, -150)];
    };
    const colours = await seen(ballWith(it, { layers: [top] }));
    expect(await seen(ballWith(it, { layers: [...under, top] }))).toEqual(colours);
    expect(Math.max(...colours.flat())).toBeGreaterThan(20);
  });
});

test('a body with air grows out of a point without a flicker, and is blue from the start', {
  timeout: PATIENCE,
}, async () => {
  const lamps = [lampAt('sun', [300, 100, 400], 5)];
  /** All the light of a ball that is so many pixels large, as a share of what its disc could give, for each colour. */
  const lightOf = async (pixels: number): Promise<Colour> => {
    // Its middle lies on no pixel in particular.
    const it = ballWith(ballAt('it', [0.0007, -0.0011, 0], pixels / SIDE), { look: 'sea' });
    const at = await drawn(planByHand({ things: [it], lamps }));
    const reach = Math.ceil(pixels) + 3;
    const sum = [0, 0, 0];
    for (let up = -reach; up < reach; up += 1) {
      for (let right = -reach; right < reach; right += 1) {
        for (const [part, value] of at(right, up).entries())
          sum[part] = (sum[part] ?? 0) + (value / 255) ** 2.2;
      }
    }
    return sum.map((all) => all / (Math.PI * pixels ** 2));
  };
  const lights: Colour[] = [];
  for (let pixels = 4; pixels < 64; pixels *= 2 ** (1 / 6)) lights.push(await lightOf(pixels));
  const blue = lights.map(([, , blue = 0]) => blue);
  expect(Math.min(...blue)).toBeGreaterThan(0.6 * Math.max(...blue));
  for (const [at, light] of blue.entries()) {
    const before = blue[at - 1];
    // Its air is far thinner than a pixel. A pixel that takes only one way through it takes too much or nothing.
    if (before) expect(Math.abs(light / before - 1), `${at} steps on`).toBeLessThan(at < 8 ? 0.1 : 0.06);
  }
});

test('no dark line runs between the night and the day of a ball', { timeout: PATIENCE }, async () => {
  const lamps = [lampAt('sun', [900, 0, 0], 5)];
  for (const look of ['bare rock', 'sea']) {
    const at = await drawn(planByHand({ things: [ballWith(ballAt('it', [0, 0, 0], 0.4), { look })], lamps }));
    // Day begins on a line up and down through the middle, so all of these rows show the same.
    const rows = Array.from({ length: 41 }, (_, row) => row - 20);
    const lightOf = (right: number) => {
      const lights = rows.map((up) => at(right, up).reduce((sum, part) => sum + part, 0));
      return lights.reduce((sum, light) => sum + light, 0) / rows.length;
    };
    // The dim light of the night comes from the eye, so it falls off toward the edge of the ball. Here it does so by less than
    // a twentieth, and at the last of these the lamp stands high enough to give all the light.
    const reach = Math.round(0.1 * SIDE);
    const night = lightOf(-reach);
    expect(night, look).toBeGreaterThan(0);
    expect(lightOf(reach), look).toBeGreaterThan(2 * night);
    // Each of the three colours is cut to a whole number, and at night those are small.
    const least = 0.8 * night - 3;
    for (let right = -reach; right <= reach; right++) {
      expect(lightOf(right), `${look}, ${right} pixels from where day begins`).toBeGreaterThan(least);
    }
  }
});

test('air gives no light where something else stands before the lamp', { timeout: PATIENCE }, async () => {
  // The edge of this ball runs through the middle of the picture, and its air is 20 pixels high.
  const it = ballWith(ballAt('it', [0, -3, 0], 3), { look: 'sea' });
  const lamps = [lampAt('sun', [0, 900, 400], 5)];
  const before: Shadow = {
    on: it.thing,
    of: 'block:hand/moon',
    lamp: 'block:hand/sun',
    at: [0, 45, 20],
    radius: 20,
    strength: 1,
  };
  const inLight = await drawn(planByHand({ things: [it], lamps }));
  const [air, ground] = [inLight(0, 3), inLight(0, -30)];
  expect(Math.min(air[2] ?? 0, ground[2] ?? 0)).toBeGreaterThan(40);
  const inShadow = await drawn(planByHand({ things: [it], lamps, shadows: [before] }));
  expect(Math.max(...inShadow(0, 3))).toBeLessThan(4);
  expect(Math.max(...inShadow(0, -30))).toBeLessThan((ground[2] ?? 0) / 2);
});

test('ground close by has no veil of air before it, however far the eye leans back', {
  timeout: PATIENCE,
}, async () => {
  /** The colour of the ground in the middle of a picture so narrow that an eye before it stands deep in the air. */
  const seen = async (leans: number, wide: number): Promise<Colour> => {
    const [sin, cos] = [Math.sin(leans), Math.cos(leans)];
    const [north, up] = [sin / wide, cos / wide];
    // The ball turns with the eye, so the same spot of it lies in the middle.
    const axes: AxesSeen = [
      [0, sin, cos],
      [1, 0, 0],
      [0, cos, -sin],
    ];
    const it = ballWith(ballAt('it', [0, -north, -up], 1 / wide), { look: 'bare land', axes });
    // The lamp stands in the east each time, equally high over that ground, and far to one side of the picture.
    const lamp = lampAt('sun', [1000 / wide, 900 * north, 900 * up], 1);
    const at = await drawn(planByHand({ things: [it], lamps: [lamp] }));
    const spots = [-200, -100, 0, 100, 199].flatMap((right) => [-200, 0, 199].map((up) => at(right, up)));
    return [0, 1, 2].map((part) => spots.reduce((sum, one) => sum + (one[part] ?? 0), 0) / spots.length);
  };
  // As shares of the radius of the ball. Its air gets thinner by 2.718 times over 0.0016 of that.
  for (const wide of [1e-5, 1e-7]) {
    const [straight, aslant] = [await seen(0, wide), await seen(Math.PI / 4, wide)];
    for (const [part, value] of straight.entries()) expect(aslant[part]).toBeCloseTo(value, -0.6);
  }
  // From further up the air lies before it all the same.
  const [red = 0, , blue = 0] = await seen(Math.PI / 4, 1e-2);
  const [bare = 0, , clear = 0] = await seen(Math.PI / 4, 1e-7);
  expect(blue / red).toBeGreaterThan((1.1 * clear) / bare);
});

test('ejecta in front adds light and the same knot behind a solid planet is hidden', {
  timeout: PATIENCE,
}, async () => {
  const world = ballAt('planet', [0, 0, 0], 0.3);
  const eye = { frame: 'stars', from: [0, 0], turned: 0, tilt: 0, perspective: 0.7 } as const;
  const sample = async (z?: number) => {
    const knots =
      z === undefined
        ? []
        : [
            {
              at: [0, 0, z] as const,
              spread: 0.065,
              seed: 173,
              heat: 1,
              strength: 1,
              branch: 'contact' as const,
            },
          ];
    const at = await drawn(
      planByHand({
        eye,
        things: [world],
        ejecta: [
          {
            of: world.thing,
            axes: [
              [1, 0, 0],
              [0, 1, 0],
              [0, 0, 1],
            ],
            knots,
          },
        ],
      }),
    );
    let red = 0;
    for (let y = -20; y < 20; y++) for (let x = -20; x < 20; x++) red += at(x, y)[0] ?? 0;
    return red;
  };
  const blank = await sample();
  expect(await sample(-0.45)).toEqual(blank);
  expect(await sample(0.45)).toBeGreaterThan(blank + 5000);
});
