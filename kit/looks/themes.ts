import type { Theme } from '../../contract/theme.ts';

/* What each theme says, as numbers. One program draws them all, and whatever lies between two of them. */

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
   * light it is.
   */
  readonly wash: readonly [full: number, lifts: number, light: number];
  /** What plants, warm colours and greys are drawn to, on what stands on the ground. What is blue goes to `light`. */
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
  /** What the night leaves of a colour, before the lamps are lit, and what it leaves of the ink. */
  readonly night: readonly [...Colour, ink: number];
  /** What becomes of the light of windows and street lamps, and how many of them are lit by day. */
  readonly lamps: readonly [...Colour, byDay: number];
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
    wash: [1.62, 0.77, 1.06],
    leaf: [1, 1, 1, 0],
    warm: [1, 1, 1, 0],
    grey: [1, 1, 1, 0],
    street: [1, 1, 1, 0],
    shade: [0.35, 0.42, 0.69, 0],
    aslant: [1.06, 1, 0.95],
    full: [1.36, 1.36, 1.36],
    between: [0.62, 0.6, 0.72],
    night: [0.05, 0.072, 0.175, 0.2],
    lamps: [1.12, 0.94, 0.72, 0],
    deep: [0.058, 0.158, 0.224],
    light: [0.114, 0.268, 0.336],
    pane: [0.085, 0.15, 0.205, 0.05],
    focus: 0,
  },
  sunbeam: {
    ink: [0.045, 0.022, 0.1, 0.92],
    paper: [1, 0.93, 0.78, 0.04],
    wash: [2.1, 0.66, 1.04],
    leaf: [0.42, 0.86, 0.2, 0.62],
    warm: [1, 0.52, 0.32, 0.4],
    grey: [1, 0.92, 0.78, 0.35],
    street: [0.92, 0.9, 1, 0.4],
    shade: [0.4, 0.37, 0.88, 0],
    aslant: [1.2, 1.02, 0.8],
    full: [1.76, 1.54, 1.14],
    between: [0.66, 0.6, 0.82],
    night: [0.055, 0.065, 0.24, 0.2],
    lamps: [1.15, 0.95, 0.72, 0],
    deep: [0.012, 0.17, 0.42],
    light: [0.03, 0.44, 0.62],
    pane: [0.05, 0.23, 0.44, 0.08],
    focus: 0,
  },
  diorama: {
    ink: [1, 0.9, 0.74, 0.18],
    paper: [0.96, 0.82, 0.62, 0.14],
    wash: [1.5, 0.58, 1],
    leaf: [0.46, 0.66, 0.26, 0.7],
    warm: [1, 0.47, 0.27, 0.5],
    grey: [1, 0.85, 0.63, 0.6],
    street: [0.95, 0.82, 0.66, 0.6],
    shade: [0.5, 0.43, 0.47, 1],
    aslant: [1.08, 0.98, 0.86],
    full: [1.5, 1.38, 1.18],
    between: [0.62, 0.53, 0.5],
    night: [0.085, 0.075, 0.13, 1],
    lamps: [1.1, 0.92, 0.66, 0],
    deep: [0.03, 0.2, 0.24],
    light: [0.07, 0.34, 0.36],
    pane: [0.06, 0.12, 0.16, 0.03],
    focus: 0.012,
  },
  nocturne: {
    ink: [0.95, 0.62, 0.22, 0.42],
    paper: [0, 0, 0, 0],
    wash: [1.9, 0.8, 0.95],
    leaf: [0.2, 0.55, 0.5, 0.6],
    warm: [0.75, 0.28, 0.42, 0.5],
    grey: [0.42, 0.4, 0.85, 0.7],
    street: [1, 0.62, 0.25, 0.8],
    shade: [0.045, 0.05, 0.135, 0],
    aslant: [0.12, 0.11, 0.26],
    full: [0.24, 0.21, 0.46],
    between: [0.55, 0.55, 0.75],
    night: [0.06, 0.07, 0.17, 1],
    lamps: [1.25, 0.86, 0.45, 1],
    deep: [0.004, 0.014, 0.05],
    light: [0.01, 0.045, 0.11],
    pane: [0.02, 0.03, 0.09, 0.02],
    focus: 0,
  },
};

