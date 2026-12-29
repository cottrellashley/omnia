import { dot } from '../../../contract/directions.ts';
import type { Colour } from '../../../contract/forms.ts';
import type { Point } from '../../../contract/places.ts';
import {
  type DotsOnPage,
  MOST_OF,
  MOST_ROWS,
  type PieceOnPage,
  ROWS,
  type SpecimenOnPage,
  type SurfaceOnPage,
} from '../../../contract/specimen-page.ts';
import { numberOfMatter } from '../../../kit/looks/matter/matter.ts';
import type { Cut, CutFrom, Opening, SampleSeen } from '../../plan/samples.ts';

/* What the shaders of this stage read, laid out as they read it. Each struct stands in `eye.wgsl` or `forms.wgsl`. */

/** Numbers and whole numbers, written into one row of bytes. A `vec3f` starts at a multiple of 16 bytes, as in a shader. */
class Written {
  readonly bytes: ArrayBuffer;
  readonly #floats: Float32Array;
  readonly #whole: Uint32Array;
  #at = 0;

  constructor(bytes: number) {
    this.bytes = new ArrayBuffer(bytes);
    this.#floats = new Float32Array(this.bytes);
    this.#whole = new Uint32Array(this.bytes);
  }

  numbers(...values: readonly number[]): this {
    for (const value of values) {
      this.#floats[this.#at] = value;
      this.#at += 1;
    }
    return this;
  }

  whole(...values: readonly number[]): this {
    for (const value of values) {
      this.#whole[this.#at] = value;
      this.#at += 1;
    }
    return this;
  }

