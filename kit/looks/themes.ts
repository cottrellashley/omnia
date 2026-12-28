import type { Theme } from '../../contract/theme.ts';

/* What each theme says, as numbers. One program draws them all, so a change of theme waits for no shader. */

/** An amount of red, green and blue light, or how much of each is left. */
type Colour = readonly [red: number, green: number, blue: number];
/** What a sort of colour is drawn to, and how far, from 0 to 1. How light it is does not change. */
type Drawn = readonly [...to: Colour, far: number];

/** `struct Theme` of `kit/shaders/drawn.wgsl` has the same numbers, in this order. docs/look.md says what they are for. */
export interface Paints {
  /** The ink of a line, and how strong it is. */
  readonly ink: Drawn;
  /** What shines through each wash, and how much of it. */
  readonly paper: Drawn;
  /**
   * What a wash makes of the colour of its thing: how many times as full it is, the power that lifts what is dark, and how
   * light it is. Then how many of the windows and lamps are lit by day.
   */
  readonly wash: readonly [full: number, lifts: number, light: number, lit: number];
  /** What plants, warm colours and greys are drawn to, on what stands on the ground. */
  readonly leaf: Drawn;
  readonly warm: Drawn;
  readonly grey: Drawn;
  /** What the greys of the ground itself are drawn to. Those are the streets. */
  readonly street: Drawn;
  /** The one wash for all shade, and how softly each step of light goes over into the next, from 0 to 1. */
  readonly shade: readonly [...Colour, soft: number];
  /** Light that comes aslant, and full light. */
  readonly aslant: Colour;
  readonly full: Colour;
  /** What is left of the light between walls that stand close. */
  readonly between: Colour;
  /** What the night leaves of a colour, before the lamps are lit. */
  readonly night: Colour;
  /** Water, where it is deep and where it is lighter. */
  readonly deep: Colour;
  readonly light: Colour;
  /** A pane of glass by day, and how much lighter it is where it faces the side that the lamp stands on. */
  readonly pane: readonly [...Colour, toward: number];
  /** How far the upper and the lower edge of the picture are out of focus, in widths of it. */
  readonly focus: number;
}

/** How each theme draws the ground. The survey shows it as a camera does, down to the last brick, so it has no paints. */
export const PAINTS: Readonly<Record<Exclude<Theme, 'survey'>, Paints>> = {
  ink: {
    ink: [0.03, 0.026, 0.05, 1],
    paper: [0.95, 0.87, 0.72, 0.055],
    wash: [1.62, 0.77, 1.06, 0],
    leaf: [1, 1, 1, 0],
    warm: [1, 1, 1, 0],
    grey: [1, 1, 1, 0],
    street: [1, 1, 1, 0],
    shade: [0.35, 0.42, 0.69, 0],
    aslant: [1.06, 1, 0.95],
    full: [1.36, 1.36, 1.36],
    between: [0.62, 0.6, 0.72],
    night: [0.125, 0.15, 0.3],
    deep: [0.066, 0.178, 0.226],
    light: [0.122, 0.282, 0.318],
    pane: [0.085, 0.15, 0.205, 0.05],
    focus: 0,
  },
  sunbeam: {
    ink: [0.045, 0.022, 0.1, 0.92],
    paper: [1, 0.93, 0.78, 0.04],
    wash: [2.1, 0.66, 1.04, 0],
    leaf: [0.42, 0.86, 0.2, 0.62],
    warm: [1, 0.52, 0.32, 0.4],
    grey: [1, 0.92, 0.78, 0.35],
    street: [0.92, 0.9, 1, 0.4],
    shade: [0.36, 0.34, 0.84, 0],
    aslant: [1.14, 1, 0.84],
    full: [1.66, 1.5, 1.2],
    between: [0.66, 0.6, 0.82],
    night: [0.1, 0.12, 0.36],
    deep: [0.012, 0.17, 0.42],
    light: [0.03, 0.44, 0.62],
    pane: [0.05, 0.23, 0.44, 0.08],
    focus: 0,
  },
  diorama: {
    ink: [1, 0.9, 0.74, 0.18],
    paper: [0.93, 0.8, 0.62, 0.16],
    wash: [1.25, 0.62, 0.92, 0],
    leaf: [0.46, 0.62, 0.28, 0.7],
    warm: [0.95, 0.46, 0.28, 0.5],
    grey: [0.98, 0.86, 0.68, 0.55],
    street: [0.9, 0.8, 0.68, 0.6],
    shade: [0.46, 0.4, 0.5, 1],
    aslant: [1.05, 0.98, 0.88],
    full: [1.34, 1.26, 1.12],
    between: [0.6, 0.52, 0.52],
    night: [0.16, 0.14, 0.24],
    deep: [0.03, 0.2, 0.24],
    light: [0.07, 0.34, 0.36],
    pane: [0.06, 0.12, 0.16, 0.03],
    focus: 0.012,
  },
  nocturne: {
    ink: [0.95, 0.62, 0.22, 0.42],
    paper: [0, 0, 0, 0],
    wash: [1.9, 0.8, 0.95, 1],
    leaf: [0.2, 0.55, 0.5, 0.6],
    warm: [0.75, 0.28, 0.42, 0.5],
    grey: [0.42, 0.4, 0.85, 0.7],
    street: [1, 0.62, 0.25, 0.8],
    shade: [0.045, 0.05, 0.135, 0],
    aslant: [0.12, 0.11, 0.26],
    full: [0.24, 0.21, 0.46],
    between: [0.55, 0.55, 0.75],
    night: [0.06, 0.07, 0.17],
    deep: [0.004, 0.014, 0.05],
    light: [0.01, 0.045, 0.11],
    pane: [0.02, 0.03, 0.09, 0.02],
    focus: 0,
  },
};

/** The paints as the chip reads them. */
export function inNumbers(paints: Paints): Float32Array<ArrayBuffer> {
  const { ink, paper, wash, leaf, warm, grey, street, shade, aslant, full, between, night, deep, light, pane } =
    paints;
  const all = [ink, paper, wash, leaf, warm, grey, street, shade, aslant, full, between, night, deep, light, pane];
  return new Float32Array(all.flatMap(([red, green, blue, more = 0]) => [red, green, blue, more]));
}

/** The size of those numbers in bytes. */
export const PAINT_BYTES = 15 * 16;
