import {
  asPart,
  type Colour,
  type Corner,
  type Cut,
  colourOf,
  type Face,
  type Slice,
  sides,
  skin,
  tube,
  twoSided,
  within,
} from './shapes.ts';

/* What people wear on their heads. A hat sits on a head whose top is 1.65 m over the ground. */

export type NameOfHat =
  'broad' | 'three corners' | 'tall' | 'round' | 'soft' | 'cap' | 'straw' | 'bonnet' | 'bell' | 'scarf';

/** What one looks like: its brim, and its crown from there up. Each cut is a middle, half a width and half a depth. */
interface Hat {
  readonly brim?: readonly Cut[];
  readonly crown: readonly Cut[];
}

const crown = (low: number, wide: number, high: number, top: number, back = 0): readonly Cut[] => [
  [[0, -0.004 - back, low], wide, 1.18 * wide],
  [[0, -0.004 - back, low + 0.85 * (high - low)], top, 1.18 * top],
  [[0, -0.004 - back, high], 0.7 * top, 0.8 * top],
  [[0, -0.004 - back, high + 0.004], 0, 0],
];
const brim = (up: number, wide: number, deep: number, turned = 0, ahead = 0): readonly Cut[] => [
  [[0, ahead - 0.004, up + turned], wide, deep],
  [[0, -0.004, up + 0.012], 0.07, 0.085],
];

const HATS: Readonly<Record<Exclude<NameOfHat, 'three corners'>, Hat>> = {
  broad: { brim: brim(1.6, 0.2, 0.215), crown: crown(1.6, 0.094, 1.74, 0.082) },
  tall: { brim: brim(1.605, 0.128, 0.155), crown: crown(1.6, 0.086, 1.82, 0.09) },
  round: { brim: brim(1.605, 0.12, 0.148), crown: crown(1.6, 0.088, 1.73, 0.066) },
  soft: { brim: brim(1.605, 0.142, 0.166), crown: crown(1.6, 0.088, 1.725, 0.068) },
  cap: { brim: brim(1.615, 0.085, 0.14, -0.006, 0.035), crown: crown(1.6, 0.108, 1.675, 0.092) },
  straw: { brim: brim(1.61, 0.16, 0.18), crown: crown(1.61, 0.09, 1.7, 0.088) },
  bonnet: {
    crown: [
      [[0, -0.05, 1.44], 0.062, 0.062],
      [[0, -0.02, 1.53], 0.092, 0.098],
      [[0, 0, 1.61], 0.088, 0.108],
      [[0, 0, 1.68], 0.052, 0.07],
      [[0, 0, 1.69], 0, 0],
    ],
  },
  bell: {
    brim: brim(1.565, 0.1, 0.122, -0.01),
    crown: [
      [[0, -0.008, 1.53], 0.09, 0.108],
      [[0, -0.006, 1.62], 0.084, 0.1],
      [[0, -0.004, 1.68], 0.05, 0.062],
      [[0, -0.004, 1.69], 0, 0],
    ],
  },
  scarf: {
    crown: [
      [[0, -0.03, 1.4], 0.085, 0.08],
      [[0, -0.022, 1.52], 0.086, 0.09],
      [[0, -0.008, 1.61], 0.084, 0.1],
      [[0, -0.004, 1.665], 0.05, 0.064],
      [[0, -0.004, 1.675], 0, 0],
    ],
  },
};

/** A hat of some sort. Fewer corners are enough for one that is seen from further off. */
export function hat(sort: NameOfHat, paint: Colour, corners = 12): readonly Face[] {
  if (sort === 'three corners') return asPart('cloth', cocked(paint, corners));
  const { brim, crown } = HATS[sort];
  return asPart('cloth', [
    ...(brim ? skin(brim, paint, corners) : []),
    ...skin(crown, paint, corners),
    ...(sort === 'bonnet' ? twoSided(tube(HOOD, paint, corners)) : []),
  ]);
}

/** The brim of a bonnet stands round the face, and is wider the further it comes forward. */
const HOOD: readonly Slice[] = [
  [[0, 0.02, 1.562], 0.088, 0.1],
  [[0, 0.155, 1.585], 0.112, 0.128],
];

/** A round hat whose brim is turned up on three sides, with one corner over the brow. */
function cocked(paint: Colour, corners: number): readonly Face[] {
  const ring = (reach: number, up: number): readonly Corner[] => {
    return Array.from({ length: 6 }, (_, at): Corner => {
      const turn = ((at + 1.5) / 3) * Math.PI;
      const out = at % 2 === 0 ? reach : 0.62 * reach;
      return [out * Math.sin(turn + Math.PI / 2), -out * Math.cos(turn + Math.PI / 2), up];
    });
  };
  const [low, high] = [ring(0.13, 1.6), ring(0.205, 1.675)];
  return [
    ...sides(low, high, paint),
    ...sides(high, low, paint),
    ...within(ring(0.13, 1.604), paint),
    ...skin(crown(1.6, 0.09, 1.71, 0.072), paint, corners),
  ];
}

export const FELT = colourOf('#2a2522');
export const STRAW = colourOf('#c9b57e');
export const LINEN = colourOf('#d6cfbf');
