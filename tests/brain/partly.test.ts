import { describe, expect, test } from 'vitest';
import { mixedOf, type Partly } from '../../engine/brain/partly.ts';
import { chances } from './views.ts';

/* How bright a picture is while only a part is there of what shines, held against pictures mixed one by one. */

interface Glow extends Partly {
  /** How bright it is where it fills the picture, for each unit of exposure and against how bright it may be. */
  readonly glare: number;
}

/** The exposure of a picture of some clouds before stars that ask for `stars`, or before nothing at all. */
const before = (glows: readonly Glow[], stars: number) => (has: readonly boolean[]) => {
  const all = stars + glows.reduce((sum, { glare }, at) => sum + (has[at] ? glare : 0), 0);
  return all > 0 ? 1 / all : 0;
};

const mixed = (glows: readonly Glow[], stars = 1) => mixedOf(glows, before(glows, stars));

/** The same, slow and obviously right: a great many pictures, each of which has a thing or has none of it. */
function slowlyMixed(glows: readonly Glow[], stars: number, many = 20_000) {
  const pictures = Array.from({ length: many }, (_, one) => {
    const at = (one + 0.5) / many;
    const has = glows.map(({ share, goes }) => (goes ? 1 - at < share : at < share));
    return { has, light: before(glows, stars)(has) };
  });
  const dimmest = Math.min(...pictures.map(({ light }) => light || Number.POSITIVE_INFINITY));
  const exposure = Math.exp(pictures.reduce((sum, { light }) => sum + Math.log(light || dimmest), 0) / many);
  const lit = glows.map(({ share }, one) => {
    if (share >= 1) return 1;
    const seen = pictures.reduce((sum, { has, light }) => sum + (has[one] ? light : 0), 0) / many;
    return Math.min(1, seen / (share * exposure));
  });
  return { exposure, lit };
}

/** How bright a glow is drawn, against how bright it may be. */
const drawn = (glow: Glow, { exposure, lit }: ReturnType<typeof mixedOf>, at = 0) => {
  return glow.share * glow.glare * exposure * (lit[at] as number);
};

test('is what many pictures come to that have each thing or have none of it', () => {
  const chance = chances(11n);
  for (let round = 0; round < 60; round += 1) {
    const glows = Array.from({ length: chance.whole(0, 5) }, (): Glow => {
      const share = chance.isSo(3) ? 1 : chance.between(0.01, 0.99);
      return { share, goes: chance.isSo(), glare: 10 ** chance.between(-3, 6) };
    });
    const stars = chance.isSo(3) && glows.length > 0 ? 0 : 10 ** chance.between(-4, 2);
    const [quick, slow] = [mixed(glows, stars), slowlyMixed(glows, stars)];
    expect(Math.log(quick.exposure / slow.exposure), JSON.stringify(glows)).toBeCloseTo(0, 2);
    for (const [one, lit] of quick.lit.entries()) {
      expect(lit / (slow.lit[one] as number), JSON.stringify(glows)).toBeCloseTo(1, 1);
    }
  }
});

describe('a cloud that is ten thousand times brighter than all the stars', () => {
  const cloud = (share: number, goes = false): Glow => ({ share, goes, glare: 1e4 });

  test('shows as much of itself as is there, and the picture goes over evenly', () => {
    const steps = 120;
    for (const goes of [false, true]) {
      let last = mixed([]).exposure;
      for (let step = 1; step <= steps; step += 1) {
        const glow = cloud(step / steps, goes);
        const now = mixed([glow]);
        expect(drawn(glow, now)).toBeCloseTo(step / steps, 3);
        // The light of all falls ten thousand times, by as many times in each of the steps.
        expect(Math.log(last / now.exposure)).toBeCloseTo(Math.log(1e4 + 1) / steps, 9);
        last = now.exposure;
      }
    }
  });

  test('leaves the picture as it is while it hands over to one as bright', () => {
    const whole = mixed([cloud(1)]);
    for (const share of [0.01, 0.3, 0.5, 0.9]) {
      const [goes, comes] = [cloud(1 - share, true), cloud(share)];
      const now = mixed([goes, comes]);
      expect(now.exposure / whole.exposure).toBeCloseTo(1, 9);
      expect(drawn(goes, now, 0) + drawn(comes, now, 1)).toBeCloseTo(1, 3);
    }
  });

  test('comes together with another one as if the two were one', () => {
    const other = (share: number): Glow => ({ share, goes: false, glare: 7e4 });
    const whole = mixed([cloud(1), other(1)]);
    for (const share of [0.1, 0.5, 0.9]) {
      const now = mixed([cloud(share), other(share)]);
      expect(drawn(cloud(share), now, 0)).toBeCloseTo(share * drawn(cloud(1), whole, 0), 9);
      expect(drawn(other(share), now, 1)).toBeCloseTo(share * drawn(other(1), whole, 1), 9);
    }
  });
});

test('what shines alone in the dark goes out as it goes', () => {
  for (const share of [0.9, 0.5, 0.1]) {
    const glow = { share, goes: true, glare: 30 };
    expect(drawn(glow, mixed([glow], 0))).toBeCloseTo(share, 9);
  }
});

test('nothing shines where there is nothing', () => {
  expect(mixed([], 0).exposure).toBe(0);
});
