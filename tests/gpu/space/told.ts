import type { Plan } from '../../../engine/plan/plan.ts';

/* What the page of deep space and its test say to each other. */

/** All of a plan that the stage of deep space looks at. */
export type SpaceSeen = Pick<Plan, 'strewn' | 'points' | 'catalogue' | 'exposure' | 'width'>;

/** The lights of the catalogue that a plan names, one after another, as `lightsIn` reads them from its page. */
export type Listed = readonly number[];

/** The members of a picture, as the chip has laid them out. */
export interface LaidOut {
  /** How many eighths of cells there are. */
  readonly eighths: number;
  /** Room for 64 points for each of them, in base 64. Those that are seen stand first. */
  readonly points: string;
  /** How many are seen in all eighths before each of them. */
  readonly before: readonly number[];
  /** What the draw of all of them is told: the corners of each, and how many there are. */
  readonly squares: readonly number[];
}

/** The four numbers of a pixel. */
export type Pixel = readonly [number, number, number, number];

/** What a pattern holds on the whole, and how far it strays from that, squared. */
export interface Strays {
  readonly mean: number;
  readonly strays: number;
}
