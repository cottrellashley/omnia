import type { Id } from '../../contract/names.ts';
import type { Turn } from '../../contract/places.ts';
import type { Span } from '../../contract/time/dates.ts';
import { type DateWithDoubt, readGivenDate } from '../../contract/time/given.ts';
import type { World } from '../../contract/world.ts';
import { gregorianFrom, sound } from '../contract/time/made-up.ts';
import { materialsOf, worldIn } from './worlds.ts';

/** What a recipe says of a ground that turns by the day: how it comes round against its lamp, from the noon that is named. */
export interface ByDay {
  readonly of: Id;
  readonly byLamp: Turn;
}

export interface Leaning {
  readonly world: World;
  /** The ball goes round the lamp, and the moon goes round the ball. */
  readonly byDay: readonly [ball: ByDay, moon: ByDay];
}

const CALENDAR = gregorianFrom('2000-01-01');

/**
 * A world drawn by lot in which everything leans, against the axes of what it lies in or against an orbit. A system goes
 * round in all, and has a lamp in its middle. A ball goes round the lamp, and a moon goes round the ball. Half of all that
 * goes round, and of all that turns by the day, does so by keys. Half of all orbits are stretched.
 */
export function leaningWorld(random: (from: number, to: number) => number): Leaning {
  const lean = (against = random(0, 2) === 0 ? 'axes' : 'orbit') => {
    const [by, toward] = [random(0, 180_001) / 1000, random(-180_000, 180_001) / 1000];
    return `{ by: ${by}, toward: ${toward}, against: ${against} }`;
  };
  /** Somewhere in January 2000. */
  const instant = () => wordsOf({ day: random(0, 31), seconds: random(0, 86_400) });
  /** The dates of some keys: all within that month, or in years long gone. None where there are no keys. */
  const dates = (): readonly string[] => {
    if (random(0, 2) === 0) return [];
    const [isLong, many] = [random(0, 2) === 0, random(2, 6)];
    const all = Array.from({ length: many }, () => (isLong ? -random(1, 3_900_000_000) : instant()));
    return [...new Set(all)].toSorted((a, b) => (a < b ? -1 : 1)).map(String);
  };
  const orbit = (radius: number, days: number, against?: string) => {
    /** Up to three times as far out as it is given, and as long. */
    const circle = () => {
      const [far, long] = [random(1000, 3000), random(1000, 3000)];
      return `radius: ${(radius * far) / 1000}, period: ${(days * long) / 1000} days`;
    };
    const keys = dates().map((date) => `{ date: ${date}, ${circle()} }`);
    const goes = keys.length > 1 ? `keys: [${keys.join(', ')}]` : circle();
    const stretched = `eccentricity: ${random(1, 950) / 1000}, nearest: ${random(-180_000, 180_001) / 1000}, `;
    const shape = random(0, 2) === 0 ? '' : stretched;
    return `{ ${goes}, ${shape}zero: ${instant()}, lean: ${lean(against)} }`;
  };
  const byDay = (name: string): ByDay & { readonly words: string } => {
    const [keys, noon] = [dates().map((date) => ({ date, seconds: random(600, 40 * 86_400) })), instant()];
    const [{ seconds } = { seconds: random(600, 40 * 86_400) }] = keys;
    const { date: zero } = exactOf(noon);
    const isByKeys = keys.length > 1;
    const words = keys.map(({ date, seconds }) => `{ date: ${date}, day: ${seconds} seconds }`);
    const turns = isByKeys ? `keys: [${words.join(', ')}]` : `day: ${seconds} seconds`;
    const once = keys.map(({ date, seconds }) => ({ date: exactOf(date), period: lengthOf(seconds) }));
    return {
      of: `block:leaning/${name}`,
      byLamp: isByKeys ? { keys: once, zero } : { period: lengthOf(seconds), zero },
      words: `frame: { lean: ${lean()}, turn: { ${turns}, noon: ${noon} } }`,
    };
  };
  const [ball, moon] = [byDay('ball'), byDay('moon')];
  // The day of a ground that stands upside down is shorter than its year, so no year here is as short as any day.
  const year = random(41, 1000);
  const text = `
release: leaning
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e15 }
account: made up
first view: { chosen: block:leaning/ball, angles: { stars: [0, 0] }, width: 1e7 }
---
source: block:leaning/source
title: Drawn by lot
licence: made for a test
credit: Nobody
---
${thing('all', '')}
---
${thing(
  'system',
  `parent: block:leaning/all
place: { orbit: ${orbit(1e14, random(1000, 1_000_000), 'axes')} }
frame: { lean: ${lean()} }`,
)}
---
${thing('lamp', 'parent: block:leaning/system')}
---
${body('lamp', 'radius: 7e8, look: star, material: plasma, light: { watts: 4e26, kelvin: 5800 }')}
---
${thing('ball', `parent: block:leaning/system\nplace: { orbit: ${orbit(1.5e11, year)} }\n${ball.words}`)}
---
${body('ball', 'radius: 6e6, look: plain, material: rock')}
---
${thing('moon', `parent: block:leaning/ball\nplace: { orbit: ${orbit(4e8, random(1, 40))} }\n${moon.words}`)}
---
${body('moon', 'radius: 2e6, look: plain, material: rock')}
`;
  const files = [{ path: 'leaning.yaml', text }, materialsOf('block:leaning/source', 'plasma', 'rock')];
  return { world: worldIn(files), byDay: [ball, moon] };
}

function thing(name: string, rest: string): string {
  return `thing: block:leaning/${name}
names: [{ name: ${name}, language: en }]
life: { start: -4000000000 }
${rest}
rank: 1
evidence: [{ source: block:leaning/source, sure: made up }]`;
}

function body(of: string, phase: string): string {
  return `part: body
of: block:leaning/${of}
phases: [{ ${phase} }]
evidence: [{ source: block:leaning/source, sure: made up }]`;
}

function lengthOf(seconds: number): Span {
  return { days: Math.floor(seconds / 86_400), nanoseconds: (seconds % 86_400) * 1e9 };
}

/** The exact date of some words. A number is a year. */
function exactOf(words: string): DateWithDoubt {
  return sound(readGivenDate(/^-?\d+$/.test(words) ? Number(words) : words, CALENDAR));
}

function wordsOf({ day, seconds }: { readonly day: number; readonly seconds: number }): string {
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  const [on, at, past, and] = [day + 1, hours, minutes, seconds % 60].map((n) => `${n}`.padStart(2, '0'));
  return `2000-01-${on} ${at}:${past}:${and}`;
}
