import type { ShareByDate } from '../../contract/amounts.ts';
import { tangent } from '../../contract/angles.ts';
import { groundsOf, largestGround } from '../../contract/fit/ground.ts';
import type { Id } from '../../contract/names.ts';
import type { Body, MapOnGlobe } from '../../contract/parts.ts';
import { NOTHING } from '../../contract/things.ts';
import { pixelAt } from '../../contract/tiles.ts';
import { addSpan, type Stretch } from '../../contract/time/dates.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type Block, ballUnder } from '../block.ts';
import { stretchOf } from '../map/keys.ts';
import { finestLevel } from '../map/sheets.ts';
import { distanceTo, largestRadius, reachOf } from '../outside/sizes.ts';
import { type Area, sharedBy, topOf, widthsBetween } from './areas.ts';
import { type Beside, besideTheMiddleOf, roundOf } from './beside.ts';

/*
 * What the recipes of a world promise: on which dates, and at which widths, there is something true to show while a
 * thing is chosen. And where nobody has made a picture, whether something is there at all. The proof of cover holds
 * what was cooked against both.
 */

/** A picture that the recipes promise, and what gives it. */
export interface Promised extends Area {
  /** In words, for a message. */
  readonly by: string;
  /** Where it is drawn from the tiles of a map: whose map, which one, and which level. */
  readonly tiles?: { readonly of: Id; readonly map: string; readonly level: number };
}

const { size, groundJoin, stretch, perspective } = limits.pictures;

/** How many pixels a picture is from its bottom to its top, where a mark counts. Its width is measured along these. */
const PIXELS = size.highPixels;

/**
 * No corner of a picture lies further from its middle than this, in widths of the picture. In a picture of 16 to 9 it is
 * 1.02. This is enough for one that is 2.8 times as long as it is high.
 */
const CORNER = 1.5;

/** How many widths more a picture in space takes in for each width that one goes further off. */
const PERSPECTIVE = 2 * tangent(perspective.degrees / 2);

/**
 * What lies so many times closer to the middle of a picture than that is wide is in it from every side. In a flat picture
 * that is twice. In perspective a thing that lies a little before the middle is drawn up to a tenth further out.
 */
const FROM_EVERY_SIDE = Math.sqrt(4 + PERSPECTIVE * PERSPECTIVE);

/** Every date of a thing, and every width at which the picture is about it, and not about what it lies in. */
export function wholeOf(block: Block, id: Id): Area {
  const { ruler, present } = block.release;
  const top = Math.max(ruler.smallest, handsOverAt(block, id));
  // The top of the ruler belongs to it, so what reaches it has no end.
  const widths = top > ruler.largest ? { from: ruler.smallest } : { from: ruler.smallest, to: top };
  return { dates: stretchOf(block.thing(id).life, present), widths };
}

/** The width from which a picture is about what a thing lies in. The thing is a mark in it from there on up. */
function handsOverAt(block: Block, id: Id): number {
  const { parent } = block.thing(id);
  if (parent === undefined) return Number.POSITIVE_INFINITY;
  const ball = block.ball(bodyShownFor(block, id));
  const size = ball ? largestRadius(ball) : reachOf(block, id);
  if (size > 0) return groundJoin.atRadii * size;
  // It has no size, so only what lies beside it can fill a picture round it. From this width on all of that is in it.
  return FROM_EVERY_SIDE * reachOf(block, parent) || handsOverAt(block, parent);
}

/**
 * What a picture of a thing is of: the body that it lies on or in, or the thing itself. A ball that never has a ground
 * counts as well, because it fills the picture just the same.
 */
function bodyShownFor(block: Block, id: Id): Id {
  const isBall = (id: Id) => block.ball(id) !== undefined;
  return groundsOf({ get: block.thing }, isBall).under(id) ?? id;
}

/** Every picture that is promised while a thing is chosen. They may overlap. */
export function promisedFor(block: Block, id: Id): Promised[] {
  const shown = bodyShownFor(block, id);
  const round = [...roundOf(block, shown)].flatMap((other) => ofRound(block, other));
  return within(wholeOf(block, id), [...ownPictures(block, shown), ...whileNoBall(block, shown, round)]);
}

/**
 * Where something is while a thing is chosen, whether or not anybody has made a picture of it. Only a recipe can say that
 * nothing is somewhere. Where it leaves out what fills a thing, something is there, and it is not made yet.
 */
export function filledFor(block: Block, id: Id): Area[] {
  const shown = bodyShownFor(block, id);
  const filled = filledIn(block, shown);
  if (block.thing(shown).material === NOTHING) {
    const beside = [...besideTheMiddleOf(block, shown), ...roundOf(block, shown)];
    filled.push(...beside.map((other) => reachedFrom(block, other)));
  }
  return within(wholeOf(block, id), filled);
}

/** The widths at which a picture may show something that is not in its middle. A corner comes to it first. */
function reachedFrom(block: Block, { id, isRound, nearest }: Beside): Area {
  const ball = block.ball(id);
  const reach = isRound ? ball && largestRadius(ball) : reachOf(block, id);
  const from = reach === undefined ? Number.POSITIVE_INFINITY : Math.max(0, nearest - reach) / CORNER;
  return { dates: datesOf(block, id), widths: { from } };
}

