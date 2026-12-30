import { describe, expect, test } from 'vitest';
import type { CloudOutside, SwarmOutside } from '../../contract/outside.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { spaceIn } from '../../engine/brain/space.ts';
import type { Stand } from '../../engine/brain/stand.ts';
import { UPRIGHT } from '../../engine/brain/vectors.ts';
import { ROOM, TOGETHER } from '../../engine/plan/space.ts';
import { everyMember, pointsNamed } from '../oracles/strewn.ts';
import { DAY_0, type Looking, lights, lookAt, PERSPECTIVE, type SpaceSeen } from './strewn.ts';
import { chances, WINDOW } from './views.ts';

/* How bright deep space is drawn, and how much of it a picture asks for. */

const GALAXY = lights({
  seed: 7,
  count: 1e11,
  greatest: 100,
  spread: { disc: { radius: 5e20, half: 1.5e20, thick: 8e18 } },
});
const BALL = lights({ seed: 8, count: 1e6, spread: { ball: { radius: 1e18, half: 3e17 } } });
/** Of what lies in a web a few are bright, and very many are faint. */
const WALLS = {
  ...lights({
    seed: 5,
    count: 1e7,
    greatest: 50,
    each: {
      is: 'crowd',
      radius: { least: 4e23, most: 2e24 },
      light: { watts: { least: 1.8e39, most: 5e42 }, kelvin: { least: 3900, most: 9500 } },
    },
    spread: { web: { radius: 4.4e26, voids: 2.6e25 } },
  }),
  look: 'crowds',
};
const WEB = {
  ...lights({
    seed: 21,
    count: 2e10,
    greatest: 1e8,
    each: {
      radius: { least: 3e20, most: 1.2e21 },
      light: { watts: { least: 1.4e37, most: 1.25e38 }, kelvin: { least: 3900, most: 11_000 } },
    },
    spread: { web: { radius: 4.4e26, voids: 1.6e24 } },
  }),
  look: 'galaxies',
};

const seeing = (swarms: readonly SwarmOutside[], looking: Looking) => lookAt({ swarms }, looking, WINDOW);

/** How many members the chip lays out, 64 at a time, and out of how many cells. */
function laidOut({ strewn }: SpaceSeen): readonly [cells: number, eighths: number] {
  const cells = strewn.flatMap(({ swarms }) => swarms.flatMap((swarm) => swarm.cells));
  return [cells.length, cells.reduce((sum, { members }) => sum + Math.ceil(members / TOGETHER), 0)];
}

describe('a thick disc seen from inside', () => {
  const radius = 1e20;
  const disc = lights({ seed: 3, count: 512, spread: { disc: { radius, thick: radius / 10 } } });
  const width = radius / 10;

  test('a star above the rim stays in the middle as the eye turns round it', () => {
    const star = everyMember(disc).find(({ place }) => place[2] > 1.3);
    if (!star) throw new Error('The test needs a star more than one radius above the plane.');
    const [x, y, z] = star.place;
    const at = [x * radius, y * radius, z * radius] as const;
    for (const tilt of [90, 0, -45, -90, 90]) {
      const seen = seeing([disc], { width, from: [0, tilt], at });
      const middle = pointsNamed(seen, PERSPECTIVE).filter(({ on }) => Math.hypot(...on) < 1e-10);
      expect(middle, String(tilt)).toHaveLength(1);
      expect(middle[0]?.light).toBeGreaterThan(0);
      expect(seen.strewn[0]?.swarms[0]?.radius).toBeCloseTo(radius / width, 12);
    }
  });

  test('looking outwards beyond the rim asks for no stars', () => {
    const seen = seeing([disc], { width, from: [0, 0], at: [-1.5 * radius, 0, 0] });
    expect(seen.strewn).toHaveLength(0);
  });
});

