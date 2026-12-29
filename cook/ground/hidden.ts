import type { Facing } from '../../contract/tilt.ts';
import type { Corner, Face } from '../../kit/templates/building/solid.ts';
import { A_SPECK, areaOf, cut, lineRound, minus, NOTHING, type Piece, type Sum, without } from './sheets.ts';
import {
  fallOf,
  finderOf,
  type Hider,
  hiderOf,
  outlasts,
  type Reach,
  type Sight,
  type Standing,
  sightOf,
} from './standing.ts';

/*
 * What the one angle never sees.
 *
 * A face that is turned away from the eye is never seen. Of any other, the piece of the sheet that it falls on is taken,
 * and out of that whatever falls behind each body that stands between it and the eye. If nothing is left, it is hidden.
 */

/** Anything narrower than this, in metres, counts as hidden. In the closest view of the ground it is a seventh of a pixel. */
export const NARROW = 0.01;

/** How far a body has to go on toward the eye before it hides a place. Without this, each wall would hide itself. */
const BEFORE = 0.01;

/** The side of a square of the grid that finds what may stand in the way, in metres. A house or two fit into one. */
const CELL = 24;

/**
 * For each of some buildings, and for each of its faces in their order: 1 where the eye sees any of it, and otherwise 0.
 * `own` says which of all that stands is asked about. The others only hide, so whoever leaves one of them out that could
 * stand in the way gets another answer.
 *
 * A building hides another only when both have fixed heights and it stands for the whole of the other's life.
 * A lower building can show a roof hidden at full height, or let the wall behind it show through.
 */
export function seenFrom(
  facing: Facing,
  all: readonly Standing[],
  own: readonly number[] = [...all.keys()],
): Uint8Array[] {
  const sight = sightOf(facing);
  const hiders = all.flatMap((standing, of) =>
    standing.bodies.map((body) => hiderOf(sight, standing, of, body)),
  );
  const { near } = finderOf(
    hiders.map(({ box }) => box),
    CELL,
  );
  return own.map((of) => {
    const standing = all[of] as Standing;
    // Behind its own rim lies its roof, so nothing of the building itself is hidden as if the rim were the roof.
    const itself = standing.bodies.map((body) => hiderOf(sight, standing, of, body, standing.rim));
    const isBefore = (hider: Hider) => {
      const other = all[hider.of] as Standing;
      return hider.of !== of && !other.changesHeight && outlasts(other, standing);
    };
    return Uint8Array.from(standing.faces, (face) => {
      const fallen = fallenOf(sight, standing.at, face);
      if (!fallen) return 0;
      if (standing.changesHeight) return 1;
      const others = near(fallen.box).map((at) => hiders[at] as Hider);
      return isFree(fallen, [...itself, ...others.filter(isBefore)]) ? 1 : 0;
    });
  });
}

/** A face as it falls onto the sheet. */
interface Fallen {
  readonly piece: Piece;
  readonly box: Reach;
  /** How high the face lies over a place of the sheet. */
  readonly height: Sum;
  readonly lowest: number;
}

/** Where a face falls on the sheet, or nothing where it is turned away from the eye or seen along its edge. */
function fallenOf(sight: Sight, at: Corner, { corners }: Face): Fallen | undefined {
  const raised = corners.map(([east, north, up]): Corner => [at[0] + east, at[1] + north, at[2] + up]);
  const places = raised.map((corner) => fallOf(sight, corner));
  const piece = places.flat();
  const area = areaOf(piece);
  // Leftward as seen from outside is leftward on the sheet too, for as long as the outside is what the eye sees.
  if (area <= A_SPECK || isNarrow(area, piece)) return undefined;
  const height = heightOver(places, raised);
  if (!height) return undefined;
  const [rights, aheads] = [places.map(([right]) => right), places.map(([, ahead]) => ahead)];
  return {
    piece,
    height,
    box: [Math.min(...rights), Math.max(...rights), Math.min(...aheads), Math.max(...aheads)],
    lowest: Math.min(...raised.map(([, , up]) => up)),
  };
}

/** The sum that gives the height of a flat face over each place that it falls on, from the largest triangle in it. */
function heightOver(
  places: readonly (readonly [number, number])[],
  raised: readonly Corner[],
): Sum | undefined {
  const [[x, y], up] = [places[0] as readonly [number, number], (raised[0] as Corner)[2]];
  let best: { readonly twice: number; readonly sum: Sum } | undefined;
  for (let at = 1; at + 1 < places.length; at += 1) {
    const [[aX, aY], [bX, bY]] = [places[at], places[at + 1]] as [[number, number], [number, number]];
    const [aUp, bUp] = [(raised[at] as Corner)[2] - up, (raised[at + 1] as Corner)[2] - up];
    const twice = (aX - x) * (bY - y) - (bX - x) * (aY - y);
    if (best && twice <= best.twice) continue;
    const right = (aUp * (bY - y) - bUp * (aY - y)) / twice;
    const ahead = (bUp * (aX - x) - aUp * (bX - x)) / twice;
    best = { twice, sum: [right, ahead, up - right * x - ahead * y] };
  }
  return best?.sum;
}

/** Whether anything that a picture could show is left of a face behind all that may stand before it. */
function isFree({ piece, height, lowest }: Fallen, hiders: readonly Hider[]): boolean {
  const covered = hiders
    .filter(({ highest }) => highest > lowest + BEFORE)
    .map((hider) => behind(piece, height, hider))
    .filter((covered) => covered.length > 0)
    .map((covered) => ({ covered, area: areaOf(covered) }))
    .filter(({ area }) => area > A_SPECK)
    // What hides most goes first, because then little is left to be cut up.
    .sort((a, b) => b.area - a.area);
  let left: readonly Piece[] = [piece];
  for (const { covered: taken } of covered) {
    left = left.flatMap((piece) => without(piece, taken));
    if (left.length === 0) return false;
  }
  const areas = left.map(areaOf);
  if (left.some((piece, at) => !isNarrow(areas[at] as number, piece))) return true;
  // Many narrow pieces side by side make up a wide one.
  return areas.reduce((sum, area) => sum + area, 0) > (NARROW * lineRound(piece)) / 2;
}

/** A long piece is about as wide as its area, shared out over half of the line round it. */
function isNarrow(area: number, piece: Piece): boolean {
  return area < (NARROW * lineRound(piece)) / 2;
}

/** The piece of a fallen face that lies behind a body: there the line of sight comes out of the body nearer to the eye. */
function behind(piece: Piece, height: Sum, { meets, leaves }: Hider): Piece {
  let rest = piece;
  for (const leave of leaves) {
    const [right, ahead, more] = minus(leave, height);
    rest = cut(rest, [right, ahead, more - BEFORE]);
    if (rest.length === 0) return NOTHING;
  }
  for (const meet of meets) {
    rest = cut(rest, meet);
    if (rest.length === 0) return NOTHING;
  }
  return rest;
}
