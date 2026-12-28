import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Plan, Spot } from '../../engine/plan/plan.ts';
import type { RingSeen, RingsSeen } from '../../engine/plan/rings.ts';
import { inPlaneOf } from '../../engine/shared/rings.ts';
import type { OpenPage, PinnedBrowser } from '../../tools/browser/browser.ts';
import { dot, type MetOnTheWay, metOnTheWay, type Ringed, upFrom } from '../oracles/rings.ts';
import { randomWholes } from '../random.ts';
import { ballAt, ballWith, lampAt, planByHand, SIDE } from './by-hand.ts';
import { startBrowser } from './kept.ts';

/* The rings of a ball, drawn on the software chip from plans that are written by hand. */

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

/** Says how much light comes from a place of the picture, counted from its middle to the right and up, in widths. */
type LightAt = (right: number, up: number) => number;

/** Draws a plan. Light is drawn as it is, and never softened. */
async function drawn(plan: Plan, perspective = 0): Promise<LightAt> {
  const eye = { frame: 'stars', from: [0, 0], turned: 0, tilt: 0, perspective } as const;
  await open.page.evaluate((plan) => globalThis.drawing.draw(plan, { style: { bright: 1 } }), {
    ...plan,
    eye,
  });
  const { data } = PNG.sync.read(await open.page.screenshot());
  expect(open.faults).toEqual([]);
  return (right, up) => {
    const [x, y] = [Math.floor((right + 0.5) * SIDE), Math.floor((0.5 - up) * SIDE)];
    const shown = Math.max(...data.subarray(4 * (y * SIDE + x), 4 * (y * SIDE + x) + 3)) / 255;
    return shown <= 0.04045 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4;
  };
}

/** The middles of so many pixels, evenly over the whole picture. */
const PLACES = Array.from({ length: 120 * 120 }, (_, at) => {
  return [((at % 120) + 0.5) / 120 - 0.5, (Math.floor(at / 120) + 0.5) / 120 - 0.5].map((place) => {
    return (Math.floor(place * SIDE) + 0.5) / SIDE;
  }) as [number, number];
});

/** Rings so thick that no light gets through them. */
function ringAt(from: number, to: number, more: Partial<RingSeen> = {}): RingSeen {
  return { look: 'ice rings', seed: 5, from, to, thick: 400, ...more };
}

function ringsAt(at: Spot, radius: number, up: Spot, rings: readonly RingSeen[]): RingsSeen {
  return { of: 'block:hand/it', at, radius, up, strength: 1, shade: 1, rings };
}

function unit([x, y, z]: Spot): Spot {
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}

const plus = (a: Spot, b: Spot, times: number): Spot => {
  return [a[0] + times * b[0], a[1] + times * b[1], a[2] + times * b[2]];
};

/** The eye, and the way that it looks at a place of the picture. */
function lookAt([right, up]: readonly [number, number], perspective: number): { from: Spot; way: Spot } {
  // It sets out so far before the middle that all of the test lies on its way.
  const back = perspective === 0 ? 5 : 1 / perspective;
  const from: Spot = perspective === 0 ? [right, up, back] : [0, 0, back];
  return { from, way: perspective === 0 ? [0, 0, -1] : unit([right, up, -back]) };
}