describe('the brightness of space', { timeout: 60_000 }, () => {
  test('is the same from whichever side one looks', () => {
    const { exposure } = seeing([BALL], { width: 2e18, from: [0, 0] });
    expect(exposure).toBeGreaterThan(0);
    for (const from of [
      [50, 20],
      [180, -70],
      [-90, 89],
    ] as const) {
      expect(seeing([BALL], { width: 2e18, from }).exposure / exposure).toBeCloseTo(1, 9);
    }
  });

  test('never jumps from one width to the next, from all galaxies down to the stars of one', () => {
    const swarms = [WALLS, WEB, GALAXY];
    let before = seeing(swarms, { width: 1.1e27, from: [-70, 35] }).exposure;
    for (let width = 1.1e27; width > 1e16; width /= 1.01) {
      const { exposure } = seeing(swarms, { width, from: [-70, 35] });
      // Light falls off with the square of the distance, so a hundredth of a width is two hundredths of the light.
      const times = exposure / before;
      expect(Math.max(times, 1 / times), `${width}`).toBeLessThan(1.35);
      before = exposure;
    }
  });

  test('never jumps from one date to the next, as a swarm comes', () => {
    const at = (day: number, nanoseconds = 0): ExactDate => ({ day, nanoseconds });
    const comes = {
      ...GALAXY,
      there: [
        { date: { date: at(0) }, share: 0 },
        { date: { date: at(1000) }, share: 1 },
      ],
    } as unknown as SwarmOutside;
    const looking = { width: 6e18, from: [-70, 35] } as const;
    const alone = seeing([BALL], { ...looking, date: at(0) }).exposure;
    let before = alone;
    // Its light goes up by a twentieth from each picture to the next.
    for (let share = 1e-9; share < 1; share *= 1.05) {
      const days = 1000 * share;
      const date = at(Math.floor(days), Math.floor((days % 1) * 86_400e9));
      const { exposure } = seeing([BALL, comes], { ...looking, date });
      expect(Math.max(exposure / before, before / exposure), `${share}`).toBeLessThan(1.1);
      before = exposure;
    }
    expect(before).toBeLessThan(alone);
  });
});

describe('a web that melts away while the crowds of the next one come', { timeout: 60_000 }, () => {
  const crowds = (one: Partial<SwarmOutside> & Pick<SwarmOutside, 'seed' | 'count' | 'spread'>) => {
    return { ...lights(one), look: 'crowds' };
  };
  const greater = crowds({
    seed: 5,
    count: 1e7,
    greatest: 20,
    each: {
      is: 'crowd',
      radius: { least: 1.8e23, most: 9e23 },
      light: { watts: { least: 3e40, most: 2e42 }, kelvin: { least: 3900, most: 8000 } },
    },
    spread: { web: { radius: 4.4e26, voids: 7e25 } },
  });
  const next = crowds({
    seed: 13,
    count: 4e8,
    greatest: 100,
    each: {
      is: 'crowd',
      radius: { least: 2.5e22, most: 1e23 },
      light: { watts: { least: 3e38, most: 3e40 }, kelvin: { least: 3900, most: 8000 } },
    },
    spread: { web: { radius: 4.4e26, voids: 8.8e24 } },
  });
  /** The same, of things that never melt. */
  const lasting = { ...greater, each: { ...greater.each, is: undefined } } as unknown as SwarmOutside;

  test('goes out evenly, and is never drawn brighter than it would be by itself', () => {
    let before = 1;
    for (let width = 3e26; width > 5e25; width *= 0.95) {
      const looking: Looking = { width, from: [30, 30] };
      const { exposure, strewn } = seeing([greater, next], looking);
      const byItself = seeing([lasting], looking).exposure;
      const left = strewn[0]?.swarms.find(({ part }) => part === 0)?.left ?? 0;
      const share = (exposure * left) / byItself;
      expect(share).toBeLessThan(1.01 * before);
      before = share;
    }
    expect(before).toBeLessThan(0.01);
  });
});

