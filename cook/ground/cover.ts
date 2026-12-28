import type { Ground, GroundLayer, GroundShape } from '../../contract/ground.ts';
import type { MapKey, MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { Carrier, Pair } from '../../contract/places.ts';
import { compassAt, type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import type { Outline } from '../../contract/shapes.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import { bordersOf } from './borders.ts';
import { cornersOf, stripAlong } from './lines.ts';

/*
 * What covers a piece of ground, as a map on the globe that it lies on.
 *
 * The recipe tells it on a flat sheet: streets by their middle and their width, and shores by a few points. The engine
 * draws what covers a globe from the tiles of its maps. So the layers of a ground are made into a map like any other,
 * and all that holds for a map holds for them: how it is cut, found, and proved to be whole.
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
const STRAY = 1 / 8;

/** The map that the layers of a ground make. It goes by the name of the ground, and is of the same thing. */
export function mapOfGround(ground: Ground, lie: Lie): CoverMap {
  const { of, name, life, fastLook, detail, layers, evidence, account } = ground;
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
    layers: layers.map((layer) => layerOf(layer, detail * STRAY, lie)),
  };
}

/** A layer whose shapes keep still, with a key at every date on which one of them comes or goes. */
function layerOf({ shapes, ...layer }: GroundLayer, most: number, lie: Lie): CoverLayer {
  const { name, look, shown, material, state: usual } = layer;
  const compass = compassAt(lie.middle);
  const toPair = (offset: Offset): Pair => pairOf(wayTo(compass, offset, lie.radius));
  const outlines = shapes.map((shape) => {
    const flat = outlineOf(shape, most);
    return { flat, onGlobe: flat.map(toPair), life: shape.life, state: shape.state };
  });
  const carrier = lie.plate === undefined ? {} : { plate: lie.plate };
  const keyAt = (at: ExactDate, date?: DateWithDoubt): CoverKey => {
    const there = outlines.filter(({ life }) => {
      if (!life) return true;
      return compareDates(life.start.date, at) <= 0 && (!life.end || compareDates(at, life.end.date) < 0);
    });
    // All that is there at one date is in one state. Where nothing is, no state is told.
    const state = there[0]?.state;
    return {
      ...(date && { date }),
      ...(state !== undefined && { state }),
      shapes: there.map(({ onGlobe }) => ({ outline: onGlobe, ...carrier })),
      borders: bordersOf(there.map(({ flat }) => flat)).map(([from, to]) => [toPair(from), toPair(to)]),
    };
  };
  return {
    name,
    look,
    shown,
    ...(material !== undefined && { material }),
    ...(usual !== undefined && { state: usual }),
    change: 'jumps',
    keys: [keyAt(lie.start), ...datesAfter(lie.start, shapes).map((date) => keyAt(date.date, date))],
  };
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
