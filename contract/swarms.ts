import { kelvin, type Range, range, type ShareByDate, sharesByDate, watts } from './amounts.ts';
import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import { lengthInWords, withCommas } from './checked.ts';
import { metres } from './places.ts';
import {
  andThen,
  type Given,
  inside,
  name,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';
import { radiusOf, type Spread, spread } from './spreads.ts';
import { inSeconds, type Span } from './time/dates.ts';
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
  /**
   * What one of them is, where that is more than one thing by itself. A `crowd` stands for a great many things that are
   * too far off to be seen one by one, and it melts away before those as they come near. A `wisp` is a bit of the gas of
   * a web, and runs into the next.
   */
  readonly is?: 'crowd' | 'wisp';
  /**
   * In metres, and it grows with the thing that the swarm belongs to, as the spread does. What is always too far off to
   * have a size, such as a star among stars, needs none.
   */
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
    const { count, greatest = 1, rounds, spread } = swarm;
    if (greatest >= count) {
      say(
        inside(given, 'greatest'),
        'Not all of them can be as great as the greatest. Give less than the "count", or two equal ends in "each".',
      );
    }
    if (swarm.each.is === 'wisp' && !('web' in spread)) {
      say(
        inside(given, 'each', 'is'),
        'Wisps are the gas of a web. Give a "web" in "spread", or write this gas as a cloud.',
      );
    }
    withRoom(swarm, inside(given, 'each', 'radius'));
    if (rounds) noFasterThanLight(rounds, spread, inside(given, 'rounds'));
    return swarm;
  });
}

/** Refuses members of which not even one would fit into what they fill together. */
function withRoom({ each, spread }: Swarm, given: Given): void {
  const { radius, hole = 0 } = 'disc' in spread ? spread.disc : { radius: radiusOf(spread) };
  // The largest ball that fits into a ring is as wide as the ring is from its hole to its edge.
  const room = hole > 0 ? (radius - hole) / 2 : radius;
  const most = each.radius?.most ?? 0;
  if (most < room) return;
  say(
    given,
    `The largest of them has a radius of ${lengthInWords(most)}, and what they fill has room for one of ${lengthInWords(room)}. Give smaller ones, or a wider "spread".`,
  );
}

/** In metres a second, in empty space. It is a law, and holds in every world. */
const SPEED_OF_LIGHT = 299_792_458;

/** Refuses members that would go round faster than light, at a distance from the middle at which some of them are. */
function noFasterThanLight({ way, period, radius: held = 0 }: Rounds, spread: Spread, given: Given): void {
  const edge = radiusOf(spread);
  const hole = 'disc' in spread ? spread.disc.hole : undefined;
  // As planets do, those nearest to the middle go fastest, and as one piece those farthest out.
  const far = way === 'as one piece' ? edge : way === 'at one speed' ? held : (hole ?? Math.min(held, edge));
  const speedWhereHeld = (2 * Math.PI * (way === 'as one piece' ? edge : held)) / inSeconds(period);
  const speed = way === 'as planets do' ? speedWhereHeld * Math.sqrt(held / far) : speedWhereHeld;
  if (speed <= SPEED_OF_LIGHT) return;
  const times = Number((speed / SPEED_OF_LIGHT).toPrecision(2));
  const howFast = times > 1 ? `${withCommas(times)} times as fast as light` : 'faster than light';
  say(
    given,
    `At ${lengthInWords(far)} from the middle these go round ${howFast}, and nothing can. Give a longer "period", or correct the lengths.`,
  );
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
    is: optional(oneOf('crowd', 'wisp')),
    radius: optional(range(metres)),
    light: optional(record<Required<Member>['light']>({ watts: range(watts), kelvin: range(kelvin) })),
  }),
  (member, given) => {
    if (member.is && !member.radius) {
      say(inside(given, 'is'), `A ${member.is} has a size. Give its "radius" too.`);
    }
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