describe('what shines far brighter than all behind it', () => {
  const day = (day: number): ExactDate => ({ day: Math.round(day), nanoseconds: 0 });
  /** Faint stars all round, with so many metres to the farthest. */
  const behind = (radius: number) => {
    return lights({ seed: 3, count: 1e5, spread: { ball: { radius, half: radius / 3 } } });
  };
  /** It begins on day 0, and all of it is there on day 1200. */
  const comes = { there: [0, 1].map((share) => ({ date: { date: day(1200 * share) }, share })) };
  const PICTURES = 120;

  /** What has to show of it from picture to picture, up to a last day: so much more of it, and so much less of all else. */
  function comesOver(at: (day: number) => SpaceSeen, shows: (seen: SpaceSeen) => number, last: number) {
    const [without, whole] = [at(0), at(last)];
    expect(without.exposure / whole.exposure).toBeGreaterThan(1000);
    let before = without;
    for (let picture = 1; picture <= PICTURES; picture += 1) {
      const seen = at((picture / PICTURES) * last);
      expect((shows(seen) - shows(before)) / shows(whole)).toBeCloseTo(1 / PICTURES, 3);
      const darker = Math.log(before.exposure / seen.exposure);
      expect(darker / Math.log(without.exposure / whole.exposure)).toBeCloseTo(1 / PICTURES, 3);
      before = seen;
    }
  }

  test('comes evenly where it is a cloud', () => {
    const disc = {
      name: 'disc',
      look: 'dust',
      material: 'dust',
      seed: 34,
      light: { watts: 1e26, kelvin: 3000 },
      spread: { disc: { radius: 7e12, hole: 3e10, half: 1.8e12, thick: 1e11 } },
      ...comes,
    } as unknown as CloudOutside;
    const at = (many: number) => {
      const looking = { width: 2e13, from: [20, 40], date: day(many) } as const;
      return lookAt({ swarms: [behind(1e18)], clouds: [disc] }, looking, WINDOW);
    };
    const shows = ({ strewn, exposure }: SpaceSeen) => {
      const [cloud] = strewn.flatMap(({ clouds }) => clouds);
      return cloud ? cloud.there * cloud.lit * exposure : 0;
    };
    comesOver(at, shows, 1200);
  });

  test('comes evenly where it is a galaxy, over the first tenth of its stars', () => {
    const galaxy = { ...GALAXY, ...comes } as unknown as SwarmOutside;
    const at = (many: number) => {
      return seeing([behind(1e24), galaxy], { width: 1.5e21, from: [-70, 35], date: day(many) });
    };
    const shows = ({ strewn, exposure }: SpaceSeen) => {
      const stars = strewn[0]?.swarms.find(({ part }) => part === 1);
      return stars ? stars.there * stars.left * exposure : 0;
    };
    comesOver(at, shows, 120);
  });

  test('comes evenly too where it would burn out, and is held back in the picture', () => {
    const young = lights({
      seed: 7,
      count: 1.2e11,
      greatest: 100,
      each: { light: { watts: { least: 2e27, most: 2e32 }, kelvin: { least: 7000, most: 28_000 } } },
      spread: { disc: { radius: 5e20, half: 2e20, thick: 3e19 } },
    });
    const galaxy = { ...young, ...comes } as unknown as SwarmOutside;
    const drawn = (many: number) => {
      const { strewn, exposure } = seeing([WEB, galaxy], { width: 1e22, from: [-70, 35], date: day(many) });
      const stars = strewn[0]?.swarms.find(({ part }) => part === 1);
      return { left: stars?.left ?? 0, light: stars ? stars.there * stars.left * exposure : 0 };
    };
    const tenth = drawn(120);
    expect(tenth.left).toBeLessThan(0.2);
    for (const many of [1, 5, 20, 40, 60, 80, 100, 119]) {
      expect(drawn(many).light / tenth.light, `on day ${many}`).toBeCloseTo(many / 120, 2);
    }
  });
});

