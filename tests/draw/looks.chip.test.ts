import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { AxesSeen, Plan, Spot } from '../../engine/plan/plan.ts';
import { colourOfLook } from '../../kit/looks/looks.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { ballAt, ballWith, lampAt, planByHand, SIDE } from './by-hand.ts';

/* What whole bodies look like from space, drawn on the software chip. */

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

type Light = readonly number[];

/** North is at the top, and the ground is turned a little, so that no body shows the seam of its patterns alone. */
const AXES: AxesSeen = [
  [0.8, 0, -0.6],
  [0.6, 0, 0.8],
  [0, 1, 0],
];

/** The light that comes from the discs of some bodies, pixel by pixel. Light is drawn as it is, and never softened. */
async function lightFrom(plan: Plan): Promise<Light[][]> {
  await open.page.evaluate((plan) => globalThis.drawing.draw(plan, { style: { bright: 1 } }), plan);
  const { data } = PNG.sync.read(await open.page.screenshot());
  expect(open.faults).toEqual([]);
  const asLight = (shown: number) => {
    return shown <= 0.04045 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4;
  };
  return plan.things.map(({ at: [right, up], radius }) => {
    const pixels: Light[] = [];
    for (let at = 0; at < SIDE * SIDE; at += 1) {
      const across = ((at % SIDE) + 0.5) / SIDE - 0.5 - right;
      const down = (Math.floor(at / SIDE) + 0.5) / SIDE - 0.5 + up;
      if (Math.hypot(across, down) > 0.98 * radius) continue;
      pixels.push([0, 1, 2].map((part) => asLight((data[4 * at + part] ?? 0) / 255)));
    }
    return pixels;
  });
}

function meanOf(pixels: readonly Light[]): Light {
  return [0, 1, 2].map((part) => pixels.reduce((sum, one) => sum + (one[part] ?? 0), 0) / pixels.length);
}

/** The looks of bodies that are seen whole from space. They stand in three rows of three. */
const LOOKS = [
  'bare rock',
  'red dust',
  'banded gas',
  'pale gas',
  'blue gas',
  'hazy gas',
  'thick cloud',
  'orange haze',
  'sulphur',
];

test('a body has the same colour as a ball and as a point of light', { timeout: PATIENCE }, async () => {
  const things = LOOKS.map((look, at) => {
    const middle: Spot = [((at % 3) - 1) / 3, (1 - Math.floor(at / 3)) / 3, 0];
    return ballWith(ballAt(`body ${at}`, middle, 0.15), { look, axes: AXES });
  });
  // The lamp stands far to one side of the picture, so that its own glare does not lie over the bodies.
  const lamps = [lampAt('sun', [0, 2000, 10_000], 40)];
  for (const [at, pixels] of (await lightFrom(planByHand({ things, lamps }))).entries()) {
    const look = LOOKS[at] as string;
    const mean = meanOf(pixels);
    const most = Math.max(...mean);
    expect(most, look).toBeGreaterThan(0.08);
    // A point is bright, so its colour is told a little paler than that of the ball.
    for (const [part, afar] of colourOfLook(look).entries()) {
      expect((mean[part] ?? 0) / most, look).toBeLessThan(afar + 0.04);
      expect((mean[part] ?? 0) / most, look).toBeGreaterThan(afar - 0.22);
    }
  }
});

describe('the face of a star', { timeout: PATIENCE }, () => {
  test('is dimmer and redder toward its edge, and has a few dark spots', async () => {
    const light = { watts: 1, kelvin: 5800 };
    const star = ballWith(ballAt('star', [0, 0, 0], 0.45), { look: 'star', axes: AXES, light });
    const [pixels = []] = await lightFrom(planByHand({ things: [star] }));
    const middle = meanOf(pixels.slice(Math.floor(0.45 * pixels.length), Math.floor(0.55 * pixels.length)));
    const edge = meanOf([...pixels.slice(0, 2000), ...pixels.slice(-2000)]);
    const [bright, dim] = [middle[0] ?? 0, edge[0] ?? 0];
    expect(dim).toBeLessThan(0.8 * bright);
    expect((edge[2] ?? 1) / dim).toBeLessThan((middle[2] ?? 0) / bright);
    const spots = pixels.filter(([red = 0]) => red < 0.4 * bright).length / pixels.length;
    expect(spots).toBeGreaterThan(0.0003);
    expect(spots).toBeLessThan(0.02);
  });
});
