import { directionOf } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { GroundOutside, Outside } from '../../contract/outside.ts';
import { NO_PLATE } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { Known } from '../plan/known.ts';
import type { RestsOn } from '../plan/plan.ts';
import { type GroundOnBall, heightsUnder } from './land.ts';
import { axesOfPlate, seenAxes } from './layers.ts';
import { lineIn, onLine, outOfBall, type SightLine } from './sight-line.ts';
import { seenIn } from './stand.ts';
import { lengthOf, minus, times, type Vector } from './vectors.ts';
import type { Along } from './ways.ts';
import { risenAt } from './widths.ts';

/*
 * Where the middle of a picture lies on the land, by decision note D-0219.
 *
 * A flat picture is the same wherever on the line of sight its middle lies. A view tells one of those places. It may lie
 * under the land, because nobody tells a view how high that is where somebody comes in from afar. After a click on the top
 * of a house it lies high over the land. So a plan takes the place where the line comes to the land. What covers the
 * ground, the shadows and the depths are counted from there, and whatever stands on the ground stands before it.
 */

/** A piece of ground, for whoever asks how high it lies. */
type Piece = Omit<GroundOnBall, 'ball'>;

/** How far before the middle of a picture the land lies, and what says so. */
export interface LandThere {
  /** Toward the eye, in metres. */
  readonly nearer: number;
  readonly restsOn: RestsOn;
}

const AS_TOLD: LandThere = { nearer: 0, restsOn: { directory: [], pages: [] } };

/**
 * Finds the land in the middle of a picture along the ways that it is told on. Nothing moves where the picture has depth,
 * where no ground has risen in the middle of it, and while nobody knows how high that lies.
 */
export function landThere(known: Known, ways: readonly [Along, ...Along[]], date: ExactDate): LandThere {
  const [{ stand }] = ways;
  const { frame, ground: front, perspective, width } = stand;
  const risen = risenAt(width);
  const at = front && seenIn(stand, front.depth);
  if (frame !== 'ground' || !front || !at || perspective > 0 || risen === 0) return AS_TOLD;
  const { body, ball, axes } = front;
  const found = piecesOn(known, body, ways, date).map((piece) => {
    const turned = axesOfPlate(piece.place.plate ?? NO_PLATE, body, seenAxes(axes), date);
    const line = lineIn({ axes: turned, at }, 1);
    const heights = heightsUnder(known, piece, date);
    const nearer = toTheGround(line, ball.radius, piece.ground, heights.over, risen);
    const place = nearer === undefined ? undefined : onLine(line, nearer);
    const isKnown = place && isOnIt(place, ball.radius, piece) && heights.over(place) !== undefined;
    return { nearer: isKnown ? nearer : undefined, ...heights.read() };
  });
  const those = found.flatMap(({ nearer }) => (nearer === undefined ? [] : [nearer]));
  return {
    // Where two pieces lie there, one hides the other.
    nearer: those.length === 0 ? 0 : Math.max(...those),
    restsOn: {
      directory: found.flatMap(({ restsOn }) => restsOn.directory),
      pages: [...new Set(found.flatMap(({ restsOn }) => restsOn.pages))],
    },
  };
}

/** The pieces of ground on a body that are there at a date, as far as they lie on some ways or right beside them. */
function piecesOn(known: Known, body: Outside, ways: readonly Along[], date: ExactDate): readonly Piece[] {
  const onWays = ways.flatMap(({ stand: { ground, subject } }) => {
    return ground?.body.id === body.id ? subject.way.slice(ground.depth) : [];
  });
  const beside = new Set(onWays.flatMap(({ inside }) => inside ?? []));
  const things = [
    ...onWays,
    ...[...beside].flatMap((page) => known.children(page) ?? []).map(({ outside }) => outside),
  ];
  const pieces = things.flatMap((outside): (readonly [Id, Piece])[] => {
    const { id, ground, place, life } = outside;
    if (!ground || !place || !('ground' in place) || !isThere(date, ground.life ?? life)) return [];
    return [[id, { outside, ground, place }]];
  });
  return [...new Map(pieces).values()];
}

/** How many steps the line is followed in at most, from over the highest ground down to where it comes to it. */
const STEPS = 48;
/** How often the last of them is halved. What is left is less than any sample is large. */
const HALVED = 24;

/**
 * How far before the middle of the picture a line comes to a piece of ground, or nothing where it never does. That may have
 * risen a part of the way to its own height.
 */
export function toTheGround(
  line: SightLine,
  radius: number,
  { heights }: GroundOutside,
  over: (place: Vector) => number | undefined,
  risen = 1,
): number | undefined {
  if (!heights) return outOfBall(line, radius);
  const [lowest, highest] = [risen * heights.lowest, risen * heights.highest];
  const [from, to] = [outOfBall(line, radius + highest), outOfBall(line, radius + lowest)];
  if (from === undefined || to === undefined) return undefined;
  /** How high the line is over the ground. Where nothing is held yet, the ground is drawn as the ball itself. */
  const high = (nearer: number) => {
    const place = onLine(line, nearer);
    return lengthOf(place) - radius - risen * (over(place) ?? 0);
  };
  const step = (from - to) / STEPS;
  let above = from;
  let below = to;
  for (let at = 1; at < STEPS; at += 1) {
    const here = from - at * step;
    if (high(here) <= 0) {
      below = here;
      break;
    }
    above = here;
  }
  for (let time = 0; time < HALVED; time += 1) {
    const middle = (above + below) / 2;
    if (high(middle) > 0) above = middle;
    else below = middle;
  }
  return below;
}

/** Whether a place lies on a piece of ground, which is round. */
export function isOnIt(place: Vector, radius: number, { ground, place: { ground: middle } }: Piece): boolean {
  const way = times(1 / lengthOf(place), place);
  return lengthOf(minus(way, directionOf(middle))) * radius <= ground.across / 2;
}
