import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { GALAXY, WEB } from './galaxies.ts';
import { type Looking, lookAtAll, PERSPECTIVE, type Placed, type SpaceSeen } from './strewn.ts';
import { WINDOW } from './views.ts';

/* How bright a galaxy is drawn that lies amid a web of others, and what it does to the light of all the rest. */

const galaxyAt = (x: number, y = 0, z = 0): Placed => ({ id: 'block:one', at: [x, y, z], strewn: GALAXY });
const seeing = (all: readonly Placed[], looking: Looking) => lookAtAll(all, looking, WINDOW);

/** From above, aslant, and right from its side. */
const SIDES: readonly Pair[] = [
  [30, 90],
  [30, 50],
  [-80, 20],
  [140, 0],
];

/** With how much of its light the galaxy is drawn: in full, and as a small disc. */
function litIn({ strewn, points }: SpaceSeen) {
  const full = strewn.find(({ of }) => of === 'block:one')?.swarms[0]?.left;
  const disc = points.find((one) => one.of === 'block:one')?.disc?.lit;
  return { full, disc };
}

describe('a galaxy amid a web of others', () => {
  test('is as bright as one that has a picture to itself, however small it looks and from every side', () => {
    for (const from of SIDES) {
      const alone = seeing([galaxyAt(0)], { width: 1.2e21, from });
      for (let width = 1.2e21; width < 2e22; width *= 1.3) {
        const amid = seeing([WEB, galaxyAt(0)], { width, from });
        // Whatever fills a pixel looks as bright from near as from far.
        const times = (amid.exposure * (litIn(amid).full ?? 0)) / (alone.exposure * (litIn(alone).full ?? 0));
        expect(times, `${from} ${width}`).toBeGreaterThan(0.9);
        expect(times, `${from} ${width}`).toBeLessThan(1.2);
      }
    }
  });

  test('leaves all others their light, as soon as it is no more than one of many', () => {
    for (const from of SIDES) {
      const others = seeing([WEB], { width: 2e22, from }).exposure;
      expect(seeing([WEB, galaxyAt(0)], { width: 2e22, from }).exposure / others).toBeGreaterThan(0.8);
      expect(seeing([WEB, galaxyAt(0)], { width: 1.2e21, from }).exposure / others).toBeLessThan(0.5);
    }
  });

  test('gives about as much light as a small disc as it does in full', () => {
    for (const from of SIDES) {
      for (let width = 2e22; width < 6e22; width *= 1.05) {
        const { full, disc } = litIn(seeing([WEB, galaxyAt(0)], { width, from }));
        if (full === undefined || disc === undefined) continue;
        // The one goes over into the other while it looks three times smaller, so a third more or less shows to nobody.
        expect(Math.max(disc / full, full / disc), `${from} ${width}`).toBeLessThan(4 / 3);
      }
    }
  });
});

describe('a galaxy beside the picture', () => {
  const width = 2e22;
  /** It lies as far from the middle as the eye, so it passes close by that while the eye turns. */
  const beside = galaxyAt((0.9 * width) / PERSPECTIVE);

  test('changes nothing where it lies well beside or behind the eye', () => {
    const from = [0, 8] as const;
    const { exposure } = seeing([WEB, galaxyAt(0)], { width, from });
    const behind = { ...galaxyAt((2 * width) / PERSPECTIVE), id: 'block:other' } as const;
    expect(seeing([WEB, galaxyAt(0), behind], { width, from }).exposure / exposure).toBeCloseTo(1, 9);
  });

  test('comes in and goes out without a jump in the light of the others', () => {
    let before = seeing([WEB, beside], { width, from: [-180, 8] }).exposure;
    for (let turned = -180; turned <= 180; turned += 0.5) {
      const { exposure } = seeing([WEB, beside], { width, from: [turned, 8] });
      expect(Math.max(exposure / before, before / exposure), `${turned}`).toBeLessThan(1.05);
      before = exposure;
    }
  });
});
