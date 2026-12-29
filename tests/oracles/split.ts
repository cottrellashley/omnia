/*
 * A ground that is split into plates, worked out plate by plate. It looks at every plate round a place, in ordinary numbers,
 * so it is slow, and easy to see to be right.
 */

type Pair = readonly [number, number];

/** So many plates lie on a print, along each side of it, before they come again. */
const AGAIN = 16;

/** The plate that a place lies in. All lengths are in lengths of a plate. */
export interface PlateThere {
  /** How far it is to the closest edge, and which way. */
  readonly edge: number;
  readonly way: Pair;
  /** Which way the middle of the plate lies, and how far. */
  readonly middle: Pair;
  /** The numbers that this plate has by chance, and the one beyond that edge. */
  readonly own: number;
  readonly next: number;
  /** How much further the next closest edge is. */
  readonly spare: number;
  /** How far it is from the middle of the plate to its closest edge. */
  readonly room: number;
}

export function plateAt([x, y]: Pair): PlateThere {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const near = Array.from({ length: 81 }, (_, nth) => {
    const [across, up] = [column + (nth % 9) - 4, row + Math.floor(nth / 9) - 4];
    const [right, high, own] = thrownFor(across, up);
    return { way: [across + 0.12 + 0.76 * right - x, up + 0.12 + 0.76 * high - y] as Pair, own };
  }).toSorted((one, other) => Math.hypot(...one.way) - Math.hypot(...other.way));
  const [mine, ...others] = near as [(typeof near)[0], ...typeof near];
  const edges = others
    .map(({ way, own }) => {
      const apart = [way[0] - mine.way[0], way[1] - mine.way[1]] as const;
      const long = Math.hypot(...apart);
      const to: Pair = [apart[0] / long, apart[1] / long];
      // Halfway between the two middles.
      const far = ((mine.way[0] + way[0]) / 2) * to[0] + ((mine.way[1] + way[1]) / 2) * to[1];
      return { far, to, own };
    })
    .toSorted((one, other) => one.far - other.far);
  const [closest, second] = edges as [(typeof edges)[0], (typeof edges)[0]];
  const room = Math.min(
    ...others.map(({ way }) => Math.hypot(way[0] - mine.way[0], way[1] - mine.way[1]) / 2),
  );
  return {
    room,
    edge: closest.far,
    way: closest.to,
    middle: mine.way,
    own: mine.own,
    next: closest.own,
    spare: second.far - closest.far,
  };
}

/** Three numbers from 0 to 1 for one square of the grid. The kit mixes them in whole numbers of 32 bits. */
function thrownFor(column: number, row: number): readonly [number, number, number] {
  const within = (cell: number) => ((cell % AGAIN) + AGAIN) % AGAIN;
  const times = (one: number, other: number) => Math.imul(one, other) >>> 0;
  const plus = (one: number, other: number) => (one + other) >>> 0;
  let [x, y, z] = [within(column), within(row), 7].map((one) => plus(times(one, 1664525), 1013904223)) as [
    number,
    number,
    number,
  ];
  const mix = () => {
    x = plus(x, times(y, z));
    y = plus(y, times(z, x));
    z = plus(z, times(x, y));
  };
  mix();
  [x, y, z] = [(x ^ (x >>> 16)) >>> 0, (y ^ (y >>> 16)) >>> 0, (z ^ (z >>> 16)) >>> 0];
  mix();
  return [(x >>> 8) / 2 ** 24, (y >>> 8) / 2 ** 24, (z >>> 8) / 2 ** 24];
}
