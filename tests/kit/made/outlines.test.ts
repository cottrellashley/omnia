import { describe, expect, test } from 'vitest';
import type { Offset } from '../../../contract/plane.ts';
import { areaOf, type Net, outlinesIn } from '../../../kit/templates/typical/outlines.ts';
import { randomWholes } from '../../random.ts';

/*
 * The outlines of a net, held against a slow and plain answer: for a place in one square, the numbers in the corners of that
 * square alone say whether it lies inside.
 */

const wholes = randomWholes(41n);
const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e9)) / 1e9;

/** A net of numbers that go up and down over so many squares, from the finest there can be to a few large hills. */
function netOf(across: number, wide: number): Net {
  const waves = Array.from({ length: 5 }, () => {
    const [x, y] = [random(-1, 1) / wide, random(-1, 1) / wide];
    return { x, y, at: random(0, 7), high: random(0.2, 1) };
  });
  const numbers = Float64Array.from({ length: across * across }, (_, at) => {
    const [x, y] = [at % across, Math.floor(at / across)];
    if (wide < 1) return random(-1, 1);
    return (
      0.15 + waves.reduce((sum, one) => sum + one.high * Math.sin(7 * (one.x * x + one.y * y) + one.at), 0)
    );
  });
  return { numbers, across };
}

