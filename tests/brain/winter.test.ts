import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { COLDER, EDGE_OF_SNOW, numberOfSnow, SEASON } from '../../contract/ground-by-date.ts';
import { winterAt } from '../../engine/brain/winter.ts';
import type { WinterSeen } from '../../engine/plan/plan.ts';

/*
 * Snow and ice on a ground that is made by rule. They have to come and go as they do on the globe over it, which a shader
 * draws. So the numbers of the two are held against each other here, and the rest against what is true of any winter.
 */

const LEAN = Math.sin((23.44 * Math.PI) / 180);
const NOTHING: WinterSeen = { snow: 0, frozen: 0 };

/** How white a place is after such a share of a year from the day on which the lamp goes north over the equator. */
function whiteAfter(
  share: number,
  { snow, north, ice = 0, evened = 0 }: { snow: number; north: number; ice?: number; evened?: number },
): WinterSeen {
  const lamp = (at: number) => LEAN * Math.sin(2 * Math.PI * at);
  const season = { season: [lamp(share), lamp(share - 0.25)] as const, evened };
  const sine = Math.sin((north * Math.PI) / 180);
  return winterAt({ north: sine, season }, numberOfSnow(snow), ice) ?? NOTHING;
}

const DAYS = Array.from({ length: 365 }, (_, day) => day / 365);
const [MARCH, JUNE, SEPTEMBER, DECEMBER] = [0, 0.25, 0.5, 0.75] as const;

/** The share of a year that something is white in, and the day in the middle of that time. */
function whiteOver(place: Parameters<typeof whiteAfter>[1], what: keyof WinterSeen) {
  const all = DAYS.map((day) => ({ day, white: whiteAfter(day, place)[what] }));
  const sum = all.reduce((sum, { white }) => sum + white, 0);
  const [east, north] = [Math.cos, Math.sin].map((of) => {
    return all.reduce((sum, { day, white }) => sum + white * of(2 * Math.PI * day), 0);
  }) as [number, number];
  return { share: sum / all.length, middle: (Math.atan2(north, east) / (2 * Math.PI) + 1) % 1 };
}

test('snow lies in winter and goes in summer, and half a year later south of the equator', () => {
  const [north, south] = [55, -55].map((north) => ({ snow: 0, north })) as [
    Parameters<typeof whiteAfter>[1],
    Parameters<typeof whiteAfter>[1],
  ];
  // The middle of the snow comes some 40 days after the shortest day, and so does that of the time without any.
  expect(whiteAfter(DECEMBER + SEASON.snow, north).snow).toBe(1);
  expect(whiteAfter(JUNE + SEASON.snow, north).snow).toBe(0);
  for (const day of DAYS) {
    const [here, there] = [whiteAfter(day, north), whiteAfter(day + 0.5, south)];
    expect(here.snow).toBeCloseTo(there.snow, 9);
    expect(here.frozen).toBeCloseTo(there.frozen, 9);
  }
});

test('the middle of the snow lies a ninth of a year after the shortest day, and that of the ice five parts in 24', () => {
  const place = { snow: -0.1, north: 60 };
  expect(whiteOver(place, 'snow').middle).toBeCloseTo((DECEMBER + SEASON.snow) % 1, 2);
  expect(whiteOver(place, 'frozen').middle).toBeCloseTo((DECEMBER + SEASON.ice) % 1, 2);
});

test('a place that never has snow has none, and one that always has it never loses any', () => {
  for (const north of [-80, -30, 0, 5, 45, 70]) {
    for (const day of [MARCH, JUNE, SEPTEMBER, DECEMBER, 0.86, 0.36]) {
      expect(whiteAfter(day, { snow: -1, north })).toEqual(NOTHING);
      expect(whiteAfter(day, { snow: 1, north })).toEqual({ snow: 1, frozen: 1 });
    }
  }
});

test('the more ice lies on the world, the longer the winters are', () => {
  for (const what of ['snow', 'frozen'] as const) {
    const shares = [0, 0.3, 0.6, 1].map((ice) => whiteOver({ snow: -0.25, north: 50, ice }, what).share);
    expect([...shares].sort((one, other) => one - other)).toEqual(shares);
    expect(shares[3]).toBeGreaterThan((shares[0] as number) + 0.1);
  }
});

test('where years go by too fast to be followed, a place is as white as it is over a whole year', () => {
  for (const snow of [-0.3, -0.1, 0, 0.2]) {
    for (const what of ['snow', 'frozen'] as const) {
      const mean = whiteOver({ snow, north: 50 }, what).share;
      // The season itself is over by then. What is left of it does not count.
      const even = whiteAfter(0.4, { snow, north: 50, evened: 1 })[what];
      expect(even).toBeCloseTo(mean, 1);
    }
  }
});

describe('the shader of the globe', () => {
  const code = readFileSync(new URL('../../kit/shaders/by-date.wgsl', import.meta.url), 'utf8');
  const numberOf = (name: string) => Number(code.match(new RegExp(`const ${name} = ([\\d.]+)`))?.[1]);
  const lagOf = (name: string) => {
    const [, cos, sin] = code.match(new RegExp(`const ${name} = vec2f\\(([\\d.]+), ([\\d.]+)\\)`)) ?? [];
    return Math.atan2(Number(sin), Number(cos)) / (2 * Math.PI);
  };

  test('has the same numbers', () => {
    expect(numberOf('SNOW_COLDER')).toBe(COLDER.snow);
    expect(numberOf('ICE_COLDER')).toBe(COLDER.ice);
    expect(numberOf('EDGE')).toBe(EDGE_OF_SNOW);
    expect(lagOf('SNOW_LAGS')).toBeCloseTo(SEASON.snow, 6);
    expect(lagOf('ICE_LAGS')).toBeCloseTo(SEASON.ice, 6);
  });
});
