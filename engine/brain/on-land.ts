import { directionOf } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { GroundOutside, Outside } from '../../contract/outside.ts';
import { NO_PLATE } from '../../contract/places.ts';
import type { Known } from '../plan/known.ts';
import type { RestsOn } from '../plan/plan.ts';
import { heightsUnder, type PieceOfGround, pieceOf } from './land.ts';
import { axesOfPlate, seenAxes } from './layers.ts';
import type { Rounds } from './rounds.ts';
import { lineIn, onLine, outOfBall, type SightLine } from './sight-line.ts';
import { seenIn } from './stand.ts';
import { lengthOf, minus, times, type Vector } from './vectors.ts';
import type { Along } from './ways.ts';
import { goneFrom, risenAt, softly } from './widths.ts';

/*
 * Where the middle of a picture lies on the land, by decision note D-0227.
 *
 * A flat picture is the same wherever on the line of sight its middle lies. A view tells one of those places. It may lie
 * under the land, because nobody tells a view how high that is where somebody comes in from afar. After a click on the top
 * of a house it lies high over the land. So close by a plan takes the place where the line comes to the land. What covers
 * the ground, the shadows and the depths are counted from there, and whatever stands on the ground stands before it.
 */

/**
 * The middle leaves its place for the land in a picture that is 32 times as wide as the two lie apart, and it has come there
 * at 16 times. In a wider one all of the land lies near enough to the middle wherever that is. What covers the ground and
 * the ball under it are laid pixel for pixel there, and would be blurred by a part of a pixel if the middle went up.
 */
const LEAVES = { fromTimes: 32, toTimes: 16 };

/** How far before the middle of a picture the land lies, and what says so. */
export interface LandThere {
  /** Toward the eye, in metres. */
  readonly nearer: number;
  readonly restsOn: RestsOn;
}

const AS_TOLD: LandThere = { nearer: 0, restsOn: { directory: [], pages: [] } };

/**
 * Finds the land in the middle of a picture along the ways that it is told on. Nothing moves where the picture has depth,
 * where no ground has risen in the middle of it, while nobody knows how high that lies, and in a picture that is much wider
 * than the way to it is long.
 */
export function landThere(known: Known, ways: readonly [Along, ...Along[]]): LandThere {
  const [{ stand }] = ways;
  const { frame, ground: front, perspective, rounds, width } = stand;
  const risen = risenAt(width);
  const at = front && seenIn(stand, front.depth);
  if (frame !== 'ground' || !front || !at || perspective > 0 || risen === 0) return AS_TOLD;
  const { body, ball, axes } = front;
  const { date } = rounds;
  const found = piecesOn(known, body, ways, rounds).map((piece) => {
    const turned = axesOfPlate(piece.place.plate ?? NO_PLATE, body, seenAxes(axes), date);
    const line = lineIn({ axes: turned, at }, 1);
    const heights = heightsUnder(known, piece, date);
    const nearer = toTheGround(line, ball.radius, piece.ground, heights.over, piece.there * risen);
    const place = nearer === undefined ? undefined : onLine(line, nearer);
    const isKnown = place && isOnIt(place, ball.radius, piece) && heights.over(place) !== undefined;
    return { nearer: isKnown ? nearer : undefined, ...heights.read() };
  });
  const those = found.flatMap(({ nearer }) => (nearer === undefined ? [] : [nearer]));
  // Where two pieces lie there, one hides the other.
  const nearest = those.length === 0 ? 0 : Math.max(...those);
  return {
    nearer: nearest * goneOver(Math.abs(nearest), width),
    restsOn: {
      directory: found.flatMap(({ restsOn }) => restsOn.directory),
      pages: [...new Set(found.flatMap(({ restsOn }) => restsOn.pages))],
    },
  };
}

/** How much of the way to the land the middle of a picture has gone, where the two lie so many metres apart. */
function goneOver(apart: number, width: number): number {
  if (apart === 0) return 0;
  return softly(goneFrom(LEAVES.fromTimes * apart, LEAVES.toTimes * apart, width));
}

/** The pieces of ground on a body, as far as they lie on some ways or right beside them. */
function piecesOn(
  known: Known,
  body: Outside,
  ways: readonly Along[],
  rounds: Rounds,
): readonly PieceOfGround[] {
  const onWays = ways.flatMap(({ stand: { ground, subject } }) => {
    return ground?.body.id === body.id ? subject.way.slice(ground.depth) : [];
  });
  const inside = new Set(onWays.flatMap(({ inside }) => inside ?? []));
  const beside = [...inside].flatMap((page) => known.children(page) ?? []);
  const things = [...onWays, ...beside.map(({ outside }) => outside)];
  const pieces = things.flatMap((thing): (readonly [Id, PieceOfGround])[] => {
    const piece = pieceOf(thing, rounds);
    return piece ? [[thing.id, piece]] : [];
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
export function isOnIt(
  place: Vector,
  radius: number,
  { ground, place: { ground: middle } }: PieceOfGround,
): boolean {
  const way = times(1 / lengthOf(place), place);
  return lengthOf(minus(way, directionOf(middle))) * radius <= ground.across / 2;
}