  get view(): Uint8Array<ArrayBuffer> {
    if (this.#at * 4 > this.bytes.byteLength) throw new Error('More was written than the struct holds.');
    return new Uint8Array(this.bytes);
  }
}

const NOWHERE = [0, 0, 0] as const;

/** The bytes of each struct. */
export const BYTES = { picture: 192, sample: 208, stuff: 32, piece: 144, dots: 64 } as const;
/** How many pieces, clouds of dots, stuffs and sorts of grain a specimen has at most. */
export const { pieces: PIECES, clouds: CLOUDS, surfaces: STUFFS, sorts: SORTS } = MOST_OF;
/** How many sorts of grain stand in one row. */
const SORTS_A_ROW = 4;

/** Amounts of red, green and blue light, from a colour as a screen shows it. */
export function lightOf(colour: Colour): [number, number, number] {
  const part = (at: number) => {
    const share = Number.parseInt(colour.slice(at, at + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
}

export interface PictureNumbers {
  readonly width: number;
  readonly height: number;
  readonly perspective: number;
  readonly beat: number;
  readonly lamp: Point;
  readonly opening?: Opening | undefined;
  readonly cut?: Cut | undefined;
  /** Whether the surface that goes on round the first sample has a look: that of the block, or one of its own. */
  readonly bed?: 'with a look' | 'plain' | undefined;
}

/** The picture as the eye sees it. */
export function pictureNumbers(numbers: PictureNumbers) {
  const { width, height, perspective, beat, lamp, opening, cut, bed } = numbers;
  const short = Math.min(width, height);
  const [middle, out] = [cut?.middle ?? NOWHERE, cut?.out ?? NOWHERE];
  const looksLikeIt = bed === 'with a look';
  const spread = looksLikeIt ? (cut?.spread ?? 0) : bed ? -1 : 0;
  const sunk = (cut?.sunk ?? 0) - (looksLikeIt ? (cut?.lifted ?? 0) : 0);
  return new Written(BYTES.picture)
    .numbers(width, height, width / short / 2, height / short / 2)
    .numbers(perspective, 1 / short, 1 / 720, beat)
    .numbers(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0)
    .numbers(...lamp, 0)
    .numbers(...(opening?.middle ?? [0, 0]), opening?.radius ?? 0, opening?.things ?? 0)
    .numbers(opening?.fills ?? 0, cut?.lit ?? 0, cut?.rest ?? 0, cut?.kept ?? 0)
    .numbers(middle[0], middle[1], cut?.radius ?? 0, cut?.shows ?? 0)
    .numbers(...out, dot(middle, out))
    .numbers(...lightOf(cut?.wash ?? '#000000'), cut?.rough ?? 1)
    .numbers(sunk, cut?.stays ?? 0, spread, cut?.dusk ?? 0).view;
}

/** How far to each side of the middle the lamp sees, in widths. */
const LAMP_SEES = 1.35;

/** The picture as the lamp sees it. It sees flat, because it stands far away. */
export function lampNumbers({ beat, lamp }: PictureNumbers, pixels: number) {
  const [x, y, z] = lamp;
  const level = Math.hypot(x, z);
  const right = [z / level, 0, -x / level] as const;
  const up = [y * right[2] - z * right[1], z * right[0] - x * right[2], x * right[1] - y * right[0]] as const;
  return new Written(BYTES.picture)
    .numbers(pixels, pixels, LAMP_SEES, LAMP_SEES)
    .numbers(0, (2 * LAMP_SEES) / pixels, 1 / 720, beat)
    .numbers(...right, 0, ...up, 0, x, y, z, 0)
    .numbers(...lamp, 0).view;
}

/** What is the same in every picture for one specimen that is held. */
export interface SampleRows {
  readonly entry: SpecimenOnPage;
  readonly slot: number;
  /** Where its flat sides, its copies, its grains and its cells begin, counted in rows from its first one. */
  readonly rows: readonly [sides: number, copies: number, grains: number, cells: number];
}

export function rowsOf(counts: {
  readonly forms: number;
  readonly sides: number;
  readonly copies: number;
  readonly grains: number;
}) {
  const sides = counts.forms * ROWS.form;
  const copies = sides + counts.sides * ROWS.side;
  const grains = copies + counts.copies * ROWS.copy;
  return [sides, copies, grains, grains + counts.grains * ROWS.grain] as const;
}

/** What fills a picture between the things in it, in amounts of light. */
export interface Filling {
  readonly dark: Light;
  readonly light: Light;
  /** How many widths away something is half lost in it. In what is quite clear it is 0. */
  readonly sight: number;
}
type Light = readonly [red: number, green: number, blue: number];

export function fillingOf({ entry: { medium } }: SampleRows, { reach, cutFrom }: SampleSeen): Filling {
  if (cutFrom) return { ...duskOf(colourOf(cutFrom)), sight: 0 };
  return { dark: lightOf(medium.dark), light: lightOf(medium.light), sight: (medium.sight ?? 0) * reach };
}

/** The colour of the surface that a sample is cut from: its own where that is told, and else that of its material. */
function colourOf({ wash, colour }: CutFrom): Light {
  return colour ?? lightOf(wash);
}

/*
 * What lies round a sample that was cut from a surface is that surface in the dusk: its own colour, half gone to grey, and
 * darker away from the lamp. A pale surface is brighter there than a dark one, but not by as much as in the light.
 */
const GREYED = 0.45;
const DUSKY = { dark: 0.08, light: 0.4 } as const;

function duskOf(colour: Light): Pick<Filling, 'dark' | 'light'> {
  const [red, green, blue] = colour;
  const grey = Math.max(0.3 * red + 0.6 * green + 0.1 * blue, 0.02);
  const even = 1 / Math.sqrt(grey);
  const at = (share: number): Light => {
    const part = (one: number) => (one + (grey - one) * GREYED) * even * share;
    return [part(red), part(green), part(blue)];
  };
  return { dark: at(DUSKY.dark), light: at(DUSKY.light) };
}

/** On the way from one filling to another. How much is lost in a width is what goes over evenly. */
export function between(one: Filling, other: Filling, share: number): Filling {
  const mix = (a: number, b: number) => a + (b - a) * share;
  const mixed = (a: Light, b: Light): Light => [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])];
  const lost = ({ sight }: Filling) => (sight > 0 ? 1 / sight : 0);
  const both = mix(lost(one), lost(other));
  return {
    dark: mixed(one.dark, other.dark),
    light: mixed(one.light, other.light),
    sight: both > 0 ? 1 / both : 0,
  };
}

/** A sample as it lies in the picture. */
export function sampleNumbers(
  { entry, rows: [sides, copies, grains, cells], slot }: SampleRows,
  { at, reach, axes, cutFrom }: SampleSeen,
  { dark, light, sight }: Filling,
) {
  // Without a surface nothing has the colour that is told, because a colour is never less than 0.
  const [told, takenOn] = cutFrom ? [lightOf(cutFrom.wash), colourOf(cutFrom)] : [NOTHING_HAS, NOTHING_HAS];
  const { middle, block, round } = entry;
  const [x, y, z] = axes;
  const first = slot * MOST_ROWS;
  return new Written(BYTES.sample)
    .numbers(...x, 0, ...y, 0, ...z, 0)
    .numbers(...at, reach)
    .numbers(...dark, sight)
    .numbers(...light, block?.each ?? 1)
    .whole(first + sides, first + copies, first + grains, first + cells)
    .whole(slot * PIECES, slot * STUFFS, (slot * SORTS) / SORTS_A_ROW, slot * CLOUDS)
    .numbers(...middle)
    .whole(round === undefined ? 0 : round + 1)
    .numbers(...(block?.box ?? [1, 1, 1]), 0)
    .whole(...(block?.cells ?? [1, 1, 1]), first)
    .numbers(...told, 0, ...takenOn, 0).view;
}

const NOTHING_HAS = [-1, -1, -1] as const;

export function stuffNumbers(surfaces: readonly SurfaceOnPage[]) {
  const written = new Written(BYTES.stuff * STUFFS);
  for (const { wash, rough, clear, glow, look, wide = 0 } of surfaces) {
    written
      .numbers(...lightOf(wash), rough, clear, glow)
      .whole(numberOfMatter(look))
      .numbers(wide);
  }
  return written.view;
}

export function sortNumbers(sorts: readonly number[]) {
  return new Written(4 * SORTS).whole(...sorts).view;
}

const WAYS = { stays: 0, 'makes way': 1, 'is cut': 2 } as const;
const RADIANS = Math.PI / 180;

/** How many copies of a piece there are, with all that repeat. */
export function copiesOf({ copies, repeat }: PieceOnPage): number {
  const [x, y, z] = countsOf(repeat);
  return copies[1] * x * y * z;
}

/** Those on either side, and the one in the middle. */
function countsOf(repeat: PieceOnPage['repeat']): readonly [number, number, number] {
  if (!repeat) return [1, 1, 1];
  const [x, y, z] = repeat.counts;
  return [2 * x + 1, 2 * y + 1, 2 * z + 1];
}

/** The pieces of a specimen, one after another. */
export function piecesNumbers(pieces: readonly PieceOnPage[]) {
  return inARow(pieces.map((piece, nth) => pieceNumbers(piece, seedOf(nth))));
}

/** Each piece has a seed of its own, and none has 0. The copies move by it. */
function seedOf(piece: number): number {
  return 1 + piece * 9_973;
}

function pieceNumbers({ forms, copies, repeat, moves, inTheWay }: PieceOnPage, seed: number) {
  const [a, b, c] = repeat?.steps ?? [NOWHERE, NOWHERE, NOWHERE];
  const { stray = 0, rock, spin, swell = 0, wave, inStep } = moves;
  return new Written(BYTES.piece)
    .whole(...forms, ...copies)
    .whole(...countsOf(repeat), WAYS[inTheWay])
    .numbers(...a, repeat?.within ?? 0, ...b, inStep ? 1 : 0, ...c, stray)
    .numbers(...wayOf(rock?.about), (rock?.by ?? 0) * RADIANS)
    .numbers(...wayOf(spin?.about), spin?.turns ?? 0)
    .numbers(...wayOf(wave?.toward), wave?.aside ?? 0)
    .numbers(wave?.long ?? 1, wave?.runs ?? 0, swell)
    .whole(seed).view;
}

function wayOf(axis: Point | undefined): Point {
  if (!axis) return NOWHERE;
  const long = Math.hypot(...axis);
  return [axis[0] / long, axis[1] / long, axis[2] / long];
}

/** A cloud of dots, with the copies that it hangs on and how these move. */
export interface Cloud extends DotsOnPage, Pick<PieceOnPage, 'copies' | 'moves'> {
  /** Which piece of its specimen it belongs to. */
  readonly piece: number;
}

export function cloudsOf(pieces: readonly PieceOnPage[]): Cloud[] {
  return pieces.flatMap(({ dots, copies, moves }, piece) => {
    return dots.map((cloud) => ({ ...cloud, copies, moves, piece }));
  });
}

export function cloudNumbers(clouds: readonly Cloud[], surfaces: readonly SurfaceOnPage[]) {
  return inARow(clouds.map((cloud) => dotsNumbers(cloud, surfaces[cloud.surface] as SurfaceOnPage)));
}

function dotsNumbers(dots: Cloud, surface: SurfaceOnPage) {
  const { at, within, shell, count, seed, pixels, copies, moves, piece } = dots;
  return new Written(BYTES.dots)
    .numbers(...at, shell?.radius ?? within ?? 0)
    .whole(shell?.number ?? 0, count, seed)
    .numbers(pixels)
    .numbers(...lightOf(surface.wash), surface.glow || 1)
    .whole(...copies, moves.inStep ? 0 : seedOf(piece))
    .numbers(moves.stray ?? 0).view;
}

function inARow(structs: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(structs.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const struct of structs) {
    all.set(struct, at);
    at += struct.length;
  }
  return all;
}
