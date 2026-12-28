import type { Chip } from '../../gpu/chip.ts';
import { type Format, giveBackPicture, makeInnerPicture } from '../../gpu/pools.ts';

/* The pictures that the passes of a specimen hand to each other. They are made anew for a picture of another size. */

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Each with its format, and with how many times smaller than the whole picture it is along each side. */
const PICTURES = {
  /** Which form is nearest behind each pixel, and how near that is. */
  nearest: ['r32uint', 1],
  depths: ['depth32float', 1],
  /** The colour of it in white light with how rough it is, and which way it faces with how much light it gives. */
  washes: ['rgba8unorm', 1],
  facings: ['rgba16float', 1],
  /** How much of the light from all round comes to it, before and after that is made even. */
  darkRough: ['rgba16float', 2],
  dark: ['rgba16float', 2],
  light: ['rgba16float', 1],
  /** How far the lens spreads what is seen there. */
  lenses: ['r16float', 1],
  /** Dots that glow. */
  glows: ['rgba16float', 1],
  /** What the lens has spread, and what is so bright that it spreads by itself. */
  soft: ['rgba16float', 2],
  brightRough: ['rgba16float', 4],
  brightAcross: ['rgba16float', 4],
  bright: ['rgba16float', 4],
  /** All of the sample, with how much of each pixel it covers, before its edges are smooth. */
  whole: ['rgba16float', 1],
} as const satisfies Readonly<Record<string, readonly [Format, number]>>;

type Name = keyof typeof PICTURES;

/** How many times fewer pixels each has along each side than the whole picture. */
export const FEWER = Object.fromEntries(
  Object.entries(PICTURES).map(([name, [, fewer]]) => [name, fewer]),
) as Readonly<Record<Name, number>>;

export type Views = Readonly<Record<Name, GPUTextureView>>;

export interface InnerPictures {
  readonly size: Size;
  readonly views: Views;
  giveBack(): void;
}

export function makePictures(chip: Chip, size: Size): InnerPictures {
  const made = Object.entries(PICTURES).map(([name, [format, part]]) => {
    const [width, height] = [Math.ceil(size.width / part), Math.ceil(size.height / part)];
    return [name, makeInnerPicture(chip, `specimen: ${name}`, { width, height, format })] as const;
  });
  return {
    size,
    views: Object.fromEntries(made.map(([name, texture]) => [name, texture.createView()])) as Views,
    giveBack() {
      for (const [, texture] of made) giveBackPicture(chip, texture);
    },
  };
}
