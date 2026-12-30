import { directionOf } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { GroundOutside, Outside } from '../../contract/outside.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { clearance } from '../../contract/reserves.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { RestsOn } from '../plan/plan.ts';
import type { BallSeen } from './globe.ts';
import { heightsDrawn, type PieceOfGround, pieceOf } from './land.ts';
import { axesOfPlate, seenAxes } from './layers.ts';
import { madeGroundsOn } from './made-ground.ts';
import type { Rounds } from './rounds.ts';
import { inShares } from './shares.ts';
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
 *
 * It is the land as this very picture draws it. So the middle lies on what is seen, and rests on no page that the picture
 * does not ask for anyway.
 */
export function landThere(
  known: Known,
  view: View,
  window: Window,
  ways: readonly [Along, ...Along[]],
): LandThere {
  const [{ stand }] = ways;
  const { frame, ground: front, perspective, rounds, width } = stand;
  const risen = risenAt(width);
  const at = front && seenIn(stand, front.depth);
  if (frame !== 'ground' || !front || !at || perspective > 0 || risen === 0) return AS_TOLD;
  const radius = front.ball.radius;
  const ball: BallSeen = {
    outside: front.body,
    axes: seenAxes(front.axes),
    at: inShares(at, width),
    radius: radius / width,
    perspective,
    wide: 1,
    metre: 1 / width,
    gone: 1,
    pictured: 0,
  };
  const described = piecesOn(known, front.body, ways, rounds).map((piece) => ({ ball, ...piece }));
  const made = madeGroundsOn(known, view, window, [ball], described);
  const grounds = [...described, ...made.grounds];
  const found = grounds.flatMap((piece) => {
    const axes = axesOfPlate(piece.place.plate ?? NO_PLATE, front.body, ball.axes, view.date);
    const line = lineIn({ axes, at }, 1);
    const [from, to] = reachOf(line, radius, piece.ground, risen * piece.there);
    // From so far off nothing that this ground has would move the middle.
    if (from === undefined || to === undefined || isWide(width, from, to)) return [];
    const heights = heightsDrawn(known, view, window, piece, grounds);
    if (!heights) return [];
    const nearer = toTheGround(line, radius, piece.ground, heights.over, risen * piece.there);
    if (nearer === undefined) return [];
    const place = onLine(line, nearer);
    const isKnown = isOnIt(place, radius, piece) && heights.over(place) !== undefined;
    return isKnown ? [{ nearer, restsOn: heights.read() }] : [];
  });
  if (found.length === 0) return AS_TOLD;
  // Where two pieces lie there, one hides the other.
  const nearest = Math.max(...found.map(({ nearer }) => nearer));
  return {
    nearer: nearest * goneOver(Math.abs(nearest), width),
    restsOn: {
      directory: found.flatMap(({ restsOn }) => restsOn.directory),
      pages: [...new Set(found.flatMap(({ restsOn }) => restsOn.pages))],
    },
  };
}

/** Whether a picture is so wide that its middle stays, wherever between two places on the line of sight the land lies. */
function isWide(width: number, from: number, to: number): boolean {
  return width >= LEAVES.fromTimes * Math.max(Math.abs(from), Math.abs(to));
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
    const piece = pieceOf(known, thing, rounds);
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
  ground: GroundOutside,
  over: (place: Vector) => number | undefined,
  risen = 1,
): number | undefined {
  const [from, to] = reachOf(line, radius, ground, risen);
  if (from === undefined || to === undefined) return undefined;
  if (!ground.heights) return from;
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

/** Between which places a line goes from over the highest land of a ground to under the lowest, before the middle. */
function reachOf(
  line: SightLine,
  radius: number,
  { heights }: GroundOutside,
  risen: number,
): readonly [number | undefined, number | undefined] {
  const { lowest, highest } = heights ?? { lowest: 0, highest: 0 };
  return [outOfBall(line, radius + risen * highest), outOfBall(line, radius + risen * lowest)];
}

/** Whether a place lies on a piece of ground, which is round. */
export function isOnIt(
  place: Vector,
  radius: number,
  { ground, place: { ground: middle }, made }: PieceOfGround,
): boolean {
  const way = times(1 / lengthOf(place), place);
  if (made?.reserves?.some((r) => !r.strip && clearance(r, way, radius) <= 0)) return false;
  return lengthOf(minus(way, directionOf(middle))) * radius <= ground.across / 2;
}
