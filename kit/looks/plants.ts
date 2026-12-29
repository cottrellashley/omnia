import { CROWDS } from './crowds.ts';
import type { NameOfPart } from './parts.ts';

/*
 * How plants grow, and what each looks like. Whoever paints their crowns reads this, and whoever has to know what lies in the
 * middle of a picture without asking the chip. `kit/shaders/plants.ts` writes both lists down for the chip.
 *
 * A crown is told in halves of its width, from its middle. Every length in GROWTHS is one of those, those that lead up as
 * well, and every angle is told in radians.
 */

export type Pair = readonly [number, number];
export type Colour = readonly [number, number, number];

/**
 * How the leaves of a crown lie: in rough balls, in pairs along stalks, all round those, one behind the other so that they are
 * one blade of grass, at the ends of stalks alone, on a round cushion, or along the ribs of thick limbs.
 */
export const LIES = [
  'in clumps',
  'in pairs',
  'round',
  'as blades',
  'at ends',
  'on a cushion',
  'on ribs',
] as const;

/** The outlines that a leaf is cut out by. The first three are those of trees that shed them. */
export const OUTLINES = [
  'a blade',
  'lobes',
  'a feather',
  'a twig of needles',
  'a leaflet',
  'a comb',
  'grass',
  'a needle',
  'a fan',
  'a star',
  'spines',
  'a cup',
  'a tongue',
] as const;
export type Outline = (typeof OUTLINES)[number];

export interface Growth {
  readonly name: string;
  /** So many pictures of such a crown are painted, each a little different. */
  readonly pictures: number;
  readonly lies: (typeof LIES)[number];
  /** Half as high as it is where it has its own proportions. A picture is stretched to those of each plant. */
  readonly tall: number;
  /** So many stalks a crown has, and so many leaves each of them. All of them are drawn, so there are 8,192 at most. */
  readonly stalks: number;
  readonly leaves: number;
  /** So many stalks leave the stem at one height. With 0 each has a height of its own, and turns on from the one before. */
  readonly whorl: number;
  /** So many leaves sit round a stalk at one place. With 0 each has a place of its own. */
  readonly rings: number;
  /** A stalk forks so many times, and each fork is a stalk of its own. The first so many of them bear no leaves. */
  readonly forks: Pair;
  /** Where the youngest and the oldest stalk leave the stem: how high, and how far they stand from its middle. */
  readonly starts: Pair;
  readonly spread: number;
  /** How steeply those two rise, how long they are, and how far their ends sink, as a share of that. */
  readonly rises: Pair;
  readonly long: Pair;
  readonly sags: Pair;
  /** The first so much of a stalk has no leaves. */
  readonly bare: number;
  /** Half as wide as a stalk is where it begins and where it ends. */
  readonly stalk: Pair;
  /** Half as long and half as wide as the largest leaves are. No leaf is as long as its own stalk. */
  readonly leaf: Pair;
  /** How far a leaf turns away from its stalk where that begins, and where it ends. */
  readonly leans: Pair;
  /** How far the leaves of a pair stand up. Those that hang have less than 0. */
  readonly lifts: number;
  /** How long the leaves are at both ends of a stalk, beside the largest. */
  readonly tapers: Pair;
  /** What its leaves look like. Plants whose leaves lie in clumps say that themselves. */
  readonly outline: Outline;
}

const NONE: Pair = [0, 0];
const CLUMPED = {
  lies: 'in clumps',
  tall: 1,
  stalks: 0,
  leaves: 0,
  whorl: 0,
  rings: 0,
  forks: NONE,
  starts: NONE,
  spread: 0,
  rises: NONE,
  long: NONE,
  sags: NONE,
  bare: 0,
  stalk: NONE,
  leaf: [0.021, 0.013],
  leans: NONE,
  lifts: 0,
  tapers: [1, 1],
  outline: 'a blade',
} as const;
const STALKED = { ...CLUMPED, pictures: 2, lies: 'in pairs' } as const;

/**
 * The sorts of crowns. The pictures of the first come first, and those of the next behind them. The leaves of those that are
 * round or flat lie in clumps, and `leaves.wgsl` has the rule for them. The trees that stand in towns come first of all. Their
 * crowns are painted before any other (`PAINTED_FIRST`).
 */
