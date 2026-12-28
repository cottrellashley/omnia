import type { Offset } from '../../contract/plane.ts';
import type { Corner, Face } from '../../kit/templates/building/solid.ts';
import { finderOf, outlasts, placeOf, type Standing, type Upright } from './standing.ts';

/*
 * Which walls a neighbour stands against. Nobody builds a window there, so such a wall is bare, also where it rises over
 * the neighbour. All of these numbers are proposals.
 */

/** How far off a neighbour still stands against a wall, in metres. */
const CLOSE = 1;
/** Along this share of a wall something has to stand against it. */
const MOST = 0.6;
/** So many metres of a wall have to be covered in height, or half of a wall that is lower than two times this. */
const COVERED = 4;
/** A wall that is higher than this, in metres, keeps its windows. A tower looks out over whatever stands at its foot. */
const TOWER = 48;
/** The side of a square of the grid that finds the neighbours, in metres. */
const CELL = 24;

/** For each of some buildings, and for each of its sides in their order: 1 for a wall that a neighbour stands against. */
export function standsAgainst(
  all: readonly Standing[],
  own: readonly number[] = [...all.keys()],
): Uint8Array[] {
  const { near } = finderOf(all.map(placeOf), CELL);
  const known = new Map<Standing, readonly Beside[]>();
  const bodiesOf = (standing: Standing): readonly Beside[] => {
    const found = known.get(standing) ?? besideWith(standing);
    known.set(standing, found);
    return found;
  };
  return own.map((of) => {
    const standing = all[of] as Standing;
    const [left, right, low, high] = placeOf(standing);
    const beside = near([left - CLOSE, right + CLOSE, low - CLOSE, high + CLOSE])
      .filter((at) => at !== of && outlasts(all[at] as Standing, standing))
      .flatMap((at) => bodiesOf(all[at] as Standing));
    return Uint8Array.from(standing.faces, (face) => (isCovered(standing, face, beside) ? 1 : 0));
  });
}

/** A part of a neighbour, and from which height up to which it is there all over its plan. */
interface Beside {
  readonly body: Upright;
  readonly at: Corner;
  readonly from: number;
  readonly to: number;
}

function besideWith({ at, bodies }: Standing): Beside[] {
  return bodies.map((body) => {
    return { body, at, from: at[2] + Math.max(0, body.from), to: at[2] + lowestOver(body) };
  });
}

function isCovered({ at }: Standing, { sort, corners }: Face, beside: readonly Beside[]): boolean {
  if (sort !== 'wall' && sort !== 'bare wall') return false;
  const [from, to] = [corners[0], corners[1]] as readonly [Corner, Corner];
  const [east, north] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.sqrt(east * east + north * north);
  const [foot, top] = [Math.max(0, from[2]), Math.max(...corners.map(([, , up]) => up))];
  if (long === 0 || top - foot > TOWER) return false;
  const least = Math.min(COVERED, (top - foot) / 2);
  // A line beside the wall, as long as it is and just outside of it.
  const start: Offset = [at[0] + from[0] + (CLOSE * north) / long, at[1] + from[1] - (CLOSE * east) / long];
  const shares: Share[] = [];
  for (const { body, at: its, from, to } of beside) {
    if (Math.min(at[2] + top, to) - Math.max(at[2] + foot, from) < least) continue;
    const share = shareWithin(body, its, start, [east, north]);
    if (share) shares.push(share);
  }
  return lengthOf(shares) >= MOST;
}

/** How high a body reaches at least, all over its plan. */
function lowestOver({ plan, tops }: Upright): number {
  return Math.min(
    ...plan.flatMap(([east, north]) => {
      return tops.map(([height, eastward, northward]) => height + eastward * east + northward * north);
    }),
  );
}

type Share = readonly [from: number, to: number];

/** From where to where a line lies in a body, in shares of the line. */
function shareWithin({ plan }: Upright, at: Corner, start: Offset, way: Offset): Share | undefined {
  let [enters, leaves] = [0, 1];
  for (const [place, corner] of plan.entries()) {
    const before = plan.at(place - 1) as Offset;
    const [right, ahead] = [before[1] - corner[1], corner[0] - before[0]];
    const inside = right * (start[0] - at[0] - before[0]) + ahead * (start[1] - at[1] - before[1]);
    const change = right * way[0] + ahead * way[1];
    if (change > 0) enters = Math.max(enters, (0 - inside) / change);
    else if (change < 0) leaves = Math.min(leaves, (0 - inside) / change);
    else if (inside < 0) return undefined;
  }
  return enters < leaves ? [enters, leaves] : undefined;
}

/** How much of a line is covered, where some of what covers it may lie over some of the rest. */
function lengthOf(shares: readonly Share[]): number {
  let [length, reached] = [0, 0];
  for (const [from, to] of [...shares].sort((a, b) => a[0] - b[0])) {
    length += Math.max(0, to - Math.max(from, reached));
    reached = Math.max(reached, to);
  }
  return length;
}
