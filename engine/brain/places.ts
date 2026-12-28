import { directionOf } from '../../contract/directions.ts';
import type { PageName } from '../../contract/pages.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { sizeAt } from './fixed.ts';
import { type PlaceOnGround, placeOnGround, sideAt } from './over.ts';
import { eyeOverPlace } from './perspective.ts';
import { type GroundSeen, type Stand, standOf } from './stand.ts';
import { lastOf, type Way } from './tree.ts';
import { minus, outOf, plus, times, type Vector } from './vectors.ts';
import { softly } from './widths.ts';

/* Where the places on a ground are seen, and which of them have the middle of a picture in them. */

/** Which way up is at a place on the ground, and where the place is seen. */
export interface SpotOnGround {
  readonly way: Vector;
  readonly at: Vector;
}

/**
 * Where a place on the ground is seen. Near the middle of the picture its digits are kept. It rises to its own height with
 * the ground that it lies on.
 */
export function spotOn(ground: GroundSeen, place: PlaceOnGround, date: ExactDate): SpotOnGround {
  const { body, ball, axes, near, risen, of } = ground;
  const way = place === of ? near.way : outOf(axes, directionOf(sideAt(place, body, date)));
  const asHigh = plus(near.at, times(ball.radius + near.height, minus(way, near.way)));
  return { way, at: plus(asHigh, times(risen * (place.height ?? 0) - near.height, way)) };
}

/** A place on the ground that has the middle of a picture in it. */
export interface Under {
  /** The way to it, from the root of the tree down. */
  readonly way: Way;
  /** How far in it the middle lies, and in all the places round it as well: from 0 at the edge up to 1. */
  readonly share: number;
}

/** What lies in a place shows in full once the middle of the picture has gone so much of the way from its edge inward. */
const EDGE = 1 / 4;

/**
 * The places on the ground of a picture that have its middle in them, each before all that lies in it. One has where the
 * line of sight through the middle goes by it at less than its size. What nobody knows the size of never has.
 */
export function placesUnder(known: Known, stand: Stand, date: ExactDate): readonly Under[] {
  const { subject, ground } = stand;
  if (!ground) return [];
  const within = (round: Way, share: number): readonly Under[] => {
    const { inside } = lastOf(round);
    const children = inside === undefined ? undefined : known.children(inside);
    return (children ?? []).flatMap(({ outside }) => {
      const way = [...round, outside];
      const size = sizeAt(outside, date);
      const place = size > 0 && isThere(date, outside.life) ? placeOnGround(way) : undefined;
      const spot = place && spotOn(ground, place, date);
      const off = spot ? Math.hypot(spot.at[0], spot.at[1]) / size : 1;
      if (!spot || off >= 1 || eyeOverPlace(stand, spot) <= 0) return [];
      const deep = share * softly(Math.min(1, (1 - off) / EDGE));
      return [{ way, share: deep }, ...within(way, deep)];
    });
  };
  return within(subject.way.slice(0, ground.depth + 1), 1);
}

/** What a zoom in leads into. */
export interface Ahead {
  /** The ways to the places, each before all that lies in it. */
  readonly ways: readonly Way[];
  /** Whether it leads into none, and another place on the same ground stands in. */
  readonly isElsewhere: boolean;
  /** The pages that say what lies in them, as far as they are not held. */
  readonly missing: readonly PageName[];
}

/**
 * The places on the ground that a zoom in leads into once it goes on to its end, with nothing left over of any click. So
 * they do not change on the way there. Where it leads into none, the place on that ground that counts for the most stands
 * in, so whoever looks at the other side of a globe still learns that there is one.
 */
export function placesAhead(known: Known, { away: _, kept: __, ...view }: View): Ahead {
  const { date } = view;
  const stand = standOf(known, { ...view, width: known.release.ruler.smallest });
  if (!stand?.ground) return { ways: [], isElsewhere: false, missing: [] };
  const under = placesUnder(known, stand, date).map(({ way }) => way);
  const isElsewhere = under.length === 0;
  const ways = isElsewhere
    ? foremostOn(known, stand.subject.way.slice(0, stand.ground.depth + 1), date)
    : under;
  const inside = ways.flatMap((way) => lastOf(way).inside ?? []);
  return { ways, isElsewhere, missing: inside.filter((page) => !known.children(page)) };
}

/** The way to the place on the ground of a body that counts for the most, among those that have a name and a size. */
function foremostOn(known: Known, body: Way, date: ExactDate): readonly Way[] {
  const { inside } = lastOf(body);
  const places = (inside === undefined ? undefined : known.children(inside)) ?? [];
  const [first] = places
    .map(({ outside }) => outside)
    .filter((thing) => thing.names.length > 0 && isThere(date, thing.life) && sizeAt(thing, date) > 0)
    .filter((thing) => placeOnGround([...body, thing]))
    .sort((one, other) => other.rank - one.rank);
  return first ? [[...body, first]] : [];
}