export const GROWTHS = [
  { ...CLUMPED, name: 'round', pictures: 10 },
  {
    ...STALKED,
    name: 'fir',
    outline: 'a twig of needles',
    tall: 1.9,
    stalks: 96,
    leaves: 84,
    whorl: 8,
    starts: [1.86, -1.42],
    spread: 0.02,
    rises: [1.1, -0.26],
    long: [0.07, 1.0],
    sags: [-0.02, -0.13],
    bare: 0.05,
    stalk: [0.011, 0.003],
    leaf: [0.128, 0.032],
    leans: [1.05, 0.6],
    lifts: 0.05,
    tapers: [0.8, 0.45],
  },
  { ...CLUMPED, name: 'flat', pictures: 2, tall: 0.4 },
  {
    ...STALKED,
    name: 'palm',
    outline: 'a leaflet',
    stalks: 34,
    leaves: 150,
    starts: [0.26, 0.14],
    spread: 0.035,
    rises: [1.4, -0.32],
    long: [0.76, 0.95],
    sags: [0.22, 0.46],
    bare: 0.14,
    stalk: [0.017, 0.004],
    leaf: [0.15, 0.0105],
    leans: [1.05, 0.42],
    lifts: -0.3,
    tapers: [0.6, 0.4],
  },
  {
    ...STALKED,
    name: 'tree fern',
    outline: 'a comb',
    stalks: 26,
    leaves: 112,
    starts: [0.1, 0.02],
    spread: 0.05,
    rises: [1.3, 0.02],
    long: [0.78, 1.06],
    sags: [0.3, 0.55],
    bare: 0.12,
    stalk: [0.014, 0.004],
    leaf: [0.15, 0.03],
    leans: [1.38, 0.95],
    lifts: -0.06,
    tapers: [0.42, 0.16],
  },
  {
    ...STALKED,
    name: 'cycad',
    outline: 'a leaflet',
    stalks: 44,
    leaves: 150,
    starts: [0.08, -0.04],
    spread: 0.09,
    rises: [1.4, -0.18],
    long: [0.72, 0.98],
    sags: [0.06, 0.32],
    bare: 0.1,
    stalk: [0.013, 0.005],
    leaf: [0.105, 0.0085],
    leans: [1.15, 0.6],
    lifts: 0.4,
    tapers: [0.45, 0.45],
  },
  {
    ...STALKED,
    name: 'fern',
    outline: 'a comb',
    stalks: 26,
    leaves: 76,
    starts: [-0.42, -0.42],
    spread: 0.07,
    rises: [1.32, 0.46],
    long: [1.03, 1.05],
    sags: [0.32, 0.5],
    bare: 0.12,
    stalk: [0.011, 0.003],
    leaf: [0.115, 0.0145],
    leans: [1.4, 0.95],
    lifts: 0.04,
    tapers: [0.55, 0.1],
  },
  {
    ...STALKED,
    name: 'tussock',
    outline: 'grass',
    lies: 'as blades',
    stalks: 900,
    leaves: 9,
    starts: [-0.6, -0.6],
    spread: 0.36,
    rises: [1.5, 0.42],
    long: [1.21, 0.69],
    sags: [0.08, 0.42],
    leaf: [0.08, 0.0095],
    tapers: [0.8, 0.12],
  },
  {
    ...STALKED,
    name: 'scale tree',
    outline: 'a needle',
    lies: 'round',
    stalks: 93,
    leaves: 97,
    forks: [5, 2],
    starts: [-0.8, -0.8],
    rises: [1.2, 1.02],
    long: [0.49, 0.41],
    sags: [-0.06, -0.06],
    stalk: [0.066, 0.048],
    leaf: [0.074, 0.0052],
    leans: [0.95, 0.4],
    tapers: [0.7, 0.9],
  },
  {
    ...STALKED,
    name: 'horsetail',
    outline: 'a needle',
    lies: 'round',
    tall: 2.6,
    stalks: 112,
    leaves: 72,
    whorl: 8,
    rings: 8,
    starts: [2.46, -2.2],
    spread: 0.02,
    rises: [1.2, 0.45],
    long: [0.13, 1.02],
    sags: [0.02, 0.24],
    bare: 0.02,
    stalk: [0.01, 0.003],
    leaf: [0.062, 0.0062],
    leans: [0.95, 0.75],
    tapers: [1, 0.5],
  },
  {
    ...STALKED,
    name: 'araucaria',
    outline: 'a needle',
    lies: 'round',
    tall: 2,
    stalks: 91,
    leaves: 90,
    whorl: 7,
    starts: [1.86, -1.7],
    spread: 0.02,
    rises: [0.85, -0.16],
    long: [0.24, 1.02],
    sags: [-0.05, -0.2],
    bare: 0.05,
    stalk: [0.016, 0.007],
    leaf: [0.05, 0.016],
    leans: [0.72, 0.5],
    tapers: [0.8, 0.7],
  },
  {
    ...STALKED,
    name: 'cactus',
    outline: 'spines',
    lies: 'on ribs',
    tall: 2.6,
    stalks: 9,
    leaves: 896,
    stalk: [0.17, 0.16],
    leaf: [0.024, 0.024],
  },
  {
    ...STALKED,
    name: 'cushion',
    outline: 'a star',
    lies: 'on a cushion',
    tall: 0.6,
    stalks: 1,
    leaves: 4200,
    leaf: [0.034, 0.034],
  },
  {
    ...STALKED,
    name: 'forked stalks',
    outline: 'a cup',
    lies: 'at ends',
    stalks: 112,
    leaves: 1,
    forks: [3, 2],
    starts: [-0.8, -0.8],
    spread: 0.46,
    rises: [1.5, 1.16],
    long: [0.6, 0.48],
    sags: [0, 0],
    stalk: [0.013, 0.012],
    leaf: [0.036, 0.028],
    lifts: 0.5,
  },
  {
    ...STALKED,
    name: 'column',
    lies: 'on ribs',
    tall: 7,
    stalks: 1,
    leaves: 0,
    stalk: [0.86, 0.62],
  },
  {
    ...STALKED,
    name: 'flat sprays',
    outline: 'a comb',
    tall: 1.5,
    stalks: 84,
    leaves: 90,
    whorl: 6,
    starts: [1.18, -0.84],
    spread: 0.02,
    rises: [1.05, 0.02],
    long: [0.3, 0.95],
    sags: [0.02, 0.14],
    bare: 0.08,
    stalk: [0.014, 0.004],
    leaf: [0.17, 0.046],
    leans: [1.15, 0.7],
    tapers: [0.7, 0.4],
  },
] as const satisfies readonly Growth[];

