import type { Offset } from '../../contract/plane.ts';

/*
 * A ring cut into triangles in the plainest way: for every corner that goes, all others are asked anew whether they could.
 * It is slow and says exactly what is meant.
 */

type Triangle = readonly [Offset, Offset, Offset];

export function trianglesOf(ring: readonly Offset[]): (readonly Offset[])[] {
  let left = [...ring];
  const triangles: (readonly Offset[])[] = [];
  while (left.length > 3) {
    const corners = left.map((corner, at): Triangle => {
      return [left.at(at - 1) as Offset, corner, left[(at + 1) % left.length] as Offset];
    });
    const canGo = corners.map((triangle) => twice(...triangle) > 0 && !left.some((at) => isIn(at, triangle)));
    const [wastes, sizes] = [corners.map(wasteOf), corners.map((triangle) => Math.abs(twice(...triangle)))];
    const least = Math.min(...wastes.filter((_, at) => canGo[at]));
    // The first of those that leave the shortest line, or else the smallest of all.
    const goes = canGo.includes(true)
      ? corners.findIndex((_, at) => canGo[at] && wastes[at] === least)
      : sizes.indexOf(Math.min(...sizes));
    triangles.push(corners[goes] as Triangle);
    left = left.filter((_, at) => at !== goes);
  }
  return [...triangles, left];
}

function twice([aX, aY]: Offset, [bX, bY]: Offset, [cX, cY]: Offset): number {
  return (bX - aX) * (cY - aY) - (cX - aX) * (bY - aY);
}

function wasteOf([before, , after]: Triangle): number {
  return (after[0] - before[0]) ** 2 + (after[1] - before[1]) ** 2;
}

function isIn(place: Offset, [a, b, c]: Triangle): boolean {
  if ([a, b, c].some((corner) => corner[0] === place[0] && corner[1] === place[1])) return false;
  return twice(a, b, place) >= 0 && twice(b, c, place) >= 0 && twice(c, a, place) >= 0;
}
