import { dot } from '../directions.ts';
import { type Heights, heightAt } from '../ground.ts';
import { degreesOf, type Offset, offsetOf, wayTo } from '../plane.ts';
import type { Direction } from '../tiles.ts';
import { awayFromEye } from '../tilt.ts';
import { areThereTogether, inTenths, type Laid, NEAR, piecesLaid } from './laid.ts';
import type { Faults, Records } from './records.ts';

/*
 * Pieces of ground that lie over each other.
 *
 * They may. A piece is round, so wherever several of them cover a wide ground without a gap, each reaches over the next.
 * But then they have to be one ground, looked at in one way. The cook leaves out every side that the heading of a piece
 * never shows. So where two headings meet in a picture, walls are missing from one of the two pieces.
 */

/** Two pieces that share ground at some date look the same way, and lie equally high there. */
export function* agreeWhereTheyMeet(records: Records): Faults {
  const pieces = piecesLaid(records);
  for (const [at, piece] of pieces.entries()) {
    for (const other of pieces.slice(0, at)) {
      const apart = shared(piece, other);
      if (!apart) continue;
      const [path, said] = twoHeadings(piece, other) ?? twoHeights(piece, other, apart) ?? [];
      if (path === undefined || said === undefined) continue;
      yield piece.held.wrong([path], said);
      break;
    }
  }
}

/** Where the middle of another piece lies on the sheet of this one, if the two share ground at some date. */
function shared(piece: Laid, other: Laid): Offset | undefined {
  if (piece.body !== other.body || piece.plate !== other.plate) return undefined;
  const { compass, radius } = piece;
  if (dot(compass.up, other.compass.up) <= 0) return undefined;
  const apart = offsetOf(compass, other.compass.up, radius);
  // Each reaches to the angle that has this tangent. The two angles together have the one that follows from both.
  const [one, two] = [reachOf(piece) / radius, reachOf(other) / radius];
  if (lengthOf(apart) / radius >= (one + two) / (1 - one * two)) return undefined;
  return areThereTogether(piece.life, other.life) ? apart : undefined;
}

type Told = readonly [path: string, said: string];

/**
 * Two headings that differ by no more than this many degrees count as one. Of all the walls in sight, no more than 1 in
 * 500 is then missing, and only such as are seen from nearly their end. Ground that is wide needs it: north is not the
 * same way in two places, so no two pieces there can look the same way to the last digit.
 */
export const SAME_WAY = 5;

function twoHeadings(piece: Laid, other: Laid): Told | undefined {
  const [own, theirs] = [piece.held.value.heading, other.held.value.heading];
  const wanted = headingAt(piece, other);
  const off = Math.abs(own - wanted) % 360;
  if (Math.min(off, 360 - off) <= SAME_WAY) return undefined;
  const heading = inTenths(wanted) % 360;
  const north =
    heading === theirs ? '' : ` Counted from the north of this piece, that is a heading of ${heading}.`;
  return [
    'heading',
    `This lies over the ground of ${called(other)}, and the two look different ways: this has the heading ${own}, and that one ${theirs}.${north} A piece shows only the walls that its own heading sees, so in a picture of both some would be missing. Give this "heading: ${heading}", or move the two apart.`,
  ];
}

/**
 * The heading of another piece, as this one would have to give it to look the same way. Each counts from the north of its
 * own middle. The way is taken along the shortest line from the one middle to the other, without a turn.
 */
function headingAt({ compass }: Laid, { compass: from, held }: Laid): number {
  const [e, n] = awayFromEye(held.value.heading);
  const way = (axis: 0 | 1 | 2) => e * from.east[axis] + n * from.north[axis];
  const ahead: Direction = [way(0), way(1), way(2)];
  const over = dot(ahead, compass.up) / (1 + dot(from.up, compass.up));
  const brought = (axis: 0 | 1 | 2) => ahead[axis] - over * (from.up[axis] + compass.up[axis]);
  const here: Direction = [brought(0), brought(1), brought(2)];
  const degrees = degreesOf(dot(here, compass.east), dot(here, compass.north));
  return degrees < 0 ? degrees + 360 : degrees;
}