describe('the rings of a ball', { timeout: PATIENCE }, () => {
  const wholes = randomWholes(4417n);
  const lot = (from: number, to: number) => from + ((to - from) * wholes(0, 10_000)) / 10_000;

  test('hide, throw a shadow and lie in one just where lines of light say so', async () => {
    const count = { ball: 0, onBall: 0, lit: 0, dark: 0, nothing: 0 };
    for (let time = 0; time < 14; time += 1) {
      const perspective = time % 2 === 0 ? 0.83 : 0;
      const at: Spot = [lot(-0.1, 0.1), lot(-0.1, 0.1), lot(-0.1, 0.1)];
      const radius = lot(0.16, 0.22);
      // Every third ball is round, and the others are flatter from pole to pole, up to four tenths.
      const flat = time % 3 === 0 ? 0 : lot(0.05, 0.4);
      // Seen from low over their plane, both the rings and their shadow on the ball show.
      const up = unit([lot(-1, 1), lot(-1, 1), lot(-0.4, 0.4)]);
      const edges = [
        [1.25, 1.7],
        [1.9, 2.6],
      ] as const;
      const it: Ringed = {
        at,
        radius,
        flat,
        up,
        rings: edges.map(([inner, outer]) => [inner * radius, outer * radius] as const),
      };
      // The lamp stands on the side of the rings that the eye sees, so what it lights is bright.
      const toEye: Spot = perspective === 0 ? [0, 0, 1] : unit(plus([0, 0, 1 / perspective], at, -1));
      let lampWay = unit([lot(-1, 1), lot(-1, 1), lot(0.3, 1.5)]);
      if (dot(lampWay, up) * dot(toEye, up) < 0) lampWay = plus(lampWay, up, -2 * dot(lampWay, up));
      // Rings are seen badly from their edge, and hardly at all where the lamp stands behind them.
      if (Math.abs(dot(lampWay, up)) < 0.12 || Math.abs(dot(toEye, up)) < 0.15) continue;
      if (dot(lampWay, toEye) < 0.2) continue;
      const lamp = lampAt('sun', plus(at, lampWay, 4000), 0.5);
      const rings = [
        ringsAt(
          at,
          radius,
          up,
          edges.map(([from, to]) => ringAt(from, to)),
        ),
      ];
      const axes = [...inPlaneOf(up), up] as const;
      const things = [ballWith(ballAt('it', at, radius), { look: 'ice', axes, ...(flat > 0 && { flat }) })];
      const light = await drawn(planByHand({ things, lamps: [lamp], rings }), perspective);

      /** What a place shows, or nothing where an edge of anything runs close by. */
      const shownAt = (place: readonly [number, number]) => {
        const near = [
          [0, 0],
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].map(([right = 0, up = 0]) => {
          const beside = [place[0] + (1.6 * right) / SIDE, place[1] + (1.6 * up) / SIDE] as const;
          return whatIsSeen(it, lampWay, lookAt(beside, perspective));
        });
        return near.every((other) => other === near[0]) ? near[0] : undefined;
      };
      for (const place of PLACES) {
        const what = shownAt(place);
        if (!what) continue;
        const bright = light(...place);
        const said = `${what} at ${place.map((share) => share.toFixed(3))} in picture ${time}`;
        if (what === 'lit ring') expect(bright, said).toBeGreaterThan(0.025);
        if (what === 'dark ring') expect(bright, said).toBeLessThan(0.02);
        if (what === 'ball behind a ring from its lamp') expect(bright, said).toBeLessThan(0.003);
        if (what === 'lit ball') expect(bright, said).toBeGreaterThan(0.012);
        if (what === 'nothing') expect(bright, said).toBeLessThan(0.0005);
        count[COUNTED[what]] += 1;
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(60);
  });

  test('let through as much of what is behind them as their rubble leaves', async () => {
    const things = [
      ballWith(ballAt('it', [0, 0, 0], 0.3), { look: 'ice', light: { watts: 1, kelvin: 5800 } }),
    ];
    // The rings of a ball far off, straight between the eye and the ball that shines by itself. No lamp shines on them.
    const up = unit([0.3, 0.5, 0.8]);
    const mean = async (thick: number, tilt = up) => {
      const rings = thick === 0 ? [] : [ringsAt([0, 0, 0.9], 0.01, tilt, [ringAt(2, 400, { thick })])];
      const star = ballWith(things[0] as (typeof things)[0], { look: 'star' });
      const light = await drawn(planByHand({ things: [star], ...(thick > 0 && { rings }) }));
      // In the middle there is a hole in them.
      const places = PLACES.filter(([right, up]) => Math.abs(Math.hypot(right, up) - 0.15) < 0.1);
      return places.reduce((sum, place) => sum + light(...place), 0) / places.length;
    };
    const all = await mean(0);
    expect(all).toBeGreaterThan(0.2);
    for (const thick of [0.1, 0.5, 1.5]) {
      // Seen aslant, there is more rubble on the way. Its ringlets let a little more through than an even sheet.
      const even = Math.exp(-thick / 0.8);
      const left = (await mean(thick)) / all;
      expect(left, `${thick}`).toBeGreaterThan(even - 0.02);
      expect(left, `${thick}`).toBeLessThan(even + 0.1);
    }
    expect((await mean(400)) / all).toBeLessThan(0.002);
  });

  test('are bright from the side of the lamp, and only what is thin shines through to the other', async () => {
    // Both lamps stand as far to the side of the eye, one on this side of the rings and one on the other.
    const [near, far] = [unit([0, 3.7, 1]), unit([0, -3.7, 1])];
    const seen = async (thick: number, way: Spot) => {
      const rings = [ringsAt([0, 0, 0], 0.05, unit([0, 0.6, 0.8]), [ringAt(2, 8, { thick })])];
      const light = await drawn(planByHand({ lamps: [lampAt('sun', plus([0, 0, 0], way, 5000), 1)], rings }));
      const places = PLACES.filter(([right, up]) => Math.abs(Math.hypot(right, up / 0.8) - 0.25) < 0.1);
      return places.reduce((sum, place) => sum + light(...place), 0) / places.length;
    };
    const [thinLit, thickLit] = [await seen(0.1, near), await seen(4, near)];
    const [thinDark, thickDark] = [await seen(0.1, far), await seen(4, far)];
    expect(thinDark / thinLit).toBeGreaterThan(0.7);
    expect(thinDark / thinLit).toBeLessThan(1.1);
    expect(thickLit).toBeGreaterThan(4 * thinLit);
    expect(thickDark).toBeLessThan(thinDark);
  });

  test('go clear where they are told weak, and draw nothing where a plan holds none', async () => {
    const lamps = [lampAt('sun', [2000, 1000, 5000], 1)];
    const lit = async (strength: number) => {
      const rings = [{ ...ringsAt([0, 0, 0], 0.05, [0, 0, 1], [ringAt(2, 8)]), strength }];
      const light = await drawn(planByHand({ lamps, rings }));
      return light(0.25, 0);
    };
    const [whole, half] = [await lit(1), await lit(0.5)];
    expect(half / whole).toBeGreaterThan(0.45);
    expect(half / whole).toBeLessThan(0.55);
    expect(await lit(0)).toBe(0);
    const none = await drawn(planByHand({ lamps, rings: [] }));
    expect(Math.max(...PLACES.map((place) => none(...place)))).toBe(0);
  });
});

type Seen = 'lit ring' | 'dark ring' | 'ball behind a ring from its lamp' | 'lit ball' | 'nothing' | 'night';

const COUNTED = {
  'lit ring': 'lit',
  'dark ring': 'dark',
  'ball behind a ring from its lamp': 'onBall',
  'lit ball': 'ball',
  nothing: 'nothing',
  night: 'nothing',
} as const satisfies Record<Seen, string>;

/** What the eye meets first on one way, and whether the lamp reaches that. */
function whatIsSeen(it: Ringed, lampWay: Spot, { from, way }: { from: Spot; way: Spot }): Seen {
  const [met]: readonly (MetOnTheWay | undefined)[] = metOnTheWay(it, from, way);
  if (!met) return 'nothing';
  const place = plus(from, way, met.far);
  const between = metOnTheWay(it, place, lampWay);
  if (met.what === 'ring') return between.some(({ what }) => what === 'ball') ? 'dark ring' : 'lit ring';
  const rise = dot(upFrom(it, place), lampWay);
  if (rise < 0.15) return 'night';
  return between.some(({ what }) => what === 'ring') ? 'ball behind a ring from its lamp' : 'lit ball';
}
