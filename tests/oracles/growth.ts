import type { Id } from '../../contract/names.ts';
import { radiusOf } from '../../contract/spreads.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { largestRadius, placeOnGround, radiiOf, thingIn } from './ground.ts';
import {
  divide,
  exactly,
  type Fraction,
  logarithm,
  minus,
  multiply,
  type Precise,
  plus,
  precise,
  raised,
  times,
  toNumber,
} from './precise.ts';
import { inFinest } from './time.ts';

/*
 * How large a thing is that is no ball, where its recipe says so, how far out that takes what lies in it, and what the size
 * of the whole makes of the ruler, by decision note D-0192.
 */

/** How far a thing reaches at a date. The recipe has to give its reach. */
export function sizeAt(world: World, id: Id, date: ExactDate): Precise {
  const { life } = thingIn(world, id);
  const growth = growthOf(world, id);
  const [born, now] = [inFinest(life.start.date), inFinest(date)];
  const all = growth.sizes.map(({ date, metres, grows = growth.grows }) => {
    return { from: date ? inFinest(date.date) : born, metres: exactly(metres), grows };
  });
  const last = all.findLast(({ from }) => from <= now);
  const next = all.find(({ from }) => from > now);
  // Nothing comes before the first size or after the last, so there it stays as it is.
  if (!last || !next || last.grows === 'in steps') return precise((last ?? next ?? NOWHERE).metres);
  const gone = { over: now - last.from, under: next.from - last.from };
  if (last.grows === 'evenly') {
    return precise(plus(last.metres, times(gone, minus(next.metres, last.metres))));
  }
  const larger = logarithm(precise(dividedBy(next.metres, last.metres)));
  // How often the age has doubled since the last size, against how often it does until the next one.
  const doublings = (until: bigint) => logarithm(precise({ over: until - born, under: last.from - born }));
  const share = last.grows === 'by doubling' ? precise(gone) : divide(doublings(now), doublings(next.from));
  return multiply(precise(last.metres), raised(multiply(share, larger)));
}

const NOWHERE = { metres: exactly(0) };

function dividedBy(a: Fraction, b: Fraction): Fraction {
  return { over: a.over * b.under, under: a.under * b.over };
}

function growthOf(world: World, id: Id) {
  const { reach } = thingIn(world, id);
  if (!reach) throw new Error(`The recipe of "${id}" gives no reach.`);
  return reach;
}

/** The largest size that a recipe gives, in metres. */
export function largestSize(world: World, id: Id): number {
  return Math.max(...growthOf(world, id).sizes.map(({ metres }) => metres));
}

/** How far a thing that is placed by a share ever lies from what it lies in, in metres. For all others this is 0. */
export function furthestByShare(world: World, id: Id): number {
  const { place, parent = '' } = thingIn(world, id);
  return place && 'share' in place ? Math.hypot(...place.share) * largestSize(world, parent) : 0;
}

/** How far a thing in space ever lies from the middle of what it lies in, in metres. On a ground nothing lies in space. */
export function furthestOut(world: World, id: Id): number {
  const { place } = thingIn(world, id);
  if (place && 'point' in place) return Math.hypot(...place.point);
  if (!place || !('orbit' in place)) return furthestByShare(world, id);
  const { orbit } = place;
  const radius = 'radius' in orbit ? orbit.radius : Math.max(...orbit.keys.map(({ radius }) => radius));
  return (1 + (orbit.eccentricity ?? 0)) * radius;
}

/**
 * How far a thing ever reaches from its middle, in metres, as its recipe says. Where that gives no size, it is as far as
 * everything that lies in it in space, or is strewn round it, lies at most.
 */
export function reachOf(world: World, id: Id): number {
  if (thingIn(world, id).reach) return largestSize(world, id);
  const inIt = world.things.filter((thing) => thing.parent === id && !placeOnGround(world, thing.id));
  const reaches = inIt.map(({ id }) => {
    return furthestOut(world, id) + Math.max(...radiiOf(world, id), reachOf(world, id));
  });
  const strewn = world.parts.flatMap((part) => {
    return (part.kind === 'swarm' || part.kind === 'cloud') && part.of === id ? [radiusOf(part.spread)] : [];
  });
  return Math.max(0, ...reaches, ...strewn);
}

/**
 * How large a thing is: its ground where that is largest, or its ball where it never has a ground. What is no ball is as
 * large as it ever reaches.
 */
export function sizeOf(world: World, id: Id): number {
  const radii = radiiOf(world, id);
  if (radii.length === 0) return reachOf(world, id);
  return largestRadius(world, id) || Math.max(...radii);
}

/**
 * Where the ruler ends on a date, in metres. The whole is what lies in nothing else. On each date it is as large in the
 * picture there as at the end of the ruler of the release, where it is at its largest. As long as it has gone through less
 * than a seventh of all its doublings, and through less than seven, the end stands where it is after those. Round that date
 * it takes up more and more of the growth. That is added up here in small steps.
 */
export function widestOn(world: World, id: Id, date: ExactDate): number {
  const { largest } = world.release.ruler;
  const { parent, reach } = thingIn(world, id);
  if (parent !== undefined) return widestOn(world, parent, date);
  if (!reach) return largest;
  const least = Math.min(...reach.sizes.map(({ metres }) => metres));
  const isWithin = (metres: number) => Math.log2(metres / largestSize(world, id));
  const { standsForPartOf, standsForDoublings, slowsForDoublings } = limits.pictures.whole;
  const swells = Math.min(standsForDoublings, -isWithin(least) / standsForPartOf);
  const slows = Math.min(swells, slowsForDoublings);
  const [first, now] = [isWithin(least) + swells, isWithin(toNumber(sizeAt(world, id, date)))];
  if (now >= first + slows) return largest * 2 ** now;
  const step = Math.max(0, now - (first - slows)) / 64;
  let end = first;
  for (let at = 0.5; at < 64; at += 1) end += step > 0 ? step * ((at * step) / (2 * slows)) : 0;
  return largest * 2 ** end;
}

/**
 * How wide a view is on a date. It has a width of its own: the one on a date on which the whole is at its largest. Where
 * that shows most of the whole, the view shows as much of it on every date. Any other is as wide in metres, or as wide as
 * comes closest to showing most of the whole, where that was too small.
 */
export function wideWith(world: World, id: Id, own: number, date: ExactDate): number {
  const { largest } = world.release.ruler;
  const { goesAlongWithin } = limits.pictures.whole;
  const share = widestOn(world, id, date) / largest;
  return own >= largest / goesAlongWithin ? own * share : Math.min(own, (largest / goesAlongWithin) * share);
}

/** The width of its own that a view has from the date on at which a hand made it so wide. */
export function ownWidth(world: World, id: Id, width: number, date: ExactDate): number {
  const { largest } = world.release.ruler;
  const widest = widestOn(world, id, date);
  const showsMost = width >= widest / limits.pictures.whole.goesAlongWithin;
  return showsMost ? Math.min(largest, width * (largest / widest)) : width;
}
