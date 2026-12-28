import type { Point } from './places.ts';
import type { Ball, Disc, Spread, SpreadRound } from './spreads.ts';

/*
 * The law by which a spread fills space.
 *
 * Three numbers from 0 to 1 lead to a place. Equal steps in each of them hold equally much, however closely it lies
 * there. So the space of the three numbers can be cut into boxes that all hold as much, and what lies in one box can be
 * laid out without knowing of any other.
 *
 * Every length here is a share of the radius of the spread, so a law holds at any size of the thing.
 */
export type Law = BallLaw | DiscLaw | WebLaw;

/**
 * A ball holds within the distance r, with c for its core and v for r (1 + c) / (r + c), the share 1 - (1 - v²)². So it is
 * fullest in the middle, and thins out to nothing at its edge.
 */
export interface BallLaw {
  readonly sort: 'ball';
  /** 0 where the ball is filled evenly, as far as a sharp edge. */
  readonly core: number;
}

/**
 * A disc without a hole holds within the distance r, with s for r² and c for core², the share s ((1 + c)² / (s + c) - c).
 * So it is fullest in the middle, and thins out to nothing at its edge. Across the plane the share goes with
 * z / √(z² + high²).
 */
export interface DiscLaw {
  readonly sort: 'disc';
  readonly hole: number;
  /** 0 where the disc is covered evenly, as far as a sharp edge. */
  readonly core: number;
  readonly high: number;
}

export interface WebLaw {
  readonly sort: 'web';
  readonly voids: number;
}

/** Three numbers from 0 to 1. For a ball and a disc they go outward, round and across. For a web, along its axes. */
export type Numbers = readonly [out: number, round: number, across: number];

/**
 * What the three numbers stand for. In a ball: the distance from the middle, the share of a round, and the sine of the
 * latitude. In a disc: the distance from its axis, the share of a round, and the height. In a web: x, y and z.
 */
export type Measures = readonly [number, number, number];

/** A disc is cut off so many times `high` above and below its plane. Beyond that lies one part in 200. */
export const HIGHEST = 10;
const HALFWAY_UP = HIGHEST / Math.sqrt(HIGHEST * HIGHEST + 1);

export function lawOf(spread: SpreadRound): BallLaw | DiscLaw;
export function lawOf(spread: Spread): Law;
export function lawOf(spread: Spread): Law {
  if ('ball' in spread) return { sort: 'ball', core: coreOfBall(spread.ball) };
  if ('disc' in spread) return lawOfDisc(spread.disc);
  return { sort: 'web', voids: spread.web.voids / spread.web.radius };
}

/** What v of a ball comes to where half of it lies nearer to the middle. */
const HALF_OF_BALL = Math.sqrt(1 - Math.sqrt(1 / 2));

function coreOfBall({ radius, half }: Ball): number {
  if (half === undefined) return 0;
  const middle = half / radius;
  return (middle * (1 - HALF_OF_BALL)) / (HALF_OF_BALL - middle);
}

function lawOfDisc({ radius, hole = 0, half, thick }: Disc): DiscLaw {
  const high = (thick / radius) * Math.sqrt((2 / HALFWAY_UP) ** 2 - 1);
  const inner = hole / radius;
  return { sort: 'disc', hole: inner, core: half ? coreOfDisc(inner, half / radius) : 0, high };
}

/** Halves what is left to search until nothing smaller can be told apart: the wider the core, the further out half lies. */
function coreOfDisc(hole: number, half: number): number {
  const [i, h] = [hole * hole, half * half];
  if (i === 0) return Math.sqrt(h / (1 - 4 * h + 2 * h * h));
  let [low, high] = [-60, 60];
  for (let step = 0; step < 60; step += 1) {
    const middle = (low + high) / 2;
    const fall = 2 ** middle;
    if (2 * within(fall, h) > 1 + within(fall, i)) low = middle;
    else high = middle;
  }
  return 2 ** (low / 2);
}

/** The share of a whole disc within a distance, by its square and that of the core. */
function within(fall: number, square: number): number {
  return square * ((1 + fall) ** 2 / (square + fall) - fall);
}