/** When there is something in the middle of a thing, which is where the zoom leads. */
function filledIn(block: Block, id: Id): Area[] {
  const whole = wholeOf(block, id);
  if (block.thing(id).material !== NOTHING) return [whole];
  const ball = block.ball(id);
  return [
    ...(ball ? within(whole, [{ ...whole, dates: stretchOfBall(block, id, ball) }]) : []),
    ...inTheMiddleOf(block, id).flatMap((child) => filledIn(block, child)),
  ];
}

/** What lies in an area, each piece of it cut off at the edges. */
function within<Any extends Area>(whole: Area, areas: readonly Any[]): Any[] {
  return areas.flatMap((area) => {
    const shared = sharedBy(whole, area);
    return shared ? [{ ...area, ...shared }] : [];
  });
}

/**
 * The pictures that a thing gives by itself, by what is strewn round it, and by what lies in it. A picture is about it, or
 * else about what it lies in the middle of. Then it is 0 away from the middle.
 */
function ownPictures(block: Block, id: Id, away?: 0): Promised[] {
  const inIt = [...ofStrewn(block, id), ...block.children(id).flatMap((child) => ofChild(block, child))];
  const ball = block.ball(id);
  return [...(ball ? ofBall(block, id, ball, away) : []), ...whileNoBall(block, id, inIt)];
}

/**
 * What shines of all that is strewn round a thing. Whoever stands in the middle sees it at every width, for its stars lie
 * all round. Only round the middle of a ring there is nothing.
 */
function ofStrewn(block: Block, id: Id): Promised[] {
  const { present } = block.release;
  const shining = block.matter(id).filter((part) => (part.kind === 'swarm' ? part.each.light : part.light));
  return shining.flatMap(({ kind, name, life, spread, there }) => {
    const lasts = stretchOf(life ?? block.thing(id).life, present);
    const { hole = 0 } = 'disc' in spread ? spread.disc : {};
    const by = `the ${kind} "${name}" of "${id}"`;
    return whileThere(there, lasts).map((dates) => ({ dates, widths: { from: 2 * hole }, by }));
  });
}

/** The dates on which any of something is there, by the share of it that is. */
function whileThere(keys: readonly ShareByDate[] | undefined, lasts: Stretch): Stretch[] {
  if (!keys) return [lasts];
  return [undefined, ...keys].flatMap((key, at) => {
    const next = keys[at];
    // Before the first of them it is as at the first, and after the last as at the last.
    if (!key?.share && !next?.share) return [];
    return [{ from: key?.date?.date ?? lasts.from, to: next?.date?.date ?? lasts.to }];
  });
}

/**
 * What a thing shows on the dates on which it is no ball itself. A ball hides all that is in it, and is in the picture
 * before anything round it is.
 */
function whileNoBall(block: Block, id: Id, pictures: readonly Promised[]): Promised[] {
  const ball = block.ball(id);
  if (!ball) return [...pictures];
  const [dates, lasts] = [datesOf(block, id), stretchOfBall(block, id, ball)];
  return [
    { from: dates.from, to: lasts.from },
    { from: lasts.to, to: dates.to },
  ].flatMap((dates) => within({ dates, widths: { from: 0 } }, pictures));
}

function datesOf(block: Block, id: Id): Stretch {
  return stretchOf(block.thing(id).life, block.release.present);
}

/** When a ball is there: from its first phase on, for as long as it lasts. */
function stretchOfBall(block: Block, id: Id, { life, phases }: Body): Stretch {
  const { from, to } = stretchOf(life ?? block.thing(id).life, block.release.present);
  return { from: phases[0]?.date?.date ?? from, to };
}

/** What a thing gives to a picture of what it lies in. */
function ofChild(block: Block, id: Id): Promised[] {
  const distance = distanceTo(block, id);
  // The ground that something lies on is seen from the same widths as the thing.
  if (distance === undefined) return [];
  if (distance === 0) {
    const whole = wholeOf(block, id);
    return [...within(whole, ownPictures(block, id, 0)), markOf(block, id, topOf(whole.widths))];
  }
  // The middle of the picture is that of the parent, so what lies elsewhere is in it only from some way up. A picture that
  // lies wholly in the disc of a ball shows no mark of it.
  const ball = block.ball(id);
  const mark = markOf(block, id, Math.max(FROM_EVERY_SIDE * distance, ball ? largestRadius(ball) : 0));
  return [...ballsIn(block, id, distance), mark];
}

/** What something round a thing gives to a picture of that. A mark of it would show nothing of the thing that is chosen. */
function ofRound(block: Block, { id, isRound, furthest }: Beside): Promised[] {
  const ball = block.ball(id);
  if (!isRound) return ballsIn(block, id, furthest);
  return ball ? ofBall(block, id, ball, furthest) : [];
}