export type NameOfGrowth = (typeof GROWTHS)[number]['name'];

/** So many pictures of crowns there are in all. */
export const PICTURES = GROWTHS.reduce((sum, { pictures }) => sum + pictures, 0);
/** So many of them are painted before the first tree is drawn. All others wait until one of their plants comes near. */
export const PAINTED_FIRST = 12;

/** What a stem looks like: long furrows, rings, scales in slanting rows, ribs with a knot here and there, or a felt of roots. */
export const BARKS = ['furrows', 'rings', 'scales', 'ribs', 'felt'] as const;

/** How a plant stands, by its height and by half of its width. */
export interface Stands {
  /** Half the height of its crown is so much of its height, and at least and at most so many halves of its width. */
  readonly crown: readonly [share: number, least: number, most: number];
  /** The middle of the crown lies so many halves of its height under the top, and over the ground at least so many halves of its width. */
  readonly middle: readonly [under: number, over: number];
  /** The stem ends so many halves of the crown's height over its middle. */
  readonly stem: number;
  /** Half as thick as the stem is in the middle of its height, in halves of the crown's width. With 0 there is none. */
  readonly thick: number;
  /** How much thicker it is where it comes out of the ground, and at its upper end. */
  readonly foot: number;
  readonly top: number;
  /** Whether it runs to a point, from 0 to 1. Then its top is nearer to a high lamp than its lowest branches are. */
  readonly leans: number;
  /** Whether no light comes through between its leaves. */
  readonly isSolid?: boolean;
}

