import { type ShareByDate, share, sharesByDate } from './amounts.ts';
import { metres, type Turn, turn } from './places.ts';
import {
  andThen,
  type Given,
  inside,
  number,
  oneForm,
  optional,
  type Reader,
  record,
  refuse,
  say,
} from './reading.ts';
import type { Dating } from './time/life.ts';

/*
 * How a great many things, or the gas of a cloud, lie round the middle of the thing that they belong to.
 *
 * All lengths are in metres, along the axes of that thing. So a disc lies level with its longitudes. Where the reach of
 * the thing changes with the date, all of this goes with it. A recipe gives the lengths as they are once the thing has
 * come to the last of its sizes.
 */
export type Spread = SpreadRound | { readonly web: Web };

/** What lies round one middle. */
export type SpreadRound = { readonly ball: Ball } | { readonly disc: Disc };

/** The same on every side of the middle. */
export interface Ball {
  /** Nothing lies farther out. */
  readonly radius: number;
  /**
   * Half of all lies nearer to the middle than this, ever closer together, and the ball thins out to nothing at its edge.
   * Without this, it is filled evenly and its edge is sharp.
   */
  readonly half?: number;
}

/** Flat and round. */
export interface Disc {
  readonly radius: number;
  /** The radius of the hole in the middle, for a ring. */
  readonly hole?: number;
  /**
   * Half of all lies nearer to the middle than this, and the disc thins out to nothing at its edge. Without this, it is
   * covered evenly and its edge is sharp.
   */
  readonly half?: number;
  /** Half of all lies no farther than this above or below the plane through the middle. */
  readonly thick: number;
  readonly arms?: Arms;
}

/**
 * The arms of a disc. They are a wave that goes round through it, and nothing stays in them for ever. What an arm has
 * reached shines, and dims once the arm has gone by.
 */
export interface Arms {
  readonly number: number;
  /** How steeply an arm leads outward, in degrees: 0 would be a circle, and 90 a spoke. Its outer end trails behind. */
  readonly pitch: number;
  /** The share of the light that is missing between two arms. */
  readonly strength: number;
  /** One round of the arms. At its zero, one of them crosses longitude 0 at the distance that half of all lies within. */
  readonly turn: Turn;
}

/** In sheets and threads round empty places, as galaxies lie. */
export interface Web {
  readonly radius: number;
  /** How far it is from the middle of one empty place to the middle of the next. */
  readonly voids: number;
  /** How far matter has gone from its initial places into this web. Independent of how much of it shines. */
  readonly gathering?: readonly ShareByDate[];
}

/** Nothing of it lies further from the middle than this. */
export function radiusOf(spread: Spread): number {
  if ('ball' in spread) return spread.ball.radius;
  return 'disc' in spread ? spread.disc.radius : spread.web.radius;
}

export function spread(dating: Dating): Reader<Spread> {
  return oneForm<Spread>({ ...formsRound(dating), web: record<{ web: Web }>({ web: web(dating) }) });
}

export function spreadRound(dating: Dating): Reader<SpreadRound> {
  return oneForm<SpreadRound>(formsRound(dating));
}

function formsRound(dating: Dating) {
  return {
    ball: record<{ ball: Ball }>({ ball }),
    disc: record<{ disc: Disc }>({ disc: disc(dating) }),
  };
}

/** Half of what thins out to nothing at its edge lies nearer to the middle than this, as a share of its radius. */
const EVENEST = Math.sqrt(1 - Math.sqrt(1 / 2));

const ball = andThen(record<Ball>({ radius: metres, half: optional(metres) }), (ball, given) => {
  return withHalf(ball, [0, ball.radius * EVENEST], given);
});

function disc(dating: Dating): Reader<Disc> {
  const fields = record<Disc>({
    radius: metres,
    hole: optional(metres),
    half: optional(metres),
    thick: metres,
    arms: optional(arms(dating)),
  });
  return andThen(fields, (disc, given) => {
    const { radius, hole = 0, thick } = disc;
    if (hole >= radius)
      say(inside(given, 'hole'), 'The hole is as wide as the disc, or wider. Give less than the "radius".');
    if (thick > radius)
      say(
        inside(given, 'thick'),
        'This is thicker than it is wide. Give a "ball", or less than the "radius".',
      );
    return withHalf(disc, halvesOf(radius, hole), given);
  });
}

/**
 * Between which two distances half of a disc can lie. The nearer it comes to the first, the more of the disc crowds round
 * its middle or its hole. The nearer it comes to the second, the more evenly the disc thins out toward its edge.
 */
function halvesOf(radius: number, hole: number): readonly [least: number, most: number] {
  const inner = (hole / radius) ** 2;
  const crowded = 1 + (inner + 1 / inner) / 2;
  const least = hole === 0 ? 0 : (crowded - Math.sqrt(crowded * crowded - 4)) / 2;
  return [radius * Math.sqrt(least), radius * Math.sqrt(1 - (1 - inner) * Math.sqrt(1 / 2))];
}

function withHalf<Shape extends { readonly half?: number }>(
  shape: Shape,
  [least, most]: readonly [number, number],
  given: Given,
): Shape {
  const { half } = shape;
  if (half === undefined || (half > least && half < most)) return shape;
  const between = least > 0 ? `more than ${least.toPrecision(3)} and less than` : 'less than';
  return say(
    inside(given, 'half'),
    `Half of all cannot lie within ${half} metres here. Give ${between} ${most.toPrecision(3)}, or leave "half" out for an even spread.`,
  );
}

function arms(dating: Dating): Reader<Arms> {
  return record<Arms>({
    number: number('a whole number of arms, from 1 to 12', (arms) => {
      return Number.isInteger(arms) && arms >= 1 && arms <= 12;
    }),
    pitch: number('degrees, more than 0 and less than 90', (degrees) => degrees > 0 && degrees < 90),
    strength: andThen(share, (strength, given) => {
      return strength > 0
        ? strength
        : refuse(given, 'Arms that take no light away do not show. Leave "arms" out.');
    }),
    turn: turn(dating),
  });
}

function web(dating: Dating): Reader<Web> {
  const fields = record<Web>({ radius: metres, voids: metres, gathering: optional(sharesByDate(dating)) });
  return andThen(fields, (web, given) => {
    const keys = web.gathering ?? [];
    if (keys.some((one, i) => one.share < (keys[i - 1]?.share ?? 0))) {
      return say(inside(given, 'gathering'), 'The share gathered cannot fall as the dates go on.');
    }
    if (web.voids < web.radius) return web;
    return say(
      inside(given, 'voids'),
      'One empty place would fill all of this. Give less than the "radius".',
    );
  });
}