/** What one of the three numbers stands for. */
export function measured(law: Law, which: 0 | 1 | 2, number: number): number {
  switch (law.sort) {
    case 'ball':
      if (which === 0) return outInBall(law, number);
      return which === 1 ? number : 2 * number - 1;
    case 'disc':
      if (which === 0) return outInDisc(law, number);
      return which === 1 ? number : heightInDisc(law, number);
    default:
      return 2 * number - 1;
  }
}

function outInBall({ core }: BallLaw, number: number): number {
  if (core === 0) return Math.cbrt(number);
  const v = Math.sqrt(number / (1 + Math.sqrt(1 - number)));
  return (core * v) / (1 + core - v);
}

function outInDisc({ hole, core }: DiscLaw, number: number): number {
  const [inner, fall] = [hole * hole, core * core];
  if (core === 0) return Math.sqrt(inner + number * (1 - inner));
  const first = within(fall, inner);
  const share = first + number * (1 - first);
  const both = 1 + 2 * fall - share;
  return Math.sqrt(
    (2 * share * fall) / (both + Math.sqrt(Math.max(0, both * both - 4 * fall * fall * share))),
  );
}

function heightInDisc({ high }: DiscLaw, number: number): number {
  const share = (2 * number - 1) * HALFWAY_UP;
  return (high * share) / Math.sqrt(1 - share * share);
}

const ROUND = 2 * Math.PI;

/** The place that three measures lead to. */
export function placeOf(law: Law, [out, round, across]: Measures): Point {
  if (law.sort === 'web') return [out, round, across];
  const level = law.sort === 'ball' ? out * Math.sqrt(1 - across * across) : out;
  const height = law.sort === 'ball' ? out * across : across;
  return [level * Math.cos(ROUND * round), level * Math.sin(ROUND * round), height];
}

/**
 * How much of all lies round a place, as the share that a cube with the radius for its sides would hold if it were as
 * full everywhere. A web counts as even here.
 */
export function fullnessAt(law: Law, [x, y, z]: Point): number {
  const level = x * x + y * y;
  if (law.sort === 'disc') return coverAt(law, level) * crowdingAt(law, z);
  const square = level + z * z;
  if (square > 1) return 0;
  if (law.sort === 'web' || law.core === 0) return 3 / (4 * Math.PI);
  const [out, { core }] = [Math.sqrt(square), law];
  const v = (out * (1 + core)) / (out + core);
  return ((1 - v * v) * core * (1 + core) ** 2) / (Math.PI * out * (out + core) ** 3);
}

/** How much of a disc lies over a unit of its plane, by the square of the distance from its axis. */
export function coverAt({ hole, core }: DiscLaw, square: number): number {
  const inner = hole * hole;
  if (square < inner || square > 1) return 0;
  if (core === 0) return 1 / (Math.PI * (1 - inner));
  const fall = core * core;
  const all = Math.PI * (1 - within(fall, inner));
  return (fall * (((1 + fall) / (square + fall)) ** 2 - 1)) / all;
}

/** How much lies over a unit of the plane through the middle, as far from the axis as half of all lies. */
export function coverAtHalf(law: BallLaw | DiscLaw): number {
  const half = measured(law, 0, 1 / 2);
  if (law.sort === 'disc') return coverAt(law, half * half);
  const high = Math.sqrt(1 - half * half);
  if (law.core === 0) return (3 * high) / (2 * Math.PI);
  let sum = 0;
  for (let step = 0; step < STEPS_UP; step += 1) {
    sum += fullnessAt(law, [half, 0, (high * (step + 0.5)) / STEPS_UP]);
  }
  return (2 * high * sum) / STEPS_UP;
}

const STEPS_UP = 64;

/** Which share of what lies over a place in the plane of a disc lies at a height, for each unit of height. */
function crowdingAt({ high }: DiscLaw, height: number): number {
  if (Math.abs(height) > HIGHEST * high) return 0;
  return (high * high) / (2 * HALFWAY_UP * (height * height + high * high) ** 1.5);
}

/** Which share of what lies over a place in the plane of a disc lies below a height. */
export function shareBelow({ high }: DiscLaw, height: number): number {
  const share = height / Math.sqrt(height * height + high * high) / HALFWAY_UP;
  return (Math.max(-1, Math.min(1, share)) + 1) / 2;
}
