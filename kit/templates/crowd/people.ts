import {
  asPart,
  block,
  type Colour,
  type Cut,
  colourOf,
  type Face,
  level,
  mirrored,
  sides,
  skin,
  swinging,
} from './shapes.ts';

/* People on foot, and the lamps of a street. */

/** How somebody looks. What they wear over the rest is in a colour of their own. */
export interface Looks {
  readonly skin: Colour;
  readonly hair: Colour;
  readonly hasLongHair?: boolean;
  readonly legs: Colour;
  readonly shoes: Colour;
  /** How far down what they wear over the rest reaches. */
  readonly wears: 'jacket' | 'coat' | 'dress';
  readonly bag?: Colour;
}

/** Two blocks: legs, and a coat of the person's own up to the hair. */
export function personFromAfar({ hair, legs, wears }: Looks): readonly Face[] {
  const hem = wears === 'jacket' ? 0.77 : 0.5;
  // As long as two legs that swing are on average.
  return [
    ...sides(level([-0.16, 0.16, -0.18, 0.18], 0), level([-0.16, 0.16, -0.13, 0.13], hem), legs),
    ...block([-0.23, 0.23, -0.13, 0.13], [hem, 1.62], 'own', { high: [-0.11, 0.11, -0.09, 0.09], top: hair }),
  ];
}

/** What a coat is cut like, from its hem to the neck. */
const CUTS: Readonly<Record<Looks['wears'], readonly Cut[]>> = {
  jacket: [
    [[0, 0, 0.76], 0.186, 0.138],
    [[0, 0, 0.92], 0.176, 0.126],
  ],
  // The legs swing further under what is long, so it is wider from front to back.
  coat: [
    [[0, 0, 0.5], 0.212, 0.23],
    [[0, 0, 0.8], 0.186, 0.15],
  ],
  dress: [
    [[0, 0, 0.5], 0.24, 0.27],
    [[0, 0, 0.8], 0.182, 0.145],
  ],
};
const CHEST: readonly Cut[] = [
  [[0, 0, 1.04], 0.152, 0.108],
  [[0, 0.008, 1.2], 0.178, 0.12],
  [[0, -0.004, 1.31], 0.192, 0.108],
  [[0, -0.01, 1.37], 0.162, 0.088],
  [[0, -0.01, 1.405], 0.09, 0.066],
  [[0, -0.006, 1.428], 0.058, 0.057],
];

/** Legs that swing, a coat, a head and its hair, in few faces. */
export function personInAStreet(looks: Looks): readonly Face[] {
  const few = (cuts: readonly Cut[], ...which: readonly number[]) => which.map((at) => cuts[at] as Cut);
  const leg = [...skin(few(SHOE, 0, 3), looks.shoes, 4), ...skin(few(LEG, 0, 4), looks.legs, 4)];
  const arm = [...skin(few(HAND, 1, 3), looks.skin, 4), ...skin(few(SLEEVE, 0, 4, 6), 'own', 4)];
  return [
    ...swinging('right leg', leg),
    ...swinging('left leg', mirrored(leg)),
    ...swinging('right arm', arm),
    ...swinging('left arm', mirrored(arm)),
    ...skin([...CUTS[looks.wears], ...few(CHEST, 1, 2, 5)], 'own', 6),
    ...skin(NECK, looks.skin, 4),
    ...skin(few(HEAD, 0, 2, 4), looks.skin, 6),
    ...skin(few(HAIR, 0, 2, 3, 4), looks.hair, 6),
  ];
}

