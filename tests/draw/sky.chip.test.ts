import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { SECONDS_A_DAY } from '../../contract/time/dates.ts';
import type { AxesSeen, Plan, Spot } from '../../engine/plan/plan.ts';
import { SKY, skyAt } from '../../kit/looks/sky.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { ballAt, ballWith, lampAt, planByHand, SIDE } from './by-hand.ts';

/* The clouds over a body, and its light while days and years fly by, drawn on the software chip. */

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

describe('light', { timeout: PATIENCE }, () => {
  const date = { day: 0, nanoseconds: 0 };
  const pace = 100 * SECONDS_A_DAY;
  /** Where the lamp stands as seen from the ball, while its ground is seen from beside. */
  function lampOver(longitude: number, north: number) {
    const [up, level] = [Math.sin(north), Math.cos(north)];
    return lampAt(
      'sun',
      [1000 * level * Math.sin(longitude), 1000 * up, 1000 * level * Math.cos(longitude)],
      5,
    );
  }

  /** The most by which any pixel of two pictures differs. */
  function apart(one: Pixels, other: Pixels): number {
    let most = 0;
    for (const { first } of onBall()) {
      for (let part = 0; part < 3; part += 1) {
        most = Math.max(most, Math.abs((one[first + part] ?? 0) - (other[first + part] ?? 0)));
      }
    }
    return most;
  }

  const LEAN = 0.4;
  const seen = (rhythm: object | undefined, lamp: ReturnType<typeof lampOver>) =>
    drawn(planByHand({ date, pace, things: [seaAt(fromBeside(0), rhythm && { rhythm })], lamps: [lamp] }));

  test('is the same at any hour while days fly by, and is not while they go slowly', async () => {
    const [noon, evening] = [lampOver(0, 0.3), lampOver(1.3, 0.3)];
    const slow = { days: 0.1, years: 0, lean: LEAN };
    expect(apart(await seen(slow, noon), await seen(slow, evening))).toBeGreaterThan(60);
    const fast = { days: 100, years: 0.27, lean: LEAN };
    expect(apart(await seen(fast, noon), await seen(fast, evening))).toBeLessThanOrEqual(1);
  });

  test('is the same in any season while years fly by, and is not while only days do', async () => {
    const [summer, winter] = [lampOver(0.4, Math.asin(LEAN)), lampOver(2.8, -Math.asin(LEAN))];
    const days = { days: 100, years: 0.27, lean: LEAN };
    expect(apart(await seen(days, summer), await seen(days, winter))).toBeGreaterThan(30);
    const years = { days: 3650, years: 10, lean: LEAN };
    expect(apart(await seen(years, summer), await seen(years, winter))).toBeLessThanOrEqual(1);
  });
});
