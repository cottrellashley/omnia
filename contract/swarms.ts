import { kelvin, type Range, range, type ShareByDate, sharesByDate, watts } from './amounts.ts';
import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import { metres } from './places.ts';
import { andThen, inside, name, number, oneOf, optional, type Reader, record, say } from './reading.ts';
import type { Terms } from './release.ts';
import { type Spread, spread } from './spreads.ts';
import type { Span } from './time/dates.ts';
import { type Dating, duration } from './time/life.ts';

/**
 * A great many things of one sort in space, such as stars, galaxies or rubble. None of them has a recipe of its own.
 * They are laid out by rule, from the seed and the date alone, so that every visit shows the same. They are typical, and
 * the picture marks them so.
 */
export interface Swarm extends OfAnyKind<'swarm'> {
  readonly look: string;
  /** What its members are made of. */
  readonly material: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
  /** What the rule starts from. Another seed lays out others, as many and in the same way. */
  readonly seed: number;
  /** How many there are, once all of them are there. */
  readonly count: number;
  /** How many of them are about as great as the greatest. Without this, that is one alone. */
  readonly greatest?: number;
  readonly each: Member;
  readonly spread: Spread;
  /** How they go round the middle. Without this they keep their places. */
  readonly rounds?: Rounds;
  /** The share of them that is there. Each comes at a date of its own, and goes as the share falls. Without this, all are. */
  readonly there?: readonly ShareByDate[];
}

/**
 * What one of them is like. The greatest of all has the most of everything here but its colour, and the least of all
 * the least. Below those that are about as great as the greatest, each halving has so many times more of them than the
 * one before, and always as many times more.
 */
export interface Member {
  /** In metres. What is always too far off to have a size, such as a star among stars, needs none. */
  readonly radius?: Range;
  /** What it gives out by itself. Without this, it is seen by the light that falls on it. */
  readonly light?: {
    readonly watts: Range;
    /** The two ends of the colours. They are shared out evenly between them, whatever the size. */
    readonly kelvin: Range;
  };
}

/** Going round, eastward about up. On day 0 of the calendar all of them are where the seed lays them. */
export interface Rounds {
  /**
   * How the time of one round changes with the distance from the middle. As one piece, it is the same everywhere. At one
   * speed, as the stars of a galaxy go, it grows with the distance. As planets do, it grows faster than that: with its
   * power of 3/2.
   */
  readonly way: 'as one piece' | 'at one speed' | 'as planets do';
  readonly period: Span;
  /** How far from the middle the period holds. As one piece, it holds everywhere. */
  readonly radius?: number;
}

export function swarm(terms: Terms): Reader<Swarm> {
  const fields = record<Swarm>({
    ...ofAnyKind(
      'swarm',
      terms,
      'material',
      'state',
      'count',
      'greatest',
      'each',
      'spread',
      'rounds',
      'there',
    ),
    look: name,
    material: substance('Say what each of them is made of.'),
    state: optional(name),
    seed,
    count,
    greatest: optional(number('a number, 1 or more', (greatest) => greatest >= 1)),
    each: member,
    spread: spread(terms),
    rounds: optional(rounds(terms)),
    there: optional(sharesByDate(terms)),
  });
  return andThen(fields, (swarm, given) => {
    const { count, greatest = 1 } = swarm;
    if (greatest < count) return swarm;
    return say(
      inside(given, 'greatest'),
      'Not all of them can be as great as the greatest. Give less than the "count", or two equal ends in "each".',
    );
  });
}

/** Beyond this, the next whole number is the same one to a computer, and so would be the next member. */
const MOST = 2 ** 53;

const count = number('a whole number, from 2 to 9 million billion', (count) => {
  return Number.isInteger(count) && count >= 2 && count <= MOST;
});

export const seed = number('a whole number from 0 to 4,294,967,295', (seed) => {
  return Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32;
});

const member = andThen(
  record<Member>({
    radius: optional(range(metres)),
    light: optional(record<Required<Member>['light']>({ watts: range(watts), kelvin: range(kelvin) })),
  }),
  (member, given) => {
    if (member.radius || member.light) return member;
    return say(
      given,
      'Nothing here says how one of them can be seen. Give its "radius", its "light" or both.',
    );
  },
);

function rounds(dating: Dating): Reader<Rounds> {
  const fields = record<Rounds>({
    way: oneOf('as one piece', 'at one speed', 'as planets do'),
    period: duration(dating),
    radius: optional(metres),
  });
  return andThen(fields, (rounds, given) => {
    const { way, radius } = rounds;
    if (way === 'as one piece' && radius !== undefined) {
      say(
        inside(given, 'radius'),
        'As one piece, all of them go round in the same time. Leave "radius" out.',
      );
    }
    if (way !== 'as one piece' && radius === undefined) {
      say(
        given,
        'The time of one round goes with the distance here. Give the "radius" at which this "period" holds.',
      );
    }
    return rounds;
  });
}
