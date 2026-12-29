import {
  asPart,
  bar,
  block,
  type Colour,
  type Corner,
  colourOf,
  type Face,
  mirrored,
  type Slice,
  skin,
  swinging,
  tube,
} from './shapes.ts';

/*
 * Horses. Each stands with the middle of its body over its place and looks ahead. Its coat is the own paint of whatever it
 * goes with, and its legs swing: one before with the one behind on the other side.
 */

const DARK: Colour = [0.018, 0.013, 0.011];
export const HARNESS: Colour = [0.022, 0.014, 0.01];

const BODY: readonly Slice[] = [
  [[0, -0.88, 1.27], 0, 0],
  [[0, -0.82, 1.27], 0.18, 0.22],
  [[0, -0.62, 1.265], 0.285, 0.315],
  [[0, -0.32, 1.225], 0.285, 0.315],
  [[0, 0.02, 1.185], 0.315, 0.345],
  [[0, 0.38, 1.2], 0.29, 0.37],
  [[0, 0.64, 1.23], 0.24, 0.33],
  [[0, 0.82, 1.22], 0.13, 0.2],
  [[0, 0.88, 1.2], 0, 0],
];
const NECK: readonly Slice[] = [
  [[0, 0.38, 1.3], 0.17, 0.31],
  [[0, 0.72, 1.57], 0.125, 0.25],
  [[0, 0.96, 1.84], 0.092, 0.175],
  [[0, 1.08, 2.02], 0.075, 0.125],
];
const HEAD: readonly Slice[] = [
  [[0, 0.98, 2.1], 0, 0],
  [[0, 1.06, 2.04], 0.092, 0.115],
  [[0, 1.2, 1.91], 0.108, 0.135],
  [[0, 1.4, 1.73], 0.074, 0.092],
  [[0, 1.54, 1.6], 0.068, 0.074],
  [[0, 1.6, 1.55], 0, 0],
];
const MANE: readonly Slice[] = [
  [[0, 0.3, 1.56], 0.02, 0.03],
  [[0, 0.58, 1.79], 0.04, 0.07],
  [[0, 0.84, 2.0], 0.036, 0.06],
  [[0, 1.04, 2.15], 0.028, 0.036],
];
const TAIL: readonly Slice[] = [
  [[0, -0.8, 1.5], 0.04, 0.04],
  [[0, -0.94, 1.36], 0.065, 0.055],
  [[0, -1.0, 1.0], 0.085, 0.07],
  [[0, -0.98, 0.5], 0, 0],
];
/** A leg before and one behind, from the hoof up into the body. */
const FORE = [
  [[0.17, 0.53, 0.06], 0.052, 0.056],
  [[0.17, 0.51, 0.38], 0.044, 0.05],
  [[0.17, 0.52, 0.52], 0.06, 0.066],
  [[0.17, 0.51, 0.74], 0.068, 0.09],
  [[0.15, 0.46, 1.06], 0.1, 0.17],
] as const;
const HIND = [
  [[0.18, -0.72, 0.06], 0.054, 0.058],
  [[0.18, -0.75, 0.4], 0.046, 0.058],
  [[0.18, -0.76, 0.58], 0.056, 0.085],
  [[0.17, -0.67, 0.82], 0.082, 0.135],
  [[0.15, -0.56, 1.14], 0.13, 0.25],
] as const;

/** The legs of both sides. Those that lie across from each other swing together. */
function legs(leg: (cuts: typeof FORE | typeof HIND) => readonly Face[]): readonly Face[] {
  const [fore, hind] = [leg(FORE), leg(HIND)];
  return [
    ...swinging('first pair', [...fore, ...mirrored(hind)]),
    ...swinging('second pair', [...mirrored(fore), ...hind]),
  ];
}

