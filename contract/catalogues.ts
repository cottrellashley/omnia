import { type ShareByDate, sharesByDate } from './amounts.ts';
import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import { lengthOf } from './places.ts';
import { andThen, inside, list, name, optional, type Reader, record, refuse, say } from './reading.ts';
import type { Terms } from './release.ts';
import { fasterThanLight } from './swarms.ts';
import type { ExactDate } from './time/dates.ts';
import { instant } from './time/life.ts';

/**
 * Many lights in space that somebody has found one by one, such as the stars that an eye sees at night. The members of a
 * swarm follow from a rule, and are typical. Here each light has a row of its own, and stands where it was found.
 *
 * It is whole as far as it goes: whatever looks as bright as the faintest of its lights, seen from the middle of its thing,
 * is one of them, or is a thing of its own. So while it is there, each member of a swarm that would look as bright from
 * that middle makes way for it.
 */
export interface Catalogue extends OfAnyKind<'catalogue'> {
  readonly look: string;
  /** What each of its lights is made of. */
  readonly material: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
  /** When each light stood where its row says. Before and after that it goes straight on, always as fast. */
  readonly zero: ExactDate;
  /** How far it counts. As its share falls, all of its lights dim, and what made way for them comes back as much. */
  readonly there?: readonly ShareByDate[];
  readonly lights: readonly ListedLight[];
}

/** One light, in a row of eight numbers. */
export type ListedLight = readonly [
  /** Where it stood, in metres from the middle of its thing, along the axes of that. */
  x: number,
  y: number,
  z: number,
  /** Its way from there, in metres a second along the same axes. */
  alongX: number,
  alongY: number,
  alongZ: number,
  /** All the light that it gives out, on every side. */
  watts: number,
  /** The colour of that, as the temperature of something that glows in that colour. */
  kelvin: number,
];

/** How many numbers the row of a light has. */
export const NUMBERS_A_LIGHT = 8;

export function catalogue(terms: Terms): Reader<Catalogue> {
  return record<Catalogue>({
    ...ofAnyKind('catalogue', terms, 'material', 'state', 'there', 'lights'),
    name: (given) => {
      if (given.value === undefined) return 'catalogue';
      return say(
        given,
        'A thing has one catalogue, so that goes by no name of its own. Leave the "name" out.',
      );
    },
    look: name,
    material: substance('Say what each of the lights is made of.'),
    state: optional(name),
    zero: instant(terms),
    there: optional(sharesByDate(terms)),
    lights: andThen(list(light), (lights, given) => {
      const rows = new Map<string, number>();
      for (const [at, row] of lights.entries()) {
        const words = row.join();
        const before = rows.get(words);
        if (before !== undefined) {
          say(inside(given, at), `This is the same light as number ${before + 1}. Keep one of the two.`);
        }
        rows.set(words, at);
      }
      return lights;
    }),
  });
}

const light: Reader<ListedLight> = (given) => {
  const { value } = given;
  if (!Array.isArray(value) || value.length !== NUMBERS_A_LIGHT || !value.every(Number.isFinite)) {
    return refuse(
      given,
      'Give eight numbers: how far it stood from the middle along each of the three axes in metres, how fast it goes along each of them in metres a second, all its light in watts, and the colour of that in kelvin.',
    );
  }
  // There is one zero, so that -0 and 0 are never two different things.
  const row = value.map((number) => number + 0) as unknown as ListedLight;
  const [x, y, z, alongX, alongY, alongZ, watts, kelvin] = row;
  if (lengthOf([x, y, z]) === 0) {
    say(
      given,
      'This light stands in the very middle, where the thing itself is. Give its place, or leave it out.',
    );
  }
  const fast = fasterThanLight(lengthOf([alongX, alongY, alongZ]));
  if (fast !== undefined) {
    say(given, `This light goes ${fast}, and nothing can. Correct the way that it goes, in metres a second.`);
  }
  if (watts <= 0) {
    say(
      inside(given, 6),
      'This light gives out nothing, so nobody could have found it. Give more than 0 watts.',
    );
  }
  if (kelvin <= 0) say(inside(given, 7), 'No light has this colour. Give more than 0 kelvin.');
  return row;
};