/** Paints that count so much beside others. All that are mixed count as 1 together. */
export interface PaintShare {
  readonly paints: Paints;
  readonly counts: number;
}

/** What a picture is painted with that stands between some themes. */
export function mixOf(all: readonly PaintShare[]): Paints {
  const mean = (of: (paints: Paints) => number) => {
    return all.reduce((sum, { paints, counts }) => sum + counts * of(paints), 0);
  };
  const each = <Row extends readonly number[]>(of: (paints: Paints) => Row): Row => {
    return of(PAINTS.ink).map((_, at) => mean((paints) => of(paints)[at] as number)) as unknown as Row;
  };
  /** Of two colours that something is drawn to, the one counts more that draws it further. */
  const drawnTo = (of: (paints: Paints) => Drawn): Drawn => {
    const far = mean((paints) => of(paints)[3]);
    if (far === 0) return each(of);
    const along = (at: 0 | 1 | 2) => mean((paints) => of(paints)[at] * of(paints)[3]) / far;
    return [along(0), along(1), along(2), far];
  };
  return {
    ink: drawnTo(({ ink }) => ink),
    paper: drawnTo(({ paper }) => paper),
    wash: each(({ wash }) => wash),
    leaf: drawnTo(({ leaf }) => leaf),
    warm: drawnTo(({ warm }) => warm),
    grey: drawnTo(({ grey }) => grey),
    street: drawnTo(({ street }) => street),
    shade: each(({ shade }) => shade),
    aslant: each(({ aslant }) => aslant),
    full: each(({ full }) => full),
    between: each(({ between }) => between),
    night: each(({ night }) => night),
    lamps: each(({ lamps }) => lamps),
    deep: each(({ deep }) => deep),
    light: each(({ light }) => light),
    pane: each(({ pane }) => pane),
    focus: mean(({ focus }) => focus),
  };
}

/** The ink while the lamp stands so high, as the sine of its height. `ink_at` of `drawn.wgsl` tells it to the chip. */
export function inkAt(
  rise: number,
  { ink: [red, green, blue], night }: Pick<Paints, 'ink' | 'night'>,
): Colour {
  const left = night[3] + (1 - night[3]) * byDay(rise);
  return [red * left, green * left, blue * left];
}

/** How many of the windows and lamps are lit then, from 0 to 1. `lamps_lit` of `drawn.wgsl` tells it to the chip. */
export function lampsLit(rise: number, { lamps }: Pick<Paints, 'lamps'>): number {
  return Math.max(1 - byDay(rise), lamps[3]);
}

/** How far it is day, from the height of the lamp: 0 by night, and 1 by day. */
function byDay(rise: number): number {
  const share = Math.min(1, Math.max(0, (rise + 0.02) / 0.22));
  return share * share * (3 - 2 * share);
}

/** Whether a theme draws things to colours of its own. */
export function hasPalette({ leaf, warm, grey, street }: Paints): boolean {
  return [leaf, warm, grey, street].some(([, , , far]) => far > 0);
}

/** The paints as the chip reads them. */
export function inNumbers(paints: Paints): Float32Array<ArrayBuffer> {
  const { ink, paper, wash, leaf, warm, grey, street, shade, aslant, full, between, night } = paints;
  const { lamps, deep, light, pane } = paints;
  const colours = [ink, paper, wash, leaf, warm, grey, street, shade, aslant, full, between, night];
  const all = [...colours, lamps, deep, light, pane];
  return new Float32Array(all.flatMap(([red, green, blue, more = 0]) => [red, green, blue, more]));
}

/** The size of those numbers in bytes. */
export const PAINT_BYTES = 16 * 16;
