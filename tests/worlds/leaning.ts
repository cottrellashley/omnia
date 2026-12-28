import type { Id } from '../../contract/names.ts';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { materialsOf, worldIn } from './worlds.ts';

/** What a recipe says of a ground that turns by the day. */
export interface ByDay {
  readonly of: Id;
  readonly day: Span;
  readonly noon: ExactDate;
}

export interface Leaning {
  readonly world: World;
  /** The ball goes round the lamp, and the moon goes round the ball. */
  readonly byDay: readonly [ball: ByDay, moon: ByDay];
}

/**
 * A world drawn by lot in which everything leans, against the axes of what it lies in or against an orbit. A system goes
 * round in all, and has a lamp in its middle. A ball goes round the lamp, and a moon goes round the ball.
 */
export function leaningWorld(random: (from: number, to: number) => number): Leaning {
  const lean = (against = random(0, 2) === 0 ? 'axes' : 'orbit') => {
    const [by, toward] = [random(0, 180_001) / 1000, random(-180_000, 180_001) / 1000];
    return `{ by: ${by}, toward: ${toward}, against: ${against} }`;
  };
  const orbit = (radius: number, days: number, against?: string) => {
    return `{ radius: ${radius}, period: ${days} days, zero: ${wordsOf(instant())}, lean: ${lean(against)} }`;
  };
  /** Somewhere in January 2000, whose first day is day 0. */
  const instant = () => ({ day: random(0, 31), seconds: random(0, 86_400) });
  const byDay = (name: string): ByDay & { readonly words: string } => {
    const [seconds, noon] = [random(600, 40 * 86_400), instant()];
    return {
      of: `block:leaning/${name}`,
      day: { days: Math.floor(seconds / 86_400), nanoseconds: (seconds % 86_400) * 1e9 },
      noon: { day: noon.day, nanoseconds: noon.seconds * 1e9 },
      words: `frame: { lean: ${lean()}, turn: { day: ${seconds} seconds, noon: ${wordsOf(noon)} } }`,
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

function wordsOf({ day, seconds }: { readonly day: number; readonly seconds: number }): string {
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  const [on, at, past, and] = [day + 1, hours, minutes, seconds % 60].map((n) => `${n}`.padStart(2, '0'));
  return `2000-01-${on} ${at}:${past}:${and}`;
}
