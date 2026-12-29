import { sineAndCosine } from '../../contract/angles.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside, PlateOutside } from '../../contract/outside.ts';
import { type Carrier, NO_PLATE, type Pair, type Place } from '../../contract/places.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { isOnGround, type Way } from './tree.ts';
import { type Carried, turnedBy } from './turns.ts';
import {
  type Axes,
  asLongitude,
  eachTurned,
  lookingFrom,
  rightOfTop,
  shorterWay,
  sideFrom,
  type Vector,
} from './vectors.ts';

/*
 * Places on a ground, the plates that carry them, and the eye that stands over them. All of it is counted along the axes
 * of the ground.
 */

export type PlaceOnGround = Extract<Place, { readonly ground: unknown }>;

/** A place on the ground of some body that nothing has to stand at, such as the middle of a town, and how wide to see it. */
export interface PlaceOnBody {
  readonly on: Id;
  /** Its longitude and its latitude on that ground, in degrees. */
  readonly at: Pair;
  /** How wide the view is that shows it, in metres. */
  readonly width: number;
}

/** Where on the ground a thing lies. One without a place of its own lies where its parent does. */
export function placeOnGround(way: Way): PlaceOnGround | undefined {
  if (!isOnGround(way)) return undefined;
  const { place } = way.findLast(({ place }) => place) ?? {};
  return place && 'ground' in place ? place : undefined;
}

/** What has been done by a date to whatever some plate carries. Nothing has where no plate does, or it has turned by 0. */
export function carriedBy(plate: Carrier | undefined, body: Outside, date: ExactDate): Carried | undefined {
  if (plate === undefined || plate === NO_PLATE) return undefined;
  const turning = plateOf(body, plate);
  const last = LAST.get(turning);
  if (last && compareDates(last.date, date) === 0) return last.carried;
  const carried = turnedBy(turning, date);
  LAST.set(turning, { date, carried });
  return carried;
}

/**
 * The same in even steps of so many degrees at most. So it stays what it is for a while as the date moves, and whatever is
 * worked out from it has to be worked out anew only now and then.
 */
export function carriedInSteps(
  plate: Carrier | undefined,
  body: Outside,
  date: ExactDate,
  within: number,
): Carried | undefined {
  if (plate === undefined || plate === NO_PLATE) return undefined;
  return turnedBy(plateOf(body, plate), date, within);
}

/** What each plate had done by the date that was last asked for. Many views that lie ahead are of one date. */
const LAST = new WeakMap<PlateOutside, { readonly date: ExactDate; readonly carried: Carried | undefined }>();

/** The plates of the bodies whose pages are held, by their names. A picture asks for each of them. */
const PLATES = new WeakMap<Outside, ReadonlyMap<string, PlateOutside>>();

function plateOf(body: Outside, name: string): PlateOutside {
  const { id, maps } = body;
  const plates = PLATES.get(body) ?? byName(maps.flatMap(({ plates }) => plates));
  PLATES.set(body, plates);
  const plate = plates.get(name);
  if (!plate) throw new Error(`No map of "${id}" has a plate "${name}". Name one that it has.`);
  return plate;
}

/** Where two maps speak of one plate, the first of them counts. */
function byName(plates: readonly PlateOutside[]): ReadonlyMap<string, PlateOutside> {
  return new Map(plates.toReversed().map((plate) => [plate.name, plate]));
}

/**
 * Where a place lies once its plate has carried it. It is given as it lies when that has turned by 0. On the way back it
 * is given as it lies at the date.
 *
 * Right at a pole every longitude is the same place. There it says which way is up, for an eye that has gone along with the
 * plate. So a plate that has hardly turned gives back the pair that it was given.
 */
export function carry(place: Pair, carried: Carried | undefined, way: 'there' | 'back' = 'there'): Pair {
  if (!carried) return place;
  const { pole, degrees } = carried;
  return sideFrom(eachTurned(lookingFrom(place), pole, way === 'there' ? degrees : -degrees));
}

/** The longitude and the latitude at which a place lies at a date. */
export function sideAt({ ground, plate }: PlaceOnGround, body: Outside, date: ExactDate): Pair {
  return carry(ground, carriedBy(plate, body, date));
}

/** An eye over the ground, as it stands when the plate under it has turned by 0. */
export interface Over {
  /** The place under it. */
  readonly side: Pair;
  /** How far another place lies further on, in degrees of longitude and of latitude. */
  readonly further: Pair;
  /**
   * How far its picture is turned to the left there. A plate turns the eye along with the ground, so it takes such a turn
   * to have north at the top.
   */
  readonly top: number;
}

/** The eye over a place that is given as it lies when its plate has turned by 0. */
export function overAtRest(side: Pair, carried: Carried | undefined): Over {
  return overPlace(side, carry(side, carried), carried);
}

/** The eye over a place that is given as it lies at a date, by which its plate has carried it there. */
export function overAt(place: Pair, carried: Carried | undefined): Over {
  return overPlace(carry(place, carried, 'back'), place, carried);
}

/** The top of its picture lies the way that latitude grows along the longitude of the place at the date. */
function overPlace(side: Pair, atDate: Pair, carried: Carried | undefined): Over {
  const north = lookingFrom(atDate)[1];
  const top = carried ? (rightOfTop(onPlate(side, carried), north) ?? 0) : 0;
  return { side, further: [0, 0], top };
}

/** An eye that stood over a place when its plate had turned by 0, as that plate has carried it. */
export function onPlate(side: Pair, carried: Carried | undefined): Axes {
  const eye = lookingFrom(side);
  return carried ? eachTurned(eye, carried.pole, carried.degrees) : eye;
}

/**
 * The eye on its way over a plate from one place to another, with some share of the way left. It goes along longitude and
 * latitude, the shorter way round. North is at the top at both ends, and in between the top goes over from the one to the
 * other. So nothing swings round where the way passes close to a pole of the ground.
 *
 * The place that it goes to may itself be on the way to a third one. What lies further on is that third one.
 */
export function onTheWay(from: Over, to: Over, left: number): Over {
  if (left === 0) return to;
  const { side, further, top } = to;
  const [across, high] = [shorterWay(side[0] - from.side[0]), side[1] - from.side[1]];
  const gone = 1 - left;
  return {
    side: [asLongitude(from.side[0] + gone * across), from.side[1] + gone * high],
    further: [left * across + further[0], left * high + further[1]],
    top: top + left * shorterWay(from.top - top),
  };
}

/**
 * Where that other place is seen from the one under the eye, in radii of the ground: to the right, up and toward the
 * eye. Close in, this keeps the digits that the difference between two directions would lose.
 */
export function seenFurther({ side: [, latitude], further: [across, high] }: Over): Vector {
  const [toRight] = sineAndCosine(across);
  const [toTop] = sineAndCosine(high);
  const [sine, cosine] = sineAndCosine(latitude);
  const [, level] = sineAndCosine(latitude + high);
  const bent = 2 * half(across) ** 2;
  return [level * toRight, toTop + level * sine * bent, -2 * half(high) ** 2 - level * cosine * bent];
}

/** The sine of half an angle. Twice its square is what the cosine of the whole angle lacks to 1. */
function half(degrees: number): number {
  return sineAndCosine(degrees / 2)[0];
}
