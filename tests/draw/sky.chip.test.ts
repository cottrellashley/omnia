import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { AxesSeen, Plan, Spot } from '../../engine/plan/plan.ts';
import { SKY, skyAt } from '../../kit/looks/sky.ts';
import type { OpenPage, PinnedBrowser } from '../../tools/browser/browser.ts';
import { ballAt, ballWith, lampAt, planByHand, SIDE } from './by-hand.ts';
import { startBrowser } from './kept.ts';

/* The clouds over a body, drawn on the software chip. */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 60_000;
const RADIUS = 0.45;

let browser: PinnedBrowser;
let open: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  open = await browser.open('tests/draw/page/index.html', { width: SIDE, height: SIDE });
  await open.page.waitForFunction(() => 'drawing' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

type Pixels = Uint8Array | Uint8ClampedArray;

/** Its looks are few, so that the software chip is quick to build what draws them. */
async function drawn(plan: Plan): Promise<Pixels> {
  await open.page.evaluate((plan) => globalThis.drawing.draw(plan, { looks: ['ice', 'land', 'sea'] }), plan);
  const { data } = PNG.sync.read(await open.page.screenshot());
  expect(open.faults).toEqual([]);
  return data;
}

/** Each pixel that sees the ground, but for the edge, with the way to that spot from the middle of the ball. */
function* onBall(): Generator<{ readonly first: number; readonly way: Spot }> {
  for (let at = 0; at < SIDE * SIDE; at += 1) {
    const right = (((at % SIDE) + 0.5) / SIDE - 0.5) / RADIUS;
    const up = (0.5 - (Math.floor(at / SIDE) + 0.5) / SIDE) / RADIUS;
    const beside = Math.hypot(right, up);
    if (beside < 0.9) yield { first: 4 * at, way: [right, up, Math.sqrt(1 - beside * beside)] };
  }
}

/** The north of the ground is seen in the middle, or its equator with this longitude. */
const FROM_NORTH: AxesSeen = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
function fromBeside(longitude: number): AxesSeen {
  const [cos, sin] = [Math.cos(longitude), Math.sin(longitude)];
  return [
    [-sin, 0, cos],
    [cos, 0, sin],
    [0, 1, 0],
  ];
}

function seaAt(axes: AxesSeen, more: object = {}) {
  return ballWith(ballAt('it', [0, 0, 0], RADIUS), { look: 'sea', axes, ...more });
}

describe('clouds', { timeout: PATIENCE }, () => {
  /** Far above the picture, so that its own glare does not lie over the ball. */
  const sun = lampAt('sun', [0, 2000, 10_000], 40);
  /** On this day the sky is one weather alone, and it lies as it does on the map. */
  const day = 3 * 3281;

  test('a cloud shades only the sunlit side, and only while the weather can be followed', async () => {
    // Hold the light on the water still. Turn just the lamp that the dated weather sees
    // so the change of light can only have come from clouds between it and the ground.
    const it = { ...seaAt(FROM_NORTH), drawn: 'globe' as const };
    const picture = (lamp: Spot, pace = 0) =>
      drawn(
        planByHand({
          date: { day, nanoseconds: 0 },
          things: [it],
          lamps: [sun],
          pace,
          globes: [
            {
              of: it.thing,
              gone: 1,
              at: it.at,
              radius: RADIUS,
              axes: FROM_NORTH,
              layers: [],
              dated: { lamp, season: [0, 0], evened: 0, lit: 0, ice: 0, sea: 0 },
            },
          ],
        }),
      );
    const still = await picture([0, 0, 0]);
    for (const x of [-1, 1]) {
      const shaded = await picture([x, 0, 0]);
      let dimmer = 0;
      for (const { first, way } of onBall()) {
        const change = (still[first + 2] ?? 0) - (shaded[first + 2] ?? 0);
        if (x * way[0] < 0 && change !== 0) throw new Error('The night side changed.');
        if (change > 2) dimmer++;
      }
      expect(dimmer).toBeGreaterThan(100);
    }
    const fast = 12 * 86_400;
    const mean = Buffer.from(await picture([0, 0, 0], fast));
    expect(mean.equals(Buffer.from(await picture([1, 0, 0], fast)))).toBe(true);
  });

  /** The weather in the file, as a browser takes it apart. */
  async function readMap(): Promise<(side: number, across: number, down: number) => number> {
    const { side } = SKY;
    const grey = await open.page.evaluate(
      async ([address, wide, high]) => {
        const file = await createImageBitmap(await (await fetch(address)).blob(), {
          colorSpaceConversion: 'none',
        });
        const canvas = new OffscreenCanvas(wide, high);
        const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
        context.drawImage(file, 0, 0);
        const { data } = context.getImageData(0, 0, wide, high);
        return btoa(
          Array.from({ length: wide * high }, (_, at) => String.fromCharCode(data[4 * at] ?? 0)).join(''),
        );
      },
      ['/kit/looks/sky.webp', 3 * side, 2 * side] as const,
    );
    const pixels = Buffer.from(grey, 'base64');
    return (face, across, down) => {
      const [left, top] = [(face % 3) * side, Math.floor(face / 3) * side];
      return pixels[(top + down) * 3 * side + left + across] ?? 0;
    };
  }

  /** The least and the most of the map round the spot that lies this way, over about two pixels of the picture. */
  function mapRound(map: Awaited<ReturnType<typeof readMap>>, [x, y, z]: Spot): [number, number] {
    const [wide, high, deep] = [Math.abs(x), Math.abs(y), Math.abs(z)];
    const most = Math.max(wide, high, deep);
    // The sides of a cube, and the ways to the right and down on each, as every chip counts them.
    const [face, right, down] =
      most === wide
        ? x > 0
          ? [0, -z, -y]
          : [1, z, -y]
        : most === high
          ? y > 0
            ? [2, x, z]
            : [3, x, -z]
          : z > 0
            ? [4, x, -y]
            : [5, -x, -y];
    const [across, under] = [right, down].map((far) => Math.round((far / most / 2 + 0.5) * SKY.side - 0.5));
    const round: number[] = [];
    for (let one = -3; one <= 3; one += 1) {
      for (let other = -3; other <= 3; other += 1) {
        const [a, b] = [(across ?? 0) + one, (under ?? 0) + other];
        if (Math.min(a, b) >= 0 && Math.max(a, b) < SKY.side) round.push(map(face, a, b));
      }
    }
    return [Math.min(...round), Math.max(...round)];
  }

  test.for([
    { seen: 'from over the north', axes: FROM_NORTH },
    { seen: 'from beside', axes: fromBeside(0.7) },
    { seen: 'from the other side', axes: fromBeside(3.9) },
  ])('lie where the map has them, $seen', async ({ axes }) => {
    const date = { day, nanoseconds: 0 };
    const { turned, days, strength } = skyAt(date, 0);
    expect([days[0], ...strength]).toEqual([0, 1, 0]);
    const map = await readMap();
    const picture = await drawn(planByHand({ date, things: [seaAt(axes)], lamps: [sun] }));
    const count = { cloudy: 0, clear: 0, wrong: 0 };
    for (const { first, way } of onBall()) {
      // Near the middle the open sea throws the light of the lamp back like a mirror.
      if (Math.hypot(way[0], way[1]) < 0.4) continue;
      // The same way along the axes of the ground, and then along those of the map, which lies turned eastward over it.
      const [x, y, z] = axes.map((axis) =>
        axis.reduce((sum, part, at) => sum + part * (way[at] ?? 0), 0),
      ) as [number, number, number];
      const [round, level] = [Math.atan2(y, x) - Math.abs(turned[0]), Math.hypot(x, y)];
      const onMap: Spot = [level * Math.cos(round), level * Math.sin(round), Math.sign(turned[0]) * z];
      const [least, most] = mapRound(map, onMap);
      const red = picture[first] ?? 0;
      // What hides nearly all of the sea is bright, and an open sea has hardly any red.
      if (least > 160) {
        count.cloudy += 1;
        if (red < 110) count.wrong += 1;
      } else if (most === 0) {
        count.clear += 1;
        if (red > 70) count.wrong += 1;
      }
    }
    expect(count.clear).toBeGreaterThan(500);
    expect(count.cloudy).toBeGreaterThan(200);
    expect(count.wrong / (count.clear + count.cloudy)).toBeLessThan(0.01);
  });
});