export interface Plant {
  readonly name: string;
  readonly growth: NameOfGrowth;
  readonly stands: Stands;
  readonly bark: (typeof BARKS)[number];
  /** The colours of its stem and of its stalks. */
  readonly stem: Colour;
  readonly stalk: Colour;
  /** The colours of a leaf that is grown up, and of one that has just come out. */
  readonly green: Colour;
  readonly young: Colour;
  /** Which outlines its leaves have, where they lie in clumps. Chance says which of them a plant has. */
  readonly leaves: readonly Outline[];
  /** How many of its leaves it sheds in winter, from 0 to 1. */
  readonly sheds: number;
  /** What they turn to in autumn: what maples and oaks do, yellow alone, or straw, which stays on the plant. */
  readonly autumn: 'all colours' | 'yellow' | 'straw';
  /** What a leaf and a stalk are called on the list of parts, so that a recipe can say what each is made of. */
  readonly part: NameOfPart;
  readonly wood: NameOfPart;
}

const BROWN: Colour = [0.085, 0.068, 0.052];
const LEAF_GREEN: Colour = [0.072, 0.102, 0.034];
const NEEDLE_GREEN: Colour = [0.035, 0.062, 0.036];
const YOUNG_GREEN: Colour = [0.128, 0.168, 0.036];

const TREE: Stands = {
  // A crown takes up two thirds of a tree. One that is high and slender has a long crown, and no ball on a pole.
  crown: [1 / 3, 0.85, 2],
  middle: [1, 0.72],
  stem: 0,
  thick: 0.05,
  foot: 1.6,
  top: 0.35,
  leans: 0,
};
/** What has no stem stands on its own roots, so its picture is as high as itself. `share` and `under` say where it is there. */
const rooted = (share: number, under: number): Stands => {
  return { ...TREE, crown: [share, 0, 100], middle: [under, 0], stem: -1, thick: 0 };
};
const EVERGREEN = {
  stands: TREE,
  bark: 'furrows',
  stem: BROWN,
  stalk: BROWN,
  green: LEAF_GREEN,
  young: YOUNG_GREEN,
  leaves: ['a blade'],
  sheds: 0,
  autumn: 'all colours',
  part: 'leaf',
  wood: 'bark',
} as const;

