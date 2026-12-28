import type { Ground, GroundLayer, GroundShape } from '../../contract/ground.ts';
import type { MapKey, MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { Carrier, Pair } from '../../contract/places.ts';
import { compassAt, type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import type { Outline } from '../../contract/shapes.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import { bordersOf } from './borders.ts';
import { breadthOf, cornersOf, stripAlong } from './lines.ts';

/*
 * What covers a piece of ground from far off, as a map on the globe that it lies on.
 *
 * The recipe tells it on a flat sheet: streets by their middle and their width, and shores by a few points. The engine
 * draws what covers a globe from the tiles of its maps. So the layers of a ground are made into a map like any other,
 * and all that holds for a map holds for them: how it is cut, found, and proved to be whole.
 *
 * Close by the engine draws the lines themselves (`patches.ts`). A city would need far too many tiles for that. So this map
 * shows only what a wide picture can.
 */

/** Where a piece of ground lies, and on what. */
export interface Lie {
  readonly middle: Pair;
  /** What carries it, where its thing says so. */
  readonly plate?: Carrier | undefined;
  /** The radius of the globe that the sheet touches, in metres. */
  readonly radius: number;
  /** The first instant of the ground. */
  readonly start: ExactDate;
}

/** A map whose shapes run into one another within a layer. */
export interface CoverMap extends MapOnGlobe {
  readonly layers: readonly CoverLayer[];
}

export interface CoverLayer extends MapLayer {
  readonly keys: readonly CoverKey[];
}

/** A key with the lines at which its shapes end, all of them taken together. */
export interface CoverKey extends MapKey {
  readonly borders: readonly Outline[];
}

/** How far a corner may stray from the line that it stands for, as a share of the smallest thing that a ground shows. */
export const STRAY = 1 / 8;

/**
 * The map of a ground shows nothing that is smaller than this, in metres. All that is left on it is drawn by its lines in
 * every picture up to 38 km high, and in full. In a wider one the map of a whole city takes a few light tiles.
 */
const FROM_AFAR = 80;
/**
 * So many of its smallest things have room side by side on the map of a ground, however wide the ground is. One tile can
 * hold all of a ground. With more in it, it would be too heavy for a steady zoom.
 */
const SIDE_BY_SIDE = 160;

/** The smallest thing that the map of a ground shows, in metres. */
function detailOnMap({ detail, across }: Ground): number {
  return Math.max(detail, FROM_AFAR, across / SIDE_BY_SIDE);
}

/** Whether the map of a ground would come out otherwise without a shape. The map of a city needs only a few of them. */
export function needsOnMap(ground: Ground, { shapes }: GroundLayer): (shape: GroundShape) => boolean {
  const detail = detailOnMap(ground);
  const hasStates = shapes.some(({ state }) => state !== undefined);
  return (shape) => hasStates || isSeenAt(shape, detail);
}

/** The map that the layers of a ground make. It goes by the name of the ground, and is of the same thing. */
export function mapOfGround(ground: Ground, lie: Lie): CoverMap {
  const { of, name, life, fastLook, layers, evidence, account } = ground;
  const detail = detailOnMap(ground);
  return {
    kind: 'map on a globe',
    of,
    name,
    ...(life && { life }),
    ...(fastLook !== undefined && { fastLook }),
    evidence,
    account,
    detail,
    plates: [],
    layers: layers.map((layer) => layerOf(layer, detail, lie)),
  };
}

/**
 * A layer whose shapes keep still, with a key at every date on which it changes: one of them comes or goes, or its material
 * goes over into another state. A shape that is too small for this map counts for the state too. Close by it is seen, and
 * a visitor can go on into it.
 */
function layerOf({ shapes, ...layer }: GroundLayer, detail: number, lie: Lie): CoverLayer {
  const { name, look, shown, material, state: usual } = layer;
  const compass = compassAt(lie.middle);
  const toPair = (offset: Offset): Pair => pairOf(wayTo(compass, offset, lie.radius));
  const seen = shapes.filter((shape) => isSeenAt(shape, detail));
  const outlines = seen.map((shape) => {
    const flat = outlineOf(shape, detail * STRAY);
    return { shape, flat, onGlobe: flat.map(toPair) };
  });
  const carrier = lie.plate === undefined ? {} : { plate: lie.plate };
  const inStates = shapes.some(({ state }) => state !== undefined) ? shapes : [];
  const at = (day: ExactDate, date?: DateWithDoubt) => {
    // All that is there at one date is in one state. Where nothing is, no state is told.
    const state = inStates.find((shape) => isThere(shape, day))?.state;
    return { date, state, there: outlines.filter(({ shape }) => isThere(shape, day)) };
  };
  const all = [
    at(lie.start),
    ...datesAfter(lie.start, [...seen, ...inStates]).map((date) => at(date.date, date)),
  ];
  const changes = all.filter(({ state, there }, which) => {
    const before = all[which - 1];
    return state !== before?.state || !before || !areSame(there, before.there);
  });
  return {
    name,
    look,
    shown,
    ...(material !== undefined && { material }),
    ...(usual !== undefined && { state: usual }),
    change: 'jumps',
    keys: changes.map(({ date, state, there }) => ({
      ...(date && { date }),
      ...(state !== undefined && { state }),
      shapes: there.map(({ onGlobe }) => ({ outline: onGlobe, ...carrier })),
      borders: bordersOf(there.map(({ flat }) => flat)).map(([from, to]) => [toPair(from), toPair(to)]),
    })),
  };
}

function isThere({ life }: GroundShape, day: ExactDate): boolean {
  if (!life) return true;
  return compareDates(life.start.date, day) <= 0 && (!life.end || compareDates(day, life.end.date) < 0);
}

function areSame<One>(some: readonly One[], others: readonly One[]): boolean {
  return some.length === others.length && some.every((one, at) => one === others[at]);
}

/** Whether a shape is broad enough to be seen on a map that shows nothing smaller than this. */
function isSeenAt(shape: GroundShape, detail: number): boolean {
  if ('along' in shape) return shape.width >= detail;
  // A long strip counts as broad as two of its widths, so a patch is held against twice what a way is.
  const corners = cornersOf(shape.outline, { bends: shape.bends, isClosed: true, most: detail * STRAY });
  return breadthOf(corners) >= 2 * detail;
}

/** The line round all that a shape covers, on the flat sheet. */
export function outlineOf(shape: GroundShape, most: number): Offset[] {
  const { bends } = shape;
  if ('outline' in shape) return cornersOf(shape.outline, { bends, isClosed: true, most });
  return stripAlong(cornersOf(shape.along, { bends, isClosed: false, most }), shape.width / 2, most);
}

/** Every date after the start of a ground on which one of its shapes comes or goes, each once and in order. */
function datesAfter(start: ExactDate, shapes: readonly GroundShape[]): DateWithDoubt[] {
  const dates = shapes
    .flatMap(({ life }) => (life ? [life.start, ...(life.end ? [life.end] : [])] : []))
    .filter(({ date }) => compareDates(start, date) < 0)
    .sort((a, b) => compareDates(a.date, b.date));
  return dates.filter(({ date }, at) => {
    const before = dates[at - 1];
    return !before || compareDates(before.date, date) < 0;
  });
}
