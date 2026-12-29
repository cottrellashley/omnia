import { PNG } from 'pngjs';
import { expect } from 'vitest';
import type { Ball, Lamp, Plan, Spot, ThingSeen } from '../../engine/plan/plan.ts';
import type { PinnedBrowser, Window } from '../../tools/browser/browser.ts';

/* Balls that a test sets where it wants them, and the light that a picture of them shows. */

/** A ball without a map. `ball` says what is not as usual on its ground. */
export function ballOf(
  name: string,
  at: Spot,
  radius: number,
  { ball, ...more }: Partial<Omit<ThingSeen, 'ball'>> & { readonly ball?: Partial<Ball> } = {},
): ThingSeen {
  return {
    thing: `block:made/${name}`,
    drawn: 'ball',
    at,
    radius,
    strength: 1,
    sign: 0,
    rank: 1,
    marks: [],
    ...more,
    ball: {
      look: 'ice',
      material: 'water',
      // The place where its equator meets its first meridian faces the eye, and its north is up.
      axes: [
        [0, 0, 1],
        [1, 0, 0],
        [0, 1, 0],
      ],
      areLooksHeld: true,
      layers: [],
      ...ball,
    },
  };
}

export function lampOf(name: string, at: Spot, more: Partial<Lamp> = {}): Lamp {
  return {
    thing: `block:made/${name}`,
    at,
    radius: 0.005 * Math.hypot(...at),
    watts: 1,
    kelvin: 5800,
    // The light alone counts here, and no glare lies over the picture.
    shows: 0,
    glares: 0,
    ...more,
  };
}

/** A plan of a few balls. It asks for so many pixels, and its short side is one width. */
export function planOf({ width, height }: Window, shows: Partial<Plan>): Plan {
  const size = { across: width, down: height };
  return {
    release: 'made',
    window: { ...size, quality: { ...size, pictures: 60 }, beat: 0 },
    date: { day: 0, nanoseconds: 0 },
    pace: 0,
    width: 1,
    chosen: { thing: 'block:made/first', state: 'there' },
    crossings: [],
    things: [],
    orbits: [],
    lamps: [],
    shadows: [],
    globes: [],
    strewn: [],
    points: [],
    exposure: 0,
    lands: [],
    stays: [],
    restsOn: { directory: [], pages: [] },
    needs: [],
    ...shows,
  };
}

/** What a picture shows at a pixel, as amounts of light from 0 to 1. Pixels are counted from the upper left. */
export type Light = (x: number, y: number) => readonly [red: number, green: number, blue: number];

/** Opens a page of its own, which draws plans in a window of this size, or of so many times its size. */
export async function openPage(browser: PinnedBrowser, { width, height }: Window) {
  const { page, faults } = await browser.open('tests/draw/page/index.html', { width, height });
  await page.waitForFunction(() => 'drawing' in globalThis);
  return async (shows: Partial<Plan>, times = 1): Promise<Light> => {
    const window = { width: times * width, height: times * height };
    await page.setViewportSize(window);
    await page.evaluate((plan) => globalThis.drawing.draw(plan), planOf(window, shows));
    const { data } = PNG.sync.read(await page.screenshot());
    expect(faults).toEqual([]);
    return (x, y) => {
      const first = 4 * (y * window.width + x);
      return [0, 1, 2].map((colour) => lightOf(data[first + colour] ?? 0)) as [number, number, number];
    };
  };
}

/** The amount of light that a number of the screen stands for, as the standard sRGB has it. */
function lightOf(shown: number): number {
  const share = shown / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
}