export function horseCloseBy(): readonly Face[] {
  const ear = skin(
    [
      [[0.052, 1.02, 2.09], 0.024, 0.02],
      [[0.058, 1.03, 2.24], 0, 0],
    ],
    'own',
    4,
  );
  return asPart('hair', [
    ...tube(BODY, 'own', 12),
    ...tube(NECK, 'own', 10),
    ...tube(HEAD, 'own', 8),
    ...ear,
    ...mirrored(ear),
    ...tube(MANE, DARK, 4),
    ...tube(TAIL, DARK, 6),
    ...legs((cuts) => {
      const [[[right, ahead]]] = cuts;
      const hoof = skin(
        [
          [[right, ahead + 0.03, 0], 0.074, 0.09],
          [[right, ahead + 0.01, 0.12], 0.058, 0.066],
        ],
        DARK,
        6,
      );
      return [...hoof, ...skin(cuts, 'own', 6)];
    }),
  ]);
}

export function horseInAStreet(): readonly Face[] {
  const few = (slices: readonly Slice[], ...which: readonly number[]) =>
    which.map((at) => slices[at] as Slice);
  return [
    ...tube(few(BODY, 1, 2, 5, 7), 'own', 6),
    ...tube(few(NECK, 0, 3), 'own', 4),
    ...tube([[[0, 0.94, 2.12], 0.07, 0.1], ...few(HEAD, 2, 5)], 'own', 4),
    ...tube(few(MANE, 0, 3), DARK, 4),
    ...tube(few(TAIL, 0, 2, 3), DARK, 4),
    ...legs((cuts) => skin([cuts[0], cuts[4]], 'own', 4)),
  ];
}

/** Two blocks: its body, and its neck with the head. */
export function horseFromAfar(): readonly Face[] {
  return [
    ...block([-0.27, 0.27, -0.86, 0.72], [0.3, 1.55], 'own'),
    ...block([-0.1, 0.1, 0.55, 1.1], [1.3, 2], 'own', { high: [-0.09, 0.09, 0.8, 1.45] }),
  ];
}

/** What a horse wears that draws something: a collar, a band round it, and a bridle. */
export function harness(): readonly Face[] {
  const collar: readonly Slice[] = [
    [[0, 0.44, 1.38], 0.215, 0.37],
    [[0, 0.55, 1.46], 0.2, 0.34],
  ];
  const girth: readonly Slice[] = [
    [[0, 0.1, 1.19], 0.325, 0.362],
    [[0, 0.2, 1.193], 0.322, 0.368],
  ];
  const strap: readonly Slice[] = [
    [[0, -0.55, 1.258], 0.3, 0.33],
    [[0, -0.48, 1.25], 0.3, 0.33],
  ];
  const cheek = block([0.095, 0.125, 1.12, 1.25], [1.86, 2.0], HARNESS);
  return asPart('leather', [
    ...tube(collar, HARNESS, 10),
    ...tube(girth, HARNESS, 12),
    ...tube(strap, HARNESS, 12),
    ...cheek,
    ...mirrored(cheek),
    ...bar([0, 0.2, 1.56], [0, -0.8, 1.52], 0.035, HARNESS),
  ]);
}

/** The straps by which a horse draws, from its collar back to what it draws. They end so far behind it and so high. */
export function traces([behind, up]: readonly [number, number]): readonly Face[] {
  const one = bar([0.25, 0.52, 1.22], [0.27, behind, up], 0.03, HARNESS);
  return asPart('leather', [...one, ...mirrored(one)]);
}

/** The lines from a bit to the hands of whoever drives. */
export function reins(hands: Corner): readonly Face[] {
  const [right, ahead, up] = hands;
  const one = [
    ...bar([0.07, 1.46, 1.66], [0.2, 0.55, 1.72], 0.014, HARNESS),
    ...bar([0.2, 0.55, 1.72], [right + 0.05, ahead, up], 0.014, HARNESS),
  ];
  const other = [
    ...bar([-0.07, 1.46, 1.66], [-0.2, 0.55, 1.72], 0.014, HARNESS),
    ...bar([-0.2, 0.55, 1.72], [right - 0.05, ahead, up], 0.014, HARNESS),
  ];
  return asPart('leather', [...one, ...other]);
}

/** The colours of horses, and how many of sixteen have each. */
export const COATS: readonly (readonly [Colour, number])[] = [
  [colourOf('#5b3a26'), 5],
  [colourOf('#7c4a2a'), 3],
  [colourOf('#2b221d'), 3],
  [colourOf('#8d8a83'), 2],
  [colourOf('#c4bfb2'), 1],
  [colourOf('#96764c'), 1],
  [colourOf('#43302a'), 1],
];