const SHOE: readonly Cut[] = [
  [[0.098, 0.036, 0], 0.044, 0.128],
  [[0.098, 0.036, 0.035], 0.045, 0.128],
  [[0.098, 0.002, 0.085], 0.042, 0.076],
  [[0.098, -0.014, 0.12], 0.036, 0.046],
];
const LEG: readonly Cut[] = [
  [[0.098, -0.014, 0.075], 0.05, 0.062],
  [[0.098, -0.014, 0.26], 0.058, 0.066],
  [[0.096, 0.004, 0.46], 0.062, 0.068],
  [[0.088, 0.006, 0.66], 0.072, 0.084],
  [[0.08, 0, 0.85], 0.074, 0.09],
];
const SLEEVE: readonly Cut[] = [
  [[0.254, 0, 0.83], 0.035, 0.04],
  [[0.25, -0.004, 0.96], 0.041, 0.046],
  [[0.243, -0.006, 1.09], 0.047, 0.052],
  [[0.224, -0.002, 1.24], 0.053, 0.06],
  [[0.196, -0.002, 1.33], 0.054, 0.062],
  [[0.166, -0.004, 1.375], 0.038, 0.044],
  [[0.12, -0.006, 1.385], 0, 0],
];
const HAND: readonly Cut[] = [
  [[0.254, 0.012, 0.675], 0.008, 0.012],
  [[0.255, 0.012, 0.715], 0.018, 0.03],
  [[0.256, 0.006, 0.78], 0.021, 0.04],
  [[0.254, 0, 0.84], 0.022, 0.028],
];
const NECK: readonly Cut[] = [
  [[0, -0.006, 1.39], 0.054, 0.054],
  [[0, 0.004, 1.49], 0.05, 0.054],
];
const HEAD: readonly Cut[] = [
  [[0, 0.05, 1.432], 0.022, 0.026],
  [[0, 0.036, 1.452], 0.046, 0.056],
  [[0, 0.022, 1.505], 0.064, 0.083],
  [[0, 0.014, 1.565], 0.071, 0.09],
  [[0, 0.004, 1.62], 0.062, 0.08],
];
const NOSE: readonly Cut[] = [
  [[0, 0.09, 1.494], 0.016, 0.036],
  [[0, 0.09, 1.506], 0.015, 0.036],
  [[0, 0.08, 1.556], 0.007, 0.026],
];
const HAIR: readonly Cut[] = [
  [[0, -0.044, 1.47], 0.056, 0.05],
  [[0, -0.026, 1.53], 0.077, 0.078],
  [[0, -0.01, 1.585], 0.08, 0.094],
  [[0, -0.004, 1.625], 0.064, 0.078],
  [[0, -0.004, 1.65], 0, 0],
];
const LONG_HAIR: readonly Cut[] = [
  [[0, -0.095, 1.26], 0.055, 0.026],
  [[0, -0.09, 1.36], 0.078, 0.04],
  [[0, -0.052, 1.46], 0.084, 0.064],
];
const BAG: readonly Cut[] = [
  [[0, -0.19, 0.93], 0.13, 0.075],
  [[0, -0.2, 0.98], 0.145, 0.09],
  [[0, -0.19, 1.24], 0.135, 0.085],
  [[0, -0.165, 1.33], 0.1, 0.05],
  [[0, -0.15, 1.35], 0, 0],
];

/** Close by they are round. Their legs and their arms swing. */
export function personCloseBy(looks: Looks): readonly Face[] {
  const leg = [...asPart('leather', skin(SHOE, looks.shoes)), ...skin(LEG, looks.legs)];
  const arm = [...skin(SLEEVE, 'own', 6), ...asPart('skin', skin(HAND, looks.skin, 6))];
  const head = [...skin(NECK, looks.skin), ...skin(HEAD, looks.skin, 12), ...skin(NOSE, looks.skin, 6)];
  const hair = skin(looks.hasLongHair ? [...LONG_HAIR, ...HAIR.slice(1)] : HAIR, looks.hair, 12);
  return asPart('cloth', [
    ...swinging('right leg', leg),
    ...swinging('left leg', mirrored(leg)),
    ...swinging('right arm', arm),
    ...swinging('left arm', mirrored(arm)),
    ...skin([...CUTS[looks.wears], ...CHEST], 'own', 12),
    ...asPart('skin', head),
    ...asPart('hair', hair),
    ...(looks.bag ? asPart('leather', skin(BAG, looks.bag)) : []),
  ]);
}

const POST = colourOf('#5a5c5a');

/** A post with an arm that reaches out over the street, to its left. */
export function streetLamp(): readonly Face[] {
  return [
    ...block([-0.09, 0.09, -0.09, 0.09], [0, 8.2], POST, { high: [-0.05, 0.05, -0.05, 0.05] }),
    ...block([-1.9, 0, -0.05, 0.05], [8.1, 8.22], POST),
    ...block([-2.05, -1.35, -0.16, 0.16], [7.98, 8.14], 'white lamp'),
  ];
}

/** The post, and the lamp on its arm. */
export function streetLampFromAfar(): readonly Face[] {
  const foot = level([-0.09, 0.09, -0.09, 0.09], 0);
  return [
    ...sides(foot, level([-0.06, 0.06, -0.06, 0.06], 8.2), POST),
    ...block([-2.05, 0, -0.12, 0.12], [8, 8.16], 'white lamp'),
  ];
}
