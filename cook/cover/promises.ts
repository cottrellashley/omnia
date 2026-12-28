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

/*
 * What the recipes of a world promise: on which dates, and at which widths, there is something true to show while a
 * thing is chosen. And where nobody has made a picture, whether something is there at all. The proof of cover holds
 * what was cooked against both.
 */

/** A picture that the recipes promise, and what gives it. */
export interface Promised extends Area {
  /** In words, for a message. */
  readonly by: string;
  /** Where it is drawn from the tiles of a map: which map, and which level. */
  readonly tiles?: { readonly map: string; readonly level: number };
}

const { size, groundJoin, stretch } = limits.pictures;

/** How many pixels a picture is from its bottom to its top, where a mark counts. Its width is measured along these. */
const PIXELS = size.highPixels;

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
  return 2 * reachOf(block, parent) || handsOverAt(block, parent);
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
  return within(wholeOf(block, id), ownPictures(block, bodyShownFor(block, id)));
}

/**
 * Where something is while a thing is chosen, whether or not anybody has made a picture of it. Only a recipe can say that
 * nothing is somewhere. Where it leaves out what fills a thing, something is there, and it is not made yet.
 */
export function filledFor(block: Block, id: Id): Area[] {
  return within(wholeOf(block, id), filledIn(block, bodyShownFor(block, id)));
}

/** When there is something in the middle of a thing, which is where the zoom leads. */
function filledIn(block: Block, id: Id): Area[] {
  const whole = wholeOf(block, id);
  if (block.thing(id).material !== NOTHING) return [whole];
  const ball = block.ball(id);
  const inTheMiddle = block.children(id).filter((child) => distanceTo(block.thing(child).place) === 0);
  return [
    ...(ball ? within(whole, [{ ...whole, dates: stretchOfBall(block, id, ball) }]) : []),
    ...inTheMiddle.flatMap((child) => filledIn(block, child)),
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
 * The pictures that a thing gives by itself, and by what lies in it. A ball hides all that is in it, and is in the
 * picture before anything round it is. So what lies in a thing counts only on the dates on which that is no ball.
 */
function ownPictures(block: Block, id: Id): Promised[] {
  const ofChildren = block.children(id).flatMap((child) => ofChild(block, child));
  const ball = block.ball(id);
  if (!ball) return ofChildren;
  const [{ dates }, lasts] = [wholeOf(block, id), stretchOfBall(block, id, ball)];
  const without = [
    { from: dates.from, to: lasts.from },
    { from: lasts.to, to: dates.to },
  ];
  return [
    ...ofBall(block, id, ball),
    ...without.flatMap((dates) => within({ dates, widths: { from: 0 } }, ofChildren)),
  ];
}

/** When a ball is there: from its first phase on, for as long as it lasts. */
function stretchOfBall(block: Block, id: Id, { life, phases }: Body): Stretch {
  const { from, to } = stretchOf(life ?? block.thing(id).life, block.release.present);
  return { from: phases[0]?.date?.date ?? from, to };
}

/** What a thing gives to a picture of what it lies in. */
function ofChild(block: Block, id: Id): Promised[] {
  const { life, place } = block.thing(id);
  const distance = distanceTo(place);
  // The ground that something lies on is seen from the same widths as the thing.
  if (distance === undefined) return [];
  const dates = stretchOf(life, block.release.present);
  const mark = (from: number): Promised => ({ dates, widths: { from }, by: `the mark of "${id}"` });
  // The middle of the picture is that of the parent, so what lies elsewhere is in it from twice its distance on up.
  if (distance > 0) return [mark(2 * distance)];
  const whole = wholeOf(block, id);
  return [...within(whole, ownPictures(block, id)), mark(topOf(whole.widths))];
}

/** What a ball shows, for each size that it has: itself, and the maps on its ground. */
function ofBall(block: Block, id: Id, ball: Body): Promised[] {
  const { present } = block.release;
  const { life } = block.thing(id);
  const lasts = stretchOfBall(block, id, ball);
  return sizesOf(ball, lasts).flatMap(({ dates, radius }) => {
    return within({ dates, widths: { from: 0 } }, [
      // Its edge, its light and its night are in the picture as long as that is no narrower than its radius.
      { dates: lasts, widths: { from: radius }, by: `the ball "${id}"` },
      ...block.maps(id).flatMap((map) => ofMap(block, map, stretchOf(map.life ?? life, present), radius)),
    ]);
  });
}

/**
 * How large a ball is, and when. While it goes from one phase to the next, the larger of its two sizes counts. So a
 * picture is promised only where there is one on every date of that change.
 */
function sizesOf({ phases }: Body, lasts: Stretch): { readonly dates: Stretch; readonly radius: number }[] {
  return phases.flatMap(({ date, takes, radius }, at) => {
    const [before = radius, next] = [phases[at - 1]?.radius, phases[at + 1]?.date?.date];
    const from = date?.date ?? lasts.from;
    const settled = takes ? addSpan(from, takes) : from;
    return [
      { dates: { from, to: settled }, radius: Math.max(before, radius) },
      { dates: { from: settled, to: next ?? lasts.to }, radius },
    ];
  });
}

/**
 * The pictures for which the tiles of a map are drawn. A view of a thing does not count on what covers the ground round
 * it, so nobody is promised those. But whatever is wrong with its tiles is seen at the same widths as in any other map.
 */
export function picturesFrom(block: Block, map: MapOnGlobe): Promised[] {
  if (block.ball(map.of)) return promisedFor(block, map.of).filter(({ tiles }) => tiles?.map === map.name);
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
    tiles: { map: map.name, level },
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