describe('what glows alone in the dark', () => {
  const at = (day: number): ExactDate => ({ day, nanoseconds: 0 });
  const glow = (kelvin: number, shares: readonly number[]) =>
    ({
      name: `${kelvin}`,
      look: 'gas',
      material: 'gas',
      seed: 1,
      rags: 1,
      light: { watts: 1e36, kelvin },
      spread: { ball: { radius: 1e20, half: 3e19 } },
      there: shares.map((share, one) => ({ date: { date: at(1000 * one) }, share })),
    }) as unknown as CloudOutside;
  const clouds = [glow(6000, [1, 0, 0]), glow(3000, [0, 1, 0])];
  /** How bright all of it is drawn, against how bright the first is. */
  const bright = (day: number) => {
    const seen = lookAt({ clouds }, { width: 2.4e20, from: [20, 10], date: at(day) }, WINDOW);
    const there = seen.strewn.flatMap((thing) => thing.clouds).reduce((sum, { there }) => sum + there, 0);
    return seen.exposure * there;
  };

  test('is as bright all the while as one hands over to the next', () => {
    for (const day of [1, 250, 500, 999]) expect(bright(day) / bright(0)).toBeCloseTo(1, 9);
  });

  test('grows dark as it goes', () => {
    for (const left of [0.9, 0.5, 0.1, 0.001]) {
      expect(bright(2000 - 1000 * left) / bright(0)).toBeCloseTo(left, 9);
    }
  });

  test('is as bright all round an eye within it as it is from outside, however deep that goes in', () => {
    const drawn = (width: number, swarms: readonly SwarmOutside[] = []) => {
      const { strewn, exposure } = lookAt({ clouds, swarms }, { width, from: [20, 10], date: at(0) }, WINDOW);
      return exposure * (strewn[0]?.clouds[0]?.lit ?? 0);
    };
    const outside = drawn(2.4e20);
    expect(outside).toBeGreaterThan(0);
    for (let width = 2.4e20; width > 1e-18; width /= 3) {
      expect(drawn(width) / outside, `${width}`).toBeCloseTo(1, 1);
    }
    // While stars come up in it, it goes over evenly into the faint fog that a gas is among them.
    const stars = lights({ seed: 33, count: 2000, spread: { ball: { radius: 9e19, half: 2.2e19 } } });
    const among = (share: number) =>
      drawn(1e18, [{ ...stars, there: [{ share }] } as unknown as SwarmOutside]);
    let before = drawn(1e18);
    for (let share = 1e-6; share < 1; share *= 1.05) {
      const now = among(share);
      expect(before / now, `${share}`).toBeLessThan(1.3);
      expect(before / now, `${share}`).toBeGreaterThan(0.95);
      before = now;
    }
    expect(before / outside).toBeLessThan(0.05);
  });
});

describe('a gas that the eye comes into', { timeout: 60_000 }, () => {
  const stars = lights({ seed: 33, count: 2000, spread: { ball: { radius: 9e16, half: 2.2e16 } } });
  const discOf = (watts: number) => {
    const spread = { disc: { radius: 7e12, half: 1.8e12, thick: 1e11 } };
    return { name: 'disc', look: 'dust', seed: 34, rags: 0, light: { watts, kelvin: 3000 }, spread };
  };
  /** How bright the disc is drawn, in a measure of its own, and which share of its light that is. */
  const drawn = (watts: number, width: number) => {
    const clouds = [discOf(watts) as unknown as CloudOutside];
    const { strewn, exposure } = lookAt({ swarms: [stars], clouds }, { width, from: [40, 20] }, WINDOW);
    const left = strewn[0]?.clouds[0]?.lit ?? 0;
    return { left, glow: exposure * left * watts };
  };

  test('is drawn with all of its light from outside, and as a faint fog from within', () => {
    const outside = drawn(1e26, 3e13);
    expect(outside.left).toBeGreaterThan(0.8);
    for (const width of [1e10, 1e9, 2.2e7]) {
      const share = drawn(1e26, width).glow / outside.glow;
      expect(share, `${width}`).toBeLessThan(0.05);
      expect(share, `${width}`).toBeGreaterThan(0.005);
    }
  });

  test('goes over from the one into the other without a jump, and never blinds on the way', () => {
    const outside = drawn(1e26, 3e13);
    let before = outside;
    for (let width = 3e13; width > 1e7; width /= 1.02) {
      const now = drawn(1e26, width);
      const times = now.glow / before.glow;
      expect(Math.max(times, 1 / times), `${width}`).toBeLessThan(1.1);
      expect(now.glow / outside.glow, `${width}`).toBeLessThan(1.5);
      before = now;
    }
  });

  test('keeps all of its light where that is no more than a faint fog', () => {
    for (const width of [3e13, 1e12, 1e10, 2.2e7]) expect(drawn(1e18, width).left).toBeGreaterThan(0.98);
  });
});

