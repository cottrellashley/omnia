import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { between, type Line } from './lines.ts';

/*
 * No bound of old land runs straight. So all places of it are pushed aside by soft hills of chance, by some tens of metres.
 * Two pieces that share a bound share its bends, because the push goes by the place alone.
 */

/** How long the bends are, and by how much they push a place at most, in metres. */
const BENDS = [
  { long: 1_500, by: 95 },
  { long: 430, by: 20 },
] as const;

/** Where a place lies once the land is bent. `much` says by how much of the full bends. */
export function bent([x, y]: Offset, seed: number, much: number): Offset {
  let [u, v] = [x, y];
  for (const [nth, { long, by }] of BENDS.entries()) {
    u += much * by * softAt(x / long, y / long, seedIn(seed, 2 * nth));
    v += much * by * softAt(x / long, y / long, seedIn(seed, 2 * nth + 1));
  }
  return [u, v];
}

/** No place is pushed further than this, in metres. */
export const FURTHEST_BENT = BENDS.reduce((sum, { by }) => sum + by, 0);

/** Soft hills from -1 to 1, one unit across. */
function softAt(x: number, y: number, seed: number): number {
  const [left, low] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [softly(x - left), softly(y - low)];
  const at = (column: number, row: number) => 2 * thrown(seedIn(seed, left + column), low + row) - 1;
  const below = at(0, 0) + u * (at(1, 0) - at(0, 0));
  const above = at(0, 1) + u * (at(1, 1) - at(0, 1));
  return below + v * (above - below);
}

function softly(share: number): number {
  return share * share * (3 - 2 * share);
}

/** A line with so many corners between its own that no side is longer than some metres, each bent. */
export function bentLine(line: Line, seed: number, much: number, longest: number, isClosed = true): Line {
  const all: Offset[] = [];
  const sides = isClosed ? line.length : line.length - 1;
  for (let at = 0; at < sides; at += 1) {
    const [here, next] = [line[at] as Offset, line[(at + 1) % line.length] as Offset];
    const [dx, dy] = [next[0] - here[0], next[1] - here[1]];
    const many = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / longest));
    for (let nth = 0; nth < many; nth += 1) all.push(bent(between(here, next, nth / many), seed, much));
  }
  if (!isClosed) all.push(bent(line.at(-1) as Offset, seed, much));
  return all;
}

/** Where a place would lie if the land were not bent. */
export function straightened([x, y]: Offset, seed: number, much: number): Offset {
  let straight: Offset = [x, y];
  // The bends are so soft that each time leaves a tenth of what was still missing.
  for (let time = 0; time < 4; time += 1) {
    const [u, v] = bent(straight, seed, much);
    straight = [straight[0] + x - u, straight[1] + y - v];
  }
  return straight;
}