/** Every look of a crowd that is a plant. `CROWDS` has the same names. */
export const PLANTS = [
  {
    ...EVERGREEN,
    name: 'broadleaf',
    growth: 'round',
    leaves: ['a blade', 'lobes', 'a feather'],
    sheds: 1,
  },
  {
    ...EVERGREEN,
    name: 'conifer',
    growth: 'fir',
    stands: { ...TREE, crown: [0.45, 1, 4], middle: [1, 0.8], stem: 0.1, thick: 0.045, top: 0.5, leans: 1 },
    stalk: [0.05, 0.046, 0.032],
    green: NEEDLE_GREEN,
    young: [0.06, 0.1, 0.045],
    part: 'needle',
  },
  {
    ...EVERGREEN,
    name: 'palm',
    growth: 'palm',
    stands: { ...TREE, crown: [1, 1, 1], middle: [0.86, 0.3], stem: 0.16, thick: 0.062, foot: 1.5, top: 0.8 },
    bark: 'rings',
    stem: [0.15, 0.125, 0.098],
    stalk: [0.2, 0.19, 0.07],
    green: [0.075, 0.118, 0.034],
    part: 'blade',
    wood: 'blade',
  },
  {
    ...EVERGREEN,
    name: 'tree fern',
    growth: 'tree fern',
    stands: {
      ...TREE,
      crown: [1, 0.95, 0.95],
      middle: [0.66, 0.3],
      stem: 0.05,
      thick: 0.075,
      foot: 1.5,
      top: 0.9,
    },
    bark: 'felt',
    stem: [0.062, 0.043, 0.03],
    stalk: [0.09, 0.075, 0.03],
    green: [0.06, 0.128, 0.03],
    part: 'frond',
    wood: 'frond',
  },
  {
    ...EVERGREEN,
    name: 'cycad',
    growth: 'cycad',
    stands: { ...TREE, crown: [1, 0.9, 0.9], middle: [0.8, 0.12], thick: 0.15, foot: 1.15, top: 0.95 },
    bark: 'scales',
    stem: [0.088, 0.066, 0.048],
    stalk: [0.13, 0.15, 0.05],
    green: [0.044, 0.088, 0.034],
    part: 'needle',
    wood: 'needle',
  },
  {
    ...EVERGREEN,
    name: 'fern',
    growth: 'fern',
    stands: rooted(1.22, 0.4),
    stalk: [0.1, 0.105, 0.034],
    green: [0.066, 0.106, 0.034],
    part: 'frond',
    wood: 'frond',
  },
  {
    ...EVERGREEN,
    name: 'tussock',
    growth: 'tussock',
    stands: rooted(0.847, 0.58),
    green: [0.172, 0.18, 0.086],
    young: [0.155, 0.185, 0.068],
    autumn: 'straw',
    part: 'blade',
    wood: 'blade',
  },
  {
    ...EVERGREEN,
    name: 'scale tree',
    growth: 'scale tree',
    stands: {
      ...TREE,
      crown: [0.2, 0.75, 1.3],
      middle: [0.96, 0.6],
      stem: -0.74,
      thick: 0.095,
      foot: 1.9,
      top: 0.72,
    },
    bark: 'scales',
    stem: [0.098, 0.088, 0.062],
    stalk: [0.09, 0.086, 0.052],
    green: [0.062, 0.112, 0.036],
    part: 'needle',
  },
  {
    ...EVERGREEN,
    name: 'giant horsetail',
    growth: 'horsetail',
    stands: {
      ...TREE,
      crown: [0.44, 1.2, 5],
      middle: [1, 0.8],
      stem: 0.95,
      thick: 0.06,
      foot: 1.1,
      top: 0.3,
      leans: 1,
    },
    bark: 'ribs',
    stem: [0.082, 0.1, 0.05],
    stalk: [0.08, 0.115, 0.046],
    green: [0.074, 0.142, 0.05],
    part: 'needle',
    wood: 'needle',
  },
  {
    ...EVERGREEN,
    name: 'araucaria',
    growth: 'araucaria',
    stands: { ...TREE, crown: [0.36, 1, 4], middle: [1, 0.8], stem: 0.9, thick: 0.055, top: 0.16, leans: 1 },
    green: [0.036, 0.074, 0.038],
    part: 'needle',
  },
  {
    ...EVERGREEN,
    name: 'umbrella tree',
    growth: 'flat',
    stands: { ...TREE, crown: [0.22, 0.3, 0.6], middle: [1, 0.5], stem: -0.9, thick: 0.034, top: 0.85 },
    stem: [0.1, 0.082, 0.06],
    green: [0.078, 0.104, 0.038],
    leaves: ['a feather'],
  },
  {
    ...EVERGREEN,
    name: 'cactus',
    growth: 'cactus',
    stands: { ...rooted(0.5, 1), leans: 1, isSolid: true },
    bark: 'ribs',
    stalk: [0.062, 0.1, 0.05],
    green: [0.36, 0.33, 0.24],
    part: 'spine',
    wood: 'leaf',
  },
  {
    ...EVERGREEN,
    name: 'rain forest tree',
    growth: 'round',
    stands: { ...TREE, crown: [0.22, 0.52, 0.8], foot: 3.2, top: 0.5 },
    stem: [0.15, 0.135, 0.11],
    green: [0.046, 0.092, 0.03],
    young: [0.13, 0.1, 0.045],
  },
  {
    ...EVERGREEN,
    name: 'bush',
    growth: 'round',
    stands: { ...TREE, crown: [0.56, 0.4, 1.4], middle: [1, 0.2], stem: -1, thick: 0 },
    green: [0.072, 0.098, 0.042],
  },
  {
    ...EVERGREEN,
    name: 'ginkgo',
    growth: 'round',
    stands: { ...TREE, crown: [0.36, 1, 2] },
    green: [0.09, 0.14, 0.04],
    leaves: ['a fan'],
    sheds: 1,
    autumn: 'yellow',
  },
  {
    ...EVERGREEN,
    name: 'moss cushion',
    growth: 'cushion',
    stands: { ...rooted(1.05, 0.95), isSolid: true },
    green: [0.072, 0.09, 0.033],
    young: [0.1, 0.116, 0.038],
    part: 'moss',
    wood: 'moss',
  },
  {
    ...EVERGREEN,
    name: 'forked stalks',
    growth: 'forked stalks',
    stands: rooted(0.714, 0.6),
    stalk: [0.07, 0.125, 0.036],
    green: [0.2, 0.1, 0.03],
    part: 'moss',
    wood: 'moss',
  },
  {
    ...EVERGREEN,
    name: 'prototaxites',
    growth: 'column',
    stands: { ...rooted(0.5, 1), leans: 1, isSolid: true },
    bark: 'felt',
    stalk: [0.21, 0.185, 0.14],
  },
  {
    ...EVERGREEN,
    name: 'archaeopteris',
    growth: 'flat sprays',
    stands: {
      ...TREE,
      crown: [0.4, 0.9, 2.6],
      middle: [1, 0.8],
      stem: 0.7,
      thick: 0.06,
      foot: 1.7,
      top: 0.24,
      leans: 0.7,
    },
    stalk: [0.09, 0.08, 0.044],
    green: [0.06, 0.116, 0.032],
    part: 'frond',
  },
  {
    ...EVERGREEN,
    name: 'cordaites',
    growth: 'round',
    stands: { ...TREE, crown: [0.26, 0.8, 1.7] },
    green: [0.058, 0.1, 0.038],
    leaves: ['a leaflet'],
  },
  {
    ...EVERGREEN,
    name: 'glossopteris',
    growth: 'round',
    stands: { ...TREE, crown: [0.42, 1.1, 2.8] },
    green: [0.078, 0.114, 0.036],
    leaves: ['a tongue'],
    sheds: 1,
    autumn: 'yellow',
  },
] as const satisfies readonly Plant[];