/** The ball that a thing is, or those in the middle of it, in a picture whose middle lies so far away at the most. */
function ballsIn(block: Block, id: Id, away: number): Promised[] {
  const ball = block.ball(id);
  if (ball) return ofBall(block, id, ball, away);
  return inTheMiddleOf(block, id).flatMap((child) => ballsIn(block, child, away));
}

function inTheMiddleOf(block: Block, id: Id): readonly Id[] {
  return block.children(id).filter((child) => distanceTo(block, child) === 0);
}

function markOf(block: Block, id: Id, from: number): Promised {
  return { dates: datesOf(block, id), widths: { from }, by: `the mark of "${id}"` };
}

/**
 * What a ball shows, for each size that it has: itself, and the maps on its ground. The middle of the picture may lie so
 * far away from its own, on whichever side. Where nothing says how far, the picture is about the ball.
 */
function ofBall(block: Block, id: Id, ball: Body, away?: number): Promised[] {
  const { present } = block.release;
  const { life } = block.thing(id);
  const lasts = stretchOfBall(block, id, ball);
  return sizesOf(ball, lasts).flatMap(({ dates, smallest, radius }) => {
    return within({ dates, widths: { from: comesIn(away ?? 0, smallest) } }, [
      { dates: lasts, widths: { from: showsItsEdge(radius, away) }, by: `the ball "${id}"` },
      ...block.maps(id).flatMap((map) => ofMap(block, map, stretchOf(map.life ?? life, present), radius)),
    ]);
  });
}

/**
 * The width from which a ball is in the picture from every side: as soon as its near edge is. Where it is only a mark by
 * then, its middle counts, as that of any other mark does.
 */
function comesIn(away: number, radius: number): number {
  const nearEdge = FROM_EVERY_SIDE * (away - radius);
  return nearEdge < groundJoin.atRadii * radius ? Math.max(0, nearEdge) : FROM_EVERY_SIDE * away;
}

/**
 * The width from which the edge of a ball, its light and its night are in the picture. Where the picture is about the ball,
 * the eye keeps out of it, and they are there as long as the picture is no narrower than its radius. The eye does not keep
 * out of any other ball. That one may cover the picture up to its corners, until the eye is far enough away.
 */
function showsItsEdge(radius: number, away?: number): number {
  if (away === undefined) return radius;
  // The edge is in a corner where the line of sight through that only touches the ball. In a picture of 16 to 9 a corner
  // lies this far from the middle, in widths.
  const corner = Math.sqrt(16 * 16 + 9 * 9) / 9 / 2;
  const slant = PERSPECTIVE * corner;
  return Math.max(radius, (radius * Math.sqrt(1 + slant * slant)) / corner + PERSPECTIVE * away);
}

/** The size of a ball for some of its dates. */
interface Size {
  readonly dates: Stretch;
  readonly smallest: number;
  readonly radius: number;
}

/**
 * How large a ball is, and when. While it goes from one phase to the next, the larger of its two sizes counts, and the
 * smaller one for how close it comes. So a picture is promised only where there is one on every date of that change.
 */
function sizesOf({ phases }: Body, lasts: Stretch): Size[] {
  return phases.flatMap(({ date, takes, radius }, at) => {
    const [before = radius, next] = [phases[at - 1]?.radius, phases[at + 1]?.date?.date];
    const from = date?.date ?? lasts.from;
    const settled = takes ? addSpan(from, takes) : from;
    return [
      {
        dates: { from, to: settled },
        smallest: Math.min(before, radius),
        radius: Math.max(before, radius),
      },
      { dates: { from: settled, to: next ?? lasts.to }, smallest: radius, radius },
    ];
  });
}

/**
 * The pictures for which the tiles of a map are drawn. A view of a thing does not count on what covers the ground round
 * it, so nobody is promised those. But whatever is wrong with its tiles is seen at the same widths as in any other map.
 */
export function picturesFrom(block: Block, map: MapOnGlobe): Promised[] {
  if (block.ball(map.of)) {
    return promisedFor(block, map.of).filter(({ tiles }) => tiles?.of === map.of && tiles.map === map.name);
  }
  const { phases } = ballUnder(block, map.of) ?? { phases: [] };
  const dates = stretchOf(map.life ?? block.thing(map.of).life, block.release.present);
  return ofMap(block, map, dates, largestGround(phases));
}

function ofMap(block: Block, map: MapOnGlobe, dates: Stretch, radius: number): Promised[] {
  const finest = finestLevel(block, map);
  return Array.from({ length: finest + 1 }, (_, level) => ({
    dates,
    widths: widthsOfLevel(level, finest, radius),
    by: `level ${level} of the map "${map.name}" of "${map.of}"`,
    tiles: { of: map.of, map: map.name, level },
  }));
}

/**
 * The widths at which a picture of a globe is drawn from the tiles of a level. It is the coarsest one whose pixels are no
 * larger than those of the picture. The finest serves on, until its pixels are as large as a true picture allows.
 */
export function widthsOfLevel(level: number, finest: number, radius: number) {
  const own = PIXELS * pixelAt(radius, level);
  return widthsBetween(
    level === finest ? own / stretch.upToTimes : own,
    level === 0 ? Number.POSITIVE_INFINITY : 2 * own,
  );
}
