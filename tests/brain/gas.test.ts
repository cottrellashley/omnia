import { expect, test } from 'vitest';
import type { CloudOutside } from '../../contract/outside.ts';
import { lights, lookAt, type SpaceSeen } from './strewn.ts';
import { WINDOW } from './views.ts';

/* How much a picture shows of the gas between the galaxies of a web. */

const web = (voids: number) => ({ web: { radius: 4.4e26, voids } });
const gas = (voids: number, there?: readonly number[]) =>
  ({
    name: `${voids} ${there}`,
    look: 'gas',
    material: 'gas',
    seed: 1,
    rags: 1,
    light: { watts: 1e40, kelvin: 40_000, knots: 3200 },
    spread: web(voids),
    ...(there && {
      there: there.map((share, one) => ({ date: { date: { day: 1000 * one, nanoseconds: 0 } }, share })),
    }),
  }) as unknown as CloudOutside;

/** Three webs, one in the other, as our own universe has them. */
const THREE = [gas(7e25), gas(8.8e24), gas(2e24)];
/** From all that there is down to a single galaxy, in steps of a fiftieth. */
const WIDTHS = Array.from({ length: 460 }, (_, step) => 8.8e26 / 1.02 ** step);

const seeing = (clouds: readonly CloudOutside[], width: number, day = 0) =>
  lookAt({ clouds }, { width, from: [-70, 35], date: { day, nanoseconds: 0 } }, WINDOW);

/** How brightly each gas glows in a picture, by its place in the list. */
function glowsOf({ strewn }: SpaceSeen): ReadonlyMap<number, number> {
  const clouds = strewn.flatMap((thing) => thing.clouds);
  return new Map(clouds.map(({ part, there, web }) => [part, there * (web?.glows ?? 0)]));
}

const sumOf = (glows: ReadonlyMap<number, number>) => [...glows.values()].reduce((sum, one) => sum + one, 0);

test('webs of several sizes hand over to each other, and all together are never brighter than one', () => {
  let before: ReadonlyMap<number, number> | undefined;
  for (const width of WIDTHS) {
    const glows = glowsOf(seeing(THREE, width));
    expect(sumOf(glows), `${width} m`).toBeLessThan(1 + 1e-9);
    // From the whole down to where the empty places of the smallest are as wide as the picture, some of it is always seen.
    if (width > 4.4e24) expect(sumOf(glows), `${width} m`).toBeGreaterThan(0.75);
    for (const part of THREE.keys()) {
      const [now, was] = [glows.get(part) ?? 0, before?.get(part) ?? 0];
      if (before) expect(Math.abs(now - was), `${part} at ${width} m`).toBeLessThan(0.07);
    }
    before = glows;
  }
  // Nobody sees any of it from as close by as this. It is named all the same, so that the chip has its threads in time.
  expect([...(before?.values() ?? [])]).toEqual([0, 0, 0]);
});

test('one gas hands over to the next as time goes, and is no brighter than one at any date', () => {
  const both = [gas(7e25, [1, 0.8, 0]), gas(7e25, [0, 0.7, 1])];
  for (let day = 0; day <= 2000; day += 50) {
    const glows = sumOf(glowsOf(seeing(both, 4e26, day)));
    expect(glows, `day ${day}`).toBeLessThan(1 + 1e-9);
    expect(glows, `day ${day}`).toBeGreaterThan(0.99);
  }
});

test('the gas of a web changes the brightness of nothing else, however much light it gives', () => {
  const galaxies = lights({
    seed: 1,
    count: 2e10,
    greatest: 500,
    each: {
      radius: { least: 3e20, most: 1.2e21 },
      light: { watts: { least: 1.5e37, most: 2.2e38 }, kelvin: { least: 3900, most: 11_000 } },
    },
    spread: web(1.6e24),
  });
  for (const width of [8.8e26, 1e25, 2e24]) {
    const looking = { width, from: [-70, 35] } as const;
    const alone = lookAt({ swarms: [galaxies] }, looking, WINDOW);
    const together = lookAt({ swarms: [galaxies], clouds: THREE }, looking, WINDOW);
    expect(together.exposure).toBe(alone.exposure);
    expect(together.strewn[0]?.swarms).toEqual(alone.strewn[0]?.swarms);
  }
});