export type NameOfPlant = (typeof PLANTS)[number]['name'];

/** The first picture of a sort of crown among those of all sorts, and how many it has. */
export function picturesOf(growth: NameOfGrowth): { readonly first: number; readonly many: number } {
  const at = GROWTHS.findIndex(({ name }) => name === growth);
  const first = GROWTHS.slice(0, at).reduce((sum, { pictures }) => sum + pictures, 0);
  return { first, many: (GROWTHS[at] as Growth).pictures };
}

/** So many pictures of crowns have to be there, from the first on, before each sort of a crowd can be drawn. */
const TAKES: readonly number[] = CROWDS.map(({ name }) => {
  const plant = PLANTS.find((plant) => plant.name === name);
  if (!plant) return 0;
  const { first, many } = picturesOf(plant.growth);
  return first + many;
});

/** The same for one sort, by its place in CROWDS. */
export function crownsFor(look: number): number {
  return TAKES[look] ?? 0;
}

/** The sort of crown that a picture shows. */
export function growthIn(picture: number): Growth {
  let first = 0;
  for (const growth of GROWTHS) {
    first += growth.pictures;
    if (picture < first) return growth;
  }
  throw new Error(`There is no picture ${picture} of a crown.`);
}

/** The outlines that the leaves of a plant may have. */
export function outlinesOf({ growth, leaves }: Plant): readonly Outline[] {
  const own = growthNamed(growth);
  return own.lies === 'in clumps' ? leaves : [own.outline];
}

export function growthNamed(name: NameOfGrowth): Growth {
  return GROWTHS.find((growth) => growth.name === name) as Growth;
}

/**
 * How many halves of its width a crown is high in its picture, in halves of what a ball would be there. The eye looks down
 * at 45 degrees. `stretched` in `kit/shaders/trees.wgsl` says it for every plant.
 */
export function longOf(tall: number): number {
  return Math.sqrt((1 + tall * tall) / 2);
}

/** So many stalks any crown draws at most. Blades of grass have none. */
export const MOST_STALKS = Math.max(...GROWTHS.map((growth) => (growth.stalk[0] > 0 ? growth.stalks : 0)));

/** How many leaves and stalks a picture may have, whether it has all of them or not. */
export function countsOf({ stalks, leaves, lies }: Growth): {
  readonly stalks: number;
  readonly leaves: number;
} {
  return { stalks: lies === 'on a cushion' ? 0 : stalks, leaves: stalks * leaves };
}
