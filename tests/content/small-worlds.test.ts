import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Spread } from '../../contract/spreads.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { blockOf, knownIn } from '../brain/known.ts';
import { WINDOW } from '../brain/views.ts';
import { pointsNamed } from '../oracles/strewn.ts';
import { cosmos, dateOf, inCosmos, seen } from './sky.ts';

/* The rocks and the comets round our own Sun, held against what is known of them, and what a picture shows of them. */

/** The mean distance of the Earth from the Sun, in metres, and a year of the Sun in days. */
const UNIT = 1.495978707e11;
const YEAR = 365.2568983;

const TODAY = dateOf('2026-09-22');

const [SUN, COMETS] = [inCosmos('solar-system'), inCosmos('oort-cloud')];
const swarms = cosmos.parts.flatMap((part) => {
  return part.kind === 'swarm' && (part.of === SUN || part.of === COMETS) ? [part] : [];
});
function swarmOf(name: string): (typeof swarms)[number] {
  const swarm = swarms.find((one) => one.name === name);
  if (!swarm) throw new Error(`Nothing round the Sun is called ${name}.`);
  return swarm;
}

/** From how near to the Sun to how far a swarm lies, in units. */
function reachOf(spread: Spread): readonly [near: number, far: number] {
  if ('disc' in spread) return [(spread.disc.hole ?? 0) / UNIT, spread.disc.radius / UNIT];
  if ('ball' in spread) return [0, spread.ball.radius / UNIT];
  throw new Error('No web lies round the Sun.');
}

describe('they lie where they were found', () => {
  const planet = (name: string) => seen('sun', name, TODAY).distance / UNIT;

  test('the asteroid belt between Mars and Jupiter', () => {
    const [near, far] = reachOf(swarmOf('asteroid belt').spread);
    expect(near).toBeGreaterThan(planet('mars'));
    expect(far).toBeLessThan(planet('jupiter'));
    // Jupiter has swept clean what goes round four times, or twice, while it goes round once.
    expect(near).toBeCloseTo(2.06, 1);
    expect(far).toBeCloseTo(3.27, 1);
  });

  test('the Kuiper belt beyond Neptune, from 40 to 47 units', () => {
    const [near, far] = reachOf(swarmOf('Kuiper belt').spread);
    expect(near).toBeGreaterThan(planet('neptune'));
    expect(near).toBeCloseTo(40, 0);
    expect(far).toBeCloseTo(47, 0);
  });

  test('the cloud of comets from the disc beyond Neptune to a third of the way to the next star', () => {
    const [near, far] = reachOf(swarmOf('inner cloud of comets').spread);
    expect(near).toBeLessThan(1000);
    expect(far).toBeGreaterThan(9000);
    // The next star is 4.25 light-years off, which is 269,000 units.
    const [, end] = reachOf(swarmOf('outer cloud of comets').spread);
    expect(end).toBeCloseTo(100_000, -3);
    expect(end / 269_000).toBeGreaterThan(0.3);
    expect(end / 269_000).toBeLessThan(0.45);
  });
});

test('each goes round the Sun as fast as its distance says', () => {
  for (const { name, rounds } of swarms) {
    if (!rounds) throw new Error(`The ${name} stands still.`);
    const years = (rounds.period.days + rounds.period.nanoseconds / 86_400e9) / YEAR;
    expect(rounds.way, name).toBe('as planets do');
    // The third law of Kepler: the square of the years is the cube of the units.
    expect(years / ((rounds.radius ?? 0) / UNIT) ** 1.5, name).toBeCloseTo(1, 1);
  }
});

/** How our own block is drawn, and how it would be drawn without them. No picture here is of a material. */
const all = cosmos.parts.filter(({ kind }) => kind !== 'ground');
const others = all.filter((part) => !swarms.some((swarm) => swarm === part));
const [withThem, without] = [all, others].map((parts) => {
  const known = knownIn(blockOf({ ...cosmos, parts, materials: [] }));
  return (width: number) => planOf(known, roundTheSun(width), WINDOW);
}) as [Look, Look];
type Look = (width: number) => Plan;

function roundTheSun(width: number): View {
  return {
    release: cosmos.release.name,
    chosen: SUN,
    angles: { stars: [116, 41], ground: [0, 0] },
    width,
    pin: { follows: 'body' },
    date: TODAY,
    pace: STILL,
    layers: [],
    marks: [],
  };
}

const isRoundTheSun = (id: Id) => id === SUN || id === COMETS;

/** How bright each of them is in a picture. */
function lightsOf(plan: Plan): number[] {
  const { across, down } = WINDOW.quality;
  const strewn = plan.strewn.filter(({ of }) => isRoundTheSun(of));
  return pointsNamed({ ...plan, strewn }, plan.eye?.perspective ?? 0)
    .filter(({ on: [right, up] }) => Math.abs(right) < 0.5 * (across / down) && Math.abs(up) < 0.5)
    .map(({ light }) => light)
    .filter((light) => light > 0.1);
}

test('something shows of them all the way from the nearest stars to the planets', { timeout: 60_000 }, () => {
  for (let power = 16.3; power > 11.6; power -= 0.1) {
    const said = `a picture 10^${power.toFixed(1)} m wide`;
    const lights = lightsOf(withThem(10 ** power));
    expect(lights.length, said).toBeGreaterThan(100);
    // They are a dust of faint points, and never a crowd of bright ones that hides the stars behind.
    expect(lights.length, said).toBeLessThan(25_000);
    expect(lights.filter((light) => light > 1).length / lights.length, said).toBeLessThan(0.2);
  }
});

test('each swarm of them goes as slowly as it came', () => {
  /** How bright a member of each swarm is, where it lies as far from the eye as the middle of the picture. */
  const shown = (width: number) => {
    const strewn = withThem(width).strewn.filter(({ of }) => isRoundTheSun(of));
    return new Map(
      strewn.flatMap(({ of, swarms }) => {
        return swarms.map(({ part, left }) => [`${part} of ${of}`, left / width ** 2] as const);
      }),
    );
  };
  const going = new Set<string>();
  for (let power = 17; power > 11; power -= 0.2) {
    const [wide, close] = [shown(10 ** power), shown(10 ** power / 2)];
    for (const [one, light] of close) {
      const times = light / (wide.get(one) ?? 0);
      expect(times, `${one}, from 10^${power.toFixed(1)} m to half of that`).toBeGreaterThan(0.2499);
      expect(times, `${one}, from 10^${power.toFixed(1)} m to half of that`).toBeLessThan(4.0001);
      if (times < 0.3) going.add(one);
    }
  }
  // All but the rocks near the Sun and the ice beyond Neptune are gone before the planets fill the picture.
  expect(going.size).toBeGreaterThanOrEqual(3);
});

test('none of them shows out among the stars, or close by a planet', () => {
  for (const width of [3e17, 1e17, 3e10, 1e9]) {
    expect(lightsOf(withThem(width)).length, `a picture ${width} m wide`).toBeLessThan(5);
  }
});

test('the stars behind stay just as bright, whatever shows of them', () => {
  for (let power = 17; power > 9; power -= 0.25) {
    const [plan, bare] = [withThem(10 ** power), without(10 ** power)];
    expect(plan.exposure / bare.exposure, `a picture 10^${power} m wide`).toBeCloseTo(1, 5);
    expect(plan.strewn.filter(({ of }) => !isRoundTheSun(of))).toEqual(bare.strewn);
  }
});