const CORNERS: readonly Offset[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

/** Whether a place lies where the number is more than 0, by the four corners round it. */
function liesInside({ numbers, across }: Net, [x, y]: Offset): boolean {
  const [left, low] = [Math.floor(x), Math.floor(y)];
  const four = CORNERS.map(([right, up]) => numbers[(low + up) * across + left + right] as number);
  const isIn = four.map((number) => number > 0);
  const many = isIn.filter(Boolean).length;
  const place: Offset = [x - left, y - low];
  // The corner that stands alone is cut off by a line between the two places where the number is 0.
  const isCutOff = (corner: number) => {
    const [a, b, c] = [corner, corner + 1, corner + 3].map((at) => at % 4) as [number, number, number];
    const share = (to: number) => (four[a] as number) / ((four[a] as number) - (four[to] as number));
    const along = (to: number) => {
      const [[fromX, fromY], [toX, toY]] = [CORNERS[a], CORNERS[to]] as [Offset, Offset];
      return (place[0] - fromX) * (toX - fromX) + (place[1] - fromY) * (toY - fromY);
    };
    return along(b) / share(b) + along(c) / share(c) < 1;
  };
  if (many === 0) return false;
  if (many === 4) return true;
  if (many === 1) return isCutOff(isIn.indexOf(true));
  if (many === 3) return !isCutOff(isIn.indexOf(false));
  const first = isIn.indexOf(true);
  if (isIn[(first + 2) % 4]) {
    const hangTogether = four.reduce((sum, number) => sum + number, 0) > 0;
    const [one, other] = isIn[0] === hangTogether ? [1, 3] : [0, 2];
    const isAlone = isCutOff(one) || isCutOff(other);
    return hangTogether ? !isAlone : isAlone;
  }
  // Two beside each other: the line runs from one side to the one across from it.
  const isFirst = isIn[0] && isIn[3] ? 3 : first;
  const [a, b, c, d] = [0, 1, 2, 3].map((at) => (isFirst + at) % 4) as [number, number, number, number];
  const end = (from: number, to: number): Offset => {
    const share = (four[from] as number) / ((four[from] as number) - (four[to] as number));
    const [[fromX, fromY], [toX, toY]] = [CORNERS[from], CORNERS[to]] as [Offset, Offset];
    return [fromX + share * (toX - fromX), fromY + share * (toY - fromY)];
  };
  const [from, to] = [end(b, c), end(a, d)];
  return (to[0] - from[0]) * (place[1] - from[1]) - (to[1] - from[1]) * (place[0] - from[0]) > 0;
}

/** How often a line goes round a place, leftward. One that is cut open to its holes goes round none of those. */
function timesRound(line: readonly Offset[], [x, y]: Offset): number {
  let times = 0;
  let [fromX, fromY] = line.at(-1) as Offset;
  for (const [toX, toY] of line) {
    const isRight = (toX - fromX) * (y - fromY) - (x - fromX) * (toY - fromY) < 0;
    if (fromY <= y && toY > y && !isRight) times += 1;
    if (fromY > y && toY <= y && isRight) times -= 1;
    [fromX, fromY] = [toX, toY];
  }
  return times;
}

const NETS = [
  ['of chance', 12, 0],
  ['of small patches', 40, 4],
  ['of a few large ones', 67, 30],
] as const;

describe.for(NETS)('a net %s', ([, across, wide]) => {
  test('a place lies inside of just one outline where its number is more than 0, and else in none', () => {
    for (let round = 0; round < 40; round += 1) {
      const net = netOf(across, wide);
      const lines = outlinesIn(net);
      for (let many = 0; many < 200; many += 1) {
        const place: Offset = [random(0, across - 1), random(0, across - 1)];
        const times = lines.reduce((sum, { line }) => sum + timesRound(line, place), 0);
        expect(times, `at ${place} of net ${round}`).toBe(liesInside(net, place) ? 1 : 0);
      }
    }
  });

  test('every outline goes round something, leftward', () => {
    for (let round = 0; round < 40; round += 1) {
      for (const { line } of outlinesIn(netOf(across, wide))) expect(areaOf(line)).toBeGreaterThan(0);
    }
  });

  test('a side of an outline is a cut where the same goes on behind it, and beyond the net', () => {
    const count = { rim: 0, hole: 0, line: 0 };
    for (let round = 0; round < 40; round += 1) {
      const net = netOf(across, wide);
      for (const { line, cuts } of outlinesIn(net)) {
        expect(cuts).toHaveLength(line.length);
        for (const [at, [x, y]] of line.entries()) {
          const [toX, toY] = line[(at + 1) % line.length] as Offset;
          const long = Math.hypot(toX - x, toY - y);
          // What a line goes round lies to its left, so this is a place just beyond the middle of the side.
          const beyond: Offset = [
            (x + toX) / 2 + (1e-7 * (toY - y)) / long,
            (y + toY) / 2 - (1e-7 * (toX - x)) / long,
          ];
          const isOut = beyond.some((one) => one < 0 || one > across - 1);
          const goesOn = isOut || liesInside(net, beyond);
          expect(cuts[at], `from ${[x, y]} to ${[toX, toY]} of net ${round}`).toBe(goesOn);
          count[isOut ? 'rim' : goesOn ? 'hole' : 'line'] += 1;
        }
      }
    }
    // A cut goes to a hole and back.
    expect(count.hole % 2).toBe(0);
    expect(Math.min(count.rim / 20, count.hole, count.line / 20), JSON.stringify(count)).toBeGreaterThan(3);
  });
});

test('a net without any place above 0 has no outline, and one that lies above 0 all over has its rim', () => {
  const all = (number: number) => ({ across: 5, numbers: new Float64Array(25).fill(number) });
  expect(outlinesIn(all(-1))).toEqual([]);
  expect(outlinesIn(all(0))).toEqual([]);
  const [rim, ...others] = outlinesIn(all(2));
  expect(others).toEqual([]);
  expect(areaOf(rim?.line ?? [[0, 0]])).toBeCloseTo(16, 9);
  expect(rim?.cuts.every(Boolean)).toBe(true);
});

test('a ring with an island in it is one line round the ring, and one round the island', () => {
  const across = 21;
  const numbers = Float64Array.from({ length: across * across }, (_, at) => {
    const away = Math.hypot((at % across) - 10, Math.floor(at / across) - 10);
    return Math.max(3 - away, 1.5 - Math.abs(away - 7));
  });
  const lines = outlinesIn({ numbers, across });
  expect(lines).toHaveLength(2);
  const areas = lines.map(({ line }) => areaOf(line)).sort((one, other) => one - other);
  expect(areas[0]).toBeGreaterThan(0.9 * Math.PI * 9);
  expect(areas[0]).toBeLessThan(Math.PI * 9);
  const ring = Math.PI * (8.5 ** 2 - 5.5 ** 2);
  expect(Math.abs((areas[1] as number) / ring - 1)).toBeLessThan(0.03);
});