/** The ground that two pieces share is looked at in so many places, along the line between their middles and across it. */
const LOOKS = 16;

/** Tells of the place where two pieces that share ground lie the furthest from one height. */
function twoHeights(piece: Laid, other: Laid, apart: Offset): Told | undefined {
  const far = lengthOf(apart);
  const [east, north] = far > 0 ? [apart[0] / far, apart[1] / far] : [1, 0];
  const [reach, theirs] = [reachOf(piece), reachOf(other)];
  const [from, to] = [Math.max(0 - reach, far - theirs), Math.min(reach, far + theirs)];
  let worst = { off: 0, said: '' };
  for (let step = 0; step <= LOOKS; step += 1) {
    const along = from + (step / LOOKS) * (to - from);
    const half = (reach: number, along: number) => Math.sqrt(Math.max(0, reach * reach - along * along));
    const wide = Math.min(half(reach, along), half(theirs, along - far));
    for (let look = 0 - LOOKS / 2; look <= LOOKS / 2; look += 1) {
      const aside = (2 * look * wide) / LOOKS;
      const at: Offset = [along * east - aside * north, along * north + aside * east];
      const there = offsetOf(other.compass, wayTo(piece.compass, at, piece.radius), other.radius);
      const [mine, its] = [givenAt(piece, at), givenAt(other, there)];
      const off = Math.abs(mine.height - its.height) - Math.max(mine.slack, its.slack);
      if (off <= Math.max(NEAR, worst.off)) continue;
      const said = `This lies over the ground of ${called(other)}, and the two give different heights: ${inWords(at)} of its middle, this lies at ${inTenths(mine.height)} m, and that one at ${inTenths(its.height)} m. Give both the same heights where they meet, or move them apart.`;
      worst = { off, said };
    }
  }
  return worst.off > 0 ? ['heights', worst.said] : undefined;
}

/**
 * The height that a recipe gives at a place, and how far that may be off. Two grids of one hill hold it at other places,
 * so between their heights the one passes a top that the other has. A quarter of what lies between the highest and the
 * lowest of the 16 heights round a place is more than that comes to.
 */
function givenAt({ held, ofThing }: Laid, at: Offset): { readonly height: number; readonly slack: number } {
  const { heights } = held.value;
  if (!heights) return { height: ofThing, slack: 0 };
  return { height: heightAt(heights, at), slack: rangeRound(heights, at) / 4 };
}

function rangeRound({ apart, rows }: Heights, [east, north]: Offset): number {
  const lastColumn = (rows[0]?.length ?? 1) - 1;
  const [row, column] = [(rows.length - 1) / 2 - north / apart, lastColumn / 2 + east / apart];
  const round = fourRound(row, rows.length - 1).flatMap((row) => {
    return fourRound(column, lastColumn).map((column) => rows[row]?.[column] ?? 0);
  });
  return Math.max(...round) - Math.min(...round);
}

function fourRound(place: number, last: number): number[] {
  return [-1, 0, 1, 2].map((step) => Math.min(last, Math.max(0, Math.floor(place) + step)));
}

/** A place on a sheet, as an author would look for it: 15 m to the east and 13 m to the south. */
function inWords([east, north]: Offset): string {
  const [aside, ahead] = [Math.round(east), Math.round(north)];
  return `${Math.abs(aside)} m to the ${aside < 0 ? 'west' : 'east'} and ${Math.abs(ahead)} m to the ${ahead < 0 ? 'south' : 'north'}`;
}

function called({ held }: Laid): string {
  const { path, line } = held.wrong([], '');
  return `"${held.value.of}" in ${path}:${line}`;
}

function reachOf({ held }: Laid): number {
  return held.value.across / 2;
}

function lengthOf([east, north]: Offset): number {
  return Math.sqrt(east * east + north * north);
}
