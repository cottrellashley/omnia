import type { Colour } from '../../../contract/forms.ts';
import type { Point } from '../../../contract/places.ts';
import {
  type DotsOnPage,
  type PieceOnPage,
  ROWS,
  type SpecimenOnPage,
  type SurfaceOnPage,
} from '../../../contract/specimen-page.ts';
import type { SampleSeen } from '../../plan/samples.ts';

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

/** The bytes of each struct. */
export const BYTES = { picture: 96, sample: 176, stuff: 32, piece: 144, dots: 64 } as const;
/** How many stuffs a specimen has at most, and how many sorts of grain. */
export const STUFFS = 64;
export const SORTS = 16;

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
}

/** The picture as the eye sees it. */
export function pictureNumbers({ width, height, perspective, beat, lamp }: PictureNumbers) {
  const short = Math.min(width, height);
  return new Written(BYTES.picture)
    .numbers(width, height, width / short / 2, height / short / 2)
    .numbers(perspective, 1 / short, 1 / 720, beat)
    .numbers(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0)
    .numbers(...lamp, 0).view;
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
  /** Where its flat sides, its copies, its grains and its cells begin, counted in rows. */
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

/** A sample as it lies in the picture. `side` says whether it shows inside of its window, outside, or everywhere. */
export function sampleNumbers(
  { entry, rows }: SampleRows,
  { at, reach, axes }: SampleSeen,
  window: SampleSeen['window'],
  side: 1 | 0 | -1,
) {
  const { medium, middle, block } = entry;
  const [x, y, z] = axes;
  return new Written(BYTES.sample)
    .numbers(...x, 0, ...y, 0, ...z, 0)
    .numbers(...at, reach)
    .numbers(...(window?.middle ?? [0, 0]), window?.radius ?? 0, side)
    .numbers(...lightOf(medium.dark), (medium.sight ?? 0) * reach)
    .numbers(...lightOf(medium.light), block?.each ?? 1)
    .whole(...rows)
    .numbers(...middle, 0)
    .numbers(...(block?.box ?? [1, 1, 1]), 0)
    .whole(...(block?.cells ?? [1, 1, 1]), 0).view;
}

/** The patterns that `kit/looks/matter.wgsl` knows, each in the place of its number. */
const LOOKS = ['plain', 'glassy', 'milky', 'flaky', 'soft', 'ribbed'] as const;

export function stuffNumbers(surfaces: readonly SurfaceOnPage[]) {
  const written = new Written(BYTES.stuff * STUFFS);
  for (const { wash, rough, clear, glow, look = 'plain' } of surfaces) {
    const known = (LOOKS as readonly string[]).indexOf(look);
    written
      .numbers(...lightOf(wash), rough, clear, glow)
      .whole(Math.max(0, known))
      .numbers(0);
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

const NOWHERE = [0, 0, 0] as const;

export function pieceNumbers({ forms, copies, repeat, moves, inTheWay }: PieceOnPage, seed: number) {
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

export function dotsNumbers(dots: DotsOnPage, surface: SurfaceOnPage, copies: readonly [number, number]) {
  const { at, within, shell, count, seed, pixels } = dots;
  return new Written(BYTES.dots)
    .numbers(...at, shell?.radius ?? within ?? 0)
    .whole(shell?.number ?? 0, count, seed)
    .numbers(pixels)
    .numbers(...lightOf(surface.wash), surface.glow || 1)
    .whole(...copies, 0, 0).view;
}
