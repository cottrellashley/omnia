import { isEdgeOfMap, type Line, MAP, type Spot } from './map.ts';

/**
 * Lines of equal distance to the coast, as they are drawn along the shore on old maps. The distance is in kilometres.
 */
export function contour(inland: Float32Array, far: number): readonly Line[] {
  const { width, height } = MAP;
  const value = (x: number, y: number) => (inland[y * width + (x % width)] ?? 0) - far;
  const spots = new Map<string, Spot>();
  const next = new Map<string, string[]>();
  // Between two neighbours of the map the line passes where the distance would be met on a straight way.
  const crossing = (x: number, y: number, isDown: boolean): string | undefined => {
    const [a, b] = [value(x, y), isDown ? value(x, y + 1) : value(x + 1, y)];
    if (a < 0 === b < 0) return undefined;
    const key = `${x % width} ${y} ${isDown}`;
    const share = a / (a - b);
    const [u, v] = isDown ? [x, y + share] : [x + share, y];
    spots.set(key, [((u + 0.5) / width) * 360 - 180, 90 - ((v + 0.5) / height) * 180]);
    return key;
  };
  for (let y = 0; y + 1 < height; y += 1) {
    for (let x = 0; x < width - 1; x += 1) {
      const four = [
        crossing(x, y, false),
        crossing(x + 1, y, true),
        crossing(x, y + 1, false),
        crossing(x, y, true),
      ];
      const met = four.filter((key) => key !== undefined);
      for (let pair = 0; pair + 1 < met.length; pair += 2) {
        const [a, b] = [met[pair], met[pair + 1]] as [string, string];
        next.set(a, [...(next.get(a) ?? []), b]);
        next.set(b, [...(next.get(b) ?? []), a]);
      }
    }
  }
  const lines: Line[] = [];
  const isUsed = new Set<string>();
  // Open lines are followed from one of their ends, and closed ones from anywhere.
  const starts = [...next.keys()].sort((a, b) => (next.get(a)?.length ?? 0) - (next.get(b)?.length ?? 0));
  for (const start of starts) {
    if (isUsed.has(start)) continue;
    const line: Spot[] = [];
    let here: string | undefined = start;
    while (here !== undefined) {
      isUsed.add(here);
      line.push(spots.get(here) as Spot);
      here = next.get(here)?.find((key) => !isUsed.has(key));
    }
    if (line.length > 6) lines.push(line);
  }
  return lines;
}

/** The same line with every few spots drawn together into one, which also takes the steps of the map out of it. */
export function eased(line: Line, few: number): Line {
  const spots: Spot[] = [line[0] as Spot];
  for (let first = 0; first + few <= line.length; first += few) {
    const some = line.slice(first, first + few);
    spots.push([some.reduce((sum, [x]) => sum + x, 0) / few, some.reduce((sum, [, y]) => sum + y, 0) / few]);
  }
  spots.push(line[line.length - 1] as Spot);
  return spots;
}

/** A bend of a line: it starts and ends half-way to the neighbours of a spot, and leans toward the spot itself. */
export interface Bend {
  readonly from: Spot;
  readonly bend: Spot;
  readonly to: Spot;
  readonly nth: number;
}

/** Turns a line of spots into bends that go over into each other smoothly. */
export function bendsOf(line: Line, isClosed: boolean): readonly Bend[] {
  const bends: Bend[] = [];
  const count = line.length;
  const half = (a: Spot, b: Spot): Spot => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let nth = isClosed ? 0 : 1; nth < (isClosed ? count : count - 1); nth += 1) {
    const [before, bend, after] = [-1, 0, 1].map((step) => line[(nth + step + count) % count] as Spot) as [
      Spot,
      Spot,
      Spot,
    ];
    if (isEdgeOfMap(before, bend) || isEdgeOfMap(bend, after)) continue;
    if (Math.abs(before[0] - after[0]) > 90) continue;
    const from = !isClosed && nth === 1 ? before : half(before, bend);
    const to = !isClosed && nth === count - 2 ? after : half(bend, after);
    bends.push({ from, bend, to, nth });
  }
  if (!isClosed && count === 2) {
    const [from, to] = line as [Spot, Spot];
    bends.push({ from, bend: half(from, to), to, nth: 0 });
  }
  return bends;
}
