import type { RecipeFile, World } from '../../contract/world.ts';
import { materialsOf, worldIn } from './worlds.ts';

/*
 * A small world with seasons: one lamp, a globe that goes round it on a circle and leans, and a moon of that globe, which
 * leans as the globe does. All of it is made up, with round numbers, so anybody can work out how high the lamp stands.
 */

/** The globe takes so many days for its round, leans by so many degrees and turns once in so many hours. */
export const [YEAR, LEAN, HOURS] = [400, 30, 20] as const;
/** The day, counted from the zero of the calendar, on which the lamp stands over the equator on its way to the south. */
export const ZERO = 100;
export const [GLOBE, MOON, LAMP] = ['block:year/globe', 'block:year/moon', 'block:year/lamp'] as const;
/** The radius of the globe, in metres. */
export const RADIUS = 6e6;
export const SOURCE = 'block:year/source';

/** A day as a recipe writes it, counted from that one. */
export function onDay(days: number): string {
  return new Date(Date.UTC(2000, 0, 1 + ZERO + days)).toISOString().slice(0, 10);
}

const thing = (name: string, rest: string) => `
thing: block:year/${name}
names: [{ name: ${name}, language: en }]
life: { start: -1000000 }
${rest}
rank: 1
evidence: [{ source: ${SOURCE}, sure: made up }]
`;
const body = (name: string, phase: string) => `
part: body
of: block:year/${name}
phases: [{ ${phase} }]
evidence: [{ source: ${SOURCE}, sure: made up }]
`;
const zero = `zero: ${onDay(0)} 00:00`;

const RECORDS = [
  `
release: year
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2200-01-01
ruler: { smallest: 1, largest: 1e13 }
account: made up
first view: { chosen: ${GLOBE}, angles: { stars: [0, 0], ground: [0, 0] }, width: 1e7 }
`,
  `
source: ${SOURCE}
title: Worked by hand
licence: made for a test
credit: Nobody
`,
  thing('all', ''),
  thing('lamp', 'parent: block:year/all'),
  body('lamp', 'radius: 7e8, look: star, material: plasma, light: { watts: 4e26, kelvin: 5800 }'),
  thing(
    'globe',
    `parent: block:year/all
place: { orbit: { radius: 1.5e11, period: ${YEAR} days, ${zero} } }
frame: { lean: { by: ${LEAN}, toward: 90 }, turn: { period: ${HOURS} hours, ${zero} } }`,
  ),
  body('globe', `radius: ${RADIUS}, look: sea, material: water`),
  thing('moon', `parent: ${GLOBE}\nplace: { orbit: { radius: 4e8, period: 30 days, ${zero} } }`),
  body('moon', 'radius: 2e6, look: bare rock, material: rock'),
];

/** That world, with maps on its globe and its moon. */
export function worldOfYear(maps: readonly RecipeFile[]): World {
  const materials = materialsOf(SOURCE, 'plasma', 'water', 'rock');
  return worldIn([{ path: 'year.yaml', text: RECORDS.join('---') }, materials, ...maps]);
}