describe('what a picture asks for', { timeout: 60_000 }, () => {
  test('always has room on the chip', () => {
    const chance = chances(5n);
    let most = 0;
    for (let one = 0; one < 400; one += 1) {
      const looking = {
        width: 10 ** chance.between(16, 27),
        from: [chance.between(-180, 180), chance.between(-90, 90)] as const,
      };
      const [cells, eighths] = laidOut(seeing([WALLS, WEB, GALAXY, BALL], looking));
      expect(cells, JSON.stringify(looking)).toBeLessThanOrEqual(ROOM.cells);
      expect(eighths, JSON.stringify(looking)).toBeLessThanOrEqual(ROOM.eighths);
      most = Math.max(most, eighths);
    }
    // Some of them have to leave members out, so the test has seen both.
    expect(most).toBeGreaterThan(0.95 * ROOM.eighths);
  });

  test('is every swarm, up to as many as a picture has room for, however each of them goes round', () => {
    const rounds = { way: 'at one speed', period: { days: 8e10, nanoseconds: 0 }, radius: 2.5e20 } as const;
    const swarms = Array.from(
      { length: ROOM.swarms },
      (_, seed): SwarmOutside => ({ ...GALAXY, seed, rounds }),
    );
    const { strewn } = seeing(swarms, { width: 2e21, from: [-70, 35] });
    const shown = strewn.flatMap((thing) => thing.swarms);
    expect(shown).toHaveLength(ROOM.swarms);
    const bands = shown.reduce((sum, swarm) => sum + swarm.rounds.length, 0);
    expect(bands).toBeGreaterThan(ROOM.swarms);
    expect(bands).toBeLessThanOrEqual(ROOM.bands);
  });

  test('is a sky full of points in a web, a galaxy and among its stars', () => {
    for (const [swarms, looking] of [
      [[WALLS, WEB], { width: 1.1e27, from: [-70, 35] }],
      [[WALLS, WEB], { width: 1.5e25, from: [-70, 35] }],
      [[GALAXY], { width: 6e20, from: [-70, 35] }],
      [[GALAXY], { width: 3e17, from: [-70, 35], at: [2e20, 0, 0] }],
    ] as const) {
      const seen = seeing(swarms, looking);
      const { across, down } = WINDOW.quality;
      const aside = across / down / 2;
      const shown = pointsNamed(seen, PERSPECTIVE).filter(({ on: [right, up], light }) => {
        return light > 0.05 && Math.abs(right) < aside && Math.abs(up) < 0.5;
      });
      expect(shown.length, JSON.stringify(looking)).toBeGreaterThan(500);
      expect(shown.length, JSON.stringify(looking)).toBeLessThan(60_000);
    }
  });

  test('is no other galaxy once the eye has come in among the stars of one, in a window of any size', () => {
    const small = { ...WINDOW, across: 320, down: 180, quality: { across: 320, down: 180, pictures: 60 } };
    for (const window of [WINDOW, small]) {
      const cellsOf = (width: number) => {
        const { strewn } = lookAt({ swarms: [WEB, GALAXY] }, { width, from: [-70, 35] }, window);
        const swarms = strewn.flatMap(({ swarms }) => swarms);
        return swarms.flatMap(({ rule, cells }) => (rule.seed === WEB.seed ? cells : [])).length;
      };
      for (const width of [1e23, 1e22, 1.5e21]) expect(cellsOf(width), `${width} m`).toBeGreaterThan(100);
      for (const width of [1e20, 1e17, 1e13, 1e7]) expect(cellsOf(width), `${width} m`).toBe(0);
    }
  });

  test('is nothing where the picture is flat, as one of the ground is', () => {
    const outside = {
      id: 'block:strewn',
      life: { start: { date: { day: -1e9, nanoseconds: 0 } } },
      swarms: [BALL],
    };
    const here = {
      outside,
      fixed: { axes: UPRIGHT },
      at: [0, 0, 0],
      width: 1e18,
      share: 1,
      out: 1,
      shown: 1,
      alive: 1,
    };
    const stand = { eye: UPRIGHT, width: 1e18, perspective: 0, high: 0 } as unknown as Stand;
    const seen = spaceIn({ things: [here as never], lights: [] }, [], stand, DAY_0, WINDOW);
    expect(seen).toEqual({ strewn: [], points: [], exposure: 0 });
  });
});
