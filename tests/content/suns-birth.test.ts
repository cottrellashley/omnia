import { expect, test } from 'vitest';
import type { ShareByDate } from '../../contract/amounts.ts';
import type { Cloud } from '../../contract/clouds.ts';
import { coverAt, lawOf } from '../../contract/laws.ts';
import { radiusOf } from '../../contract/spreads.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { cosmos, dateOf, inCosmos, seen } from './sky.ts';

/*
 * The cloud that the Sun was born in, and the disc in which its planets grew, held against what is known of them: when
 * they were there, how far out they reached, and how much of them lay on the way of each planet.
 */

const SUNS_BIRTH = dateOf('-4567300000');

test('the Sun is born in the dark, and the stars beside it shine only once it does', () => {
  const { life } = thing('sun');
  const dark = cloud('near-stars', 'cloud that the Sun was born in');
  expect(shareOn(dark.there, life.start.date)).toBe(1);
  // It dims most of what is behind it, and gives no light of its own.
  expect(dark.dims).toBeGreaterThan(0.9);
  expect(dark.light).toBeUndefined();

  const others = cosmos.parts.flatMap((part) => {
    const isYoung = part.of === inCosmos('near-stars') && (part.kind === 'swarm' || part.kind === 'cloud');
    return isYoung && part.name !== dark.name && hasEnd(part.there) ? [part] : [];
  });
  expect(others.length).toBe(2);
  for (const { name, there } of others) {
    expect(shareOn(there, dateOf('-4573000000')), name).toBe(0);
    expect(shareOn(there, dateOf('-4566000000')), name).toBeCloseTo(1, 3);
  }
  // A crowd of young stars drifts apart within some hundred million years.
  for (const { name, there } of [...others, dark]) {
    expect(shareOn(there, dateOf('-4460000000')), name).toBe(0);
  }
});

test('gas and dust fill the disc from close by the Sun to beyond Neptune, until Jupiter clears a lane', () => {
  const planets = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
  for (const name of planets) expect(coverOn(SUNS_BIRTH, wayOf(name)), name).toBeGreaterThan(0);
  // It is ever fuller towards the Sun, but not right at it: there it is too hot for dust.
  const outward = planets.map((name) => coverOn(SUNS_BIRTH, wayOf(name)));
  expect(outward).toEqual(outward.toSorted((one, other) => other - one));
  expect(coverOn(SUNS_BIRTH, 1e10)).toBe(0);

  // Some two million years later Jupiter is a giant. Nothing is left on its way, and much is on both sides of it.
  const lane = dateOf('-4564900000');
  const [inside, on, outside] = [0.5, 1, 1.5].map((share) => coverOn(lane, share * wayOf('jupiter')));
  expect(on).toBe(0);
  expect(inside).toBeGreaterThan(0);
  expect(outside).toBeGreaterThan(0);
});

test('the disc is gone from within the way of Jupiter 3.7 million years after the first solids, and farther out a million years later', () => {
  // Weiss, Bai and Fu, 2021: within 3.7 million years where the asteroids are, and within 4.9 beyond.
  const [near, far] = [wayOf('mars'), wayOf('saturn')];
  const left = (years: number, out: number) => {
    return coverOn(dateOf(`${-4_567_300_000 + years}`), out) / coverOn(SUNS_BIRTH, out);
  };
  expect(left(3_700_000, near)).toBeLessThan(0.05);
  expect(left(3_700_000, far)).toBeGreaterThan(0.1);
  expect(left(4_900_000, near)).toBe(0);
  expect(left(4_900_000, far)).toBeLessThan(0.01);
});

/** How much of the disc lies over a square metre of its plane, so far from the Sun, for one that lies evenly. */
function coverOn(date: ExactDate, out: number): number {
  const discs = cosmos.parts.filter((part): part is Cloud => {
    return part.kind === 'cloud' && part.of === inCosmos('solar-system');
  });
  return discs.reduce((sum, { spread, there, light }) => {
    if (!('disc' in spread)) return sum;
    const law = lawOf(spread);
    if (law.sort !== 'disc') return sum;
    const radius = radiusOf(spread);
    const cover = coverAt(law, (out / radius) ** 2) / radius ** 2;
    return sum + shareOn(there, date) * (light?.watts ?? 0) * cover;
  }, 0);
}

function wayOf(planet: string): number {
  return seen('sun', planet, dateOf('2027-01-01')).distance;
}

function thing(name: string) {
  const found = cosmos.things.find(({ id }) => id === inCosmos(name));
  if (!found) throw new Error(`Nothing is called "${name}".`);
  return found;
}

function cloud(of: string, name: string): Cloud {
  const found = cosmos.parts.find(
    (part) => part.kind === 'cloud' && part.of === inCosmos(of) && part.name === name,
  );
  if (found?.kind !== 'cloud') throw new Error(`"${of}" has no cloud that is called "${name}".`);
  return found;
}

/** Whether something is there for a while only. */
function hasEnd(there: readonly ShareByDate[] | undefined): boolean {
  return there?.at(-1)?.share === 0;
}

/** The share that is there on a date, by hand: it goes evenly from each date that is given to the next. */
function shareOn(there: readonly ShareByDate[] = [{ share: 1 }], date: ExactDate): number {
  const next = there.findIndex((key) => key.date && compareDates(key.date.date, date) > 0);
  const [before, after] = next < 0 ? [there.at(-1), undefined] : [there[next - 1], there[next]];
  if (!before) return after?.share ?? 0;
  if (!after?.date || !before.date) return before.share;
  const [from, to] = [before.date.date.day, after.date.date.day];
  return before.share + ((date.day - from) / (to - from)) * (after.share - before.share);
}
