import { hat, type NameOfHat } from './hats.ts';
import {
  asPart,
  block,
  type Colour,
  type Corner,
  type Cut,
  colourOf,
  type Face,
  level,
  mirrored,
  moved,
  type Paint,
  sides,
  skin,
  swinging,
  tube,
} from './shapes.ts';

/* People on foot, and the lamps of a street. */

/** How somebody looks. What they wear over the rest is in a colour of their own. */
export interface Looks {
  readonly skin: Colour;
  readonly hair: Colour;
  readonly hasLongHair?: boolean;
  readonly legs: Colour;
  /** The colour of the legs from the knee down, where the rest of what covers them ends there. */
  readonly stockings?: Colour;
  readonly shoes: Colour;
  /** How far down what they wear over the rest reaches. A gown and a hoop come down to the ground, and hide the legs. */
  readonly wears: 'jacket' | 'coat' | 'dress' | 'gown' | 'hoop';
  readonly bag?: Colour;
  readonly hat?: { readonly sort: NameOfHat; readonly paint: Colour };
  /** The colour of a cloth round the shoulders. */
  readonly shawl?: Colour;
}

/** Whether what somebody wears hides their legs. */
function hidesLegs({ wears }: Looks): boolean {
  return wears === 'gown' || wears === 'hoop';
}

/** Two blocks: legs, and a coat of the person's own up to the hair. A hat lies on top as one face more. */
export function personFromAfar(looks: Looks): readonly Face[] {
  const { hair, legs, wears, shawl = 'own' } = looks;
  const top = looks.hat?.paint ?? hair;
  const wide = looks.hat && hat(looks.hat.sort, looks.hat.paint, 4);
  const over = wide ? wide.filter(({ round }) => (round?.[0]?.[2] ?? 0) > 0).slice(0, 4) : [];
  if (hidesLegs(looks)) {
    const hem = wears === 'hoop' ? 0.42 : 0.3;
    return [
      ...sides(level([-hem, hem, -hem, hem], 0), level([-0.13, 0.13, -0.11, 0.11], 1), 'own'),
      ...block([-0.19, 0.19, -0.12, 0.12], [1, 1.62], shawl, { high: [-0.1, 0.1, -0.09, 0.09], top }),
      ...over,
    ];
  }
  const hem = wears === 'jacket' ? 0.77 : 0.5;
  // As long as two legs that swing are on average.
  return [
    ...sides(level([-0.16, 0.16, -0.18, 0.18], 0), level([-0.16, 0.16, -0.13, 0.13], hem), legs),
    ...block([-0.23, 0.23, -0.13, 0.13], [hem, 1.62], 'own', { high: [-0.11, 0.11, -0.09, 0.09], top }),
    ...over,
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
  gown: [
    [[0, -0.03, 0.015], 0.33, 0.37],
    [[0, -0.02, 0.45], 0.27, 0.29],
    [[0, -0.01, 0.86], 0.185, 0.165],
  ],
  hoop: [
    [[0, -0.02, 0.015], 0.43, 0.435],
    [[0, -0.02, 0.3], 0.4, 0.41],
    [[0, -0.01, 0.66], 0.31, 0.32],
    [[0, 0, 0.92], 0.165, 0.14],
  ],
};
/** A cloth that lies round the shoulders. */
const SHAWL: readonly Cut[] = [
  [[0, -0.03, 1.02], 0.3, 0.2],
  [[0, -0.02, 1.2], 0.262, 0.166],
  [[0, -0.014, 1.33], 0.222, 0.128],
  [[0, -0.01, 1.4], 0.12, 0.085],
  [[0, -0.01, 1.435], 0.06, 0.06],
];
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
  const { stockings = looks.legs } = looks;
  const leg = [
    ...skin(few(SHOE, 0, 3), looks.shoes, 4),
    ...skin(few(LEG, 0, 2), stockings, 4),
    ...skin(few(LEG, 2, 4), looks.legs, 4),
  ];
  const arm = [...skin(few(HAND, 1, 3), looks.skin, 4), ...skin(few(SLEEVE, 0, 4, 6), 'own', 4)];
  return [
    ...(hidesLegs(looks) ? [] : [...swinging('right leg', leg), ...swinging('left leg', mirrored(leg))]),
    ...swinging('right arm', arm),
    ...swinging('left arm', mirrored(arm)),
    ...skin([...CUTS[looks.wears], ...few(CHEST, 1, 2, 5)], 'own', 6),
    ...(looks.shawl ? skin(few(SHAWL, 0, 2, 4), looks.shawl, 6) : []),
    ...skin(NECK, looks.skin, 4),
    ...skin(few(HEAD, 0, 2, 4), looks.skin, 6),
    ...(looks.hat ? hat(looks.hat.sort, looks.hat.paint, 6) : skin(few(HAIR, 0, 2, 3, 4), looks.hair, 6)),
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
  const leg = [
    ...asPart('leather', skin(SHOE, looks.shoes)),
    ...skin(LEG.slice(0, 3), looks.stockings ?? looks.legs),
    ...skin(LEG.slice(2), looks.legs),
  ];
  const arm = [...skin(SLEEVE, 'own', 6), ...asPart('skin', skin(HAND, looks.skin, 6))];
  return asPart('cloth', [
    ...(hidesLegs(looks) ? [] : [...swinging('right leg', leg), ...swinging('left leg', mirrored(leg))]),
    ...swinging('right arm', arm),
    ...swinging('left arm', mirrored(arm)),
    ...skin([...CUTS[looks.wears], ...CHEST], 'own', 12),
    ...(looks.shawl ? skin(SHAWL, looks.shawl, 12) : []),
    ...headOf(looks),
    ...(looks.bag ? asPart('leather', skin(BAG, looks.bag)) : []),
  ]);
}

/** A head close by, with its hair and what lies on that. */
function headOf(looks: Looks): readonly Face[] {
  const head = [...skin(NECK, looks.skin), ...skin(HEAD, looks.skin, 12), ...skin(NOSE, looks.skin, 6)];
  // A hat hides the hair over it.
  const over = looks.hat ? HAIR.slice(0, 3) : HAIR;
  const hair = skin(looks.hasLongHair ? [...LONG_HAIR, ...over.slice(1)] : over, looks.hair, 12);
  return [
    ...asPart('skin', head),
    ...asPart('hair', hair),
    ...(looks.hat ? hat(looks.hat.sort, looks.hat.paint) : []),
  ];
}

/** How high over what they sit on the ground of somebody who stood would lie: their hips are at the height of the seat. */
const SEAT = 0.8;

type Leg = readonly [hip: Corner, knee: Corner, shin: Corner, foot: Corner, toe: Corner];

/**
 * Somebody who sits, from the seat up, with both hands before them. Whoever drives has their legs ahead, and whoever rides
 * has one on each side of the horse.
 */
export function driver(looks: Looks, coat: Paint, rides = false): readonly Face[] {
  const [hip, knee, shin, foot, toe]: Leg = rides
    ? [
        [0.1, 0, 0.09],
        [0.33, 0.26, -0.12],
        [0.35, 0.22, -0.24],
        [0.35, 0.06, -0.62],
        [0.35, 0.12, -0.7],
      ]
    : [
        [0.1, -0.04, 0.09],
        [0.12, 0.42, 0.11],
        [0.12, 0.5, 0.02],
        [0.12, 0.54, -0.36],
        [0.12, 0.6, -0.42],
      ];
  const thigh = [
    [hip, 0.085, 0.085],
    [knee, 0.066, 0.07],
    [shin, 0.056, 0.06],
    [foot, 0.05, 0.052],
  ] as const;
  const shoe = [
    [toe, 0.045, 0.12],
    [[toe[0], toe[1] - 0.04, toe[2] + 0.09], 0.042, 0.07],
  ] as const;
  const leg = [...tube(thigh, looks.legs, 6), ...asPart('leather', skin(shoe, looks.shoes, 6))];
  const arm = [
    ...tube(
      [
        [[0.19, -0.01, 0.56], 0.058, 0.062],
        [[0.25, 0.06, 0.3], 0.05, 0.054],
        [[0.17, 0.3, 0.27], 0.042, 0.044],
      ],
      coat,
      6,
    ),
    ...asPart(
      'skin',
      tube(
        [
          [[0.18, 0.28, 0.27], 0.036, 0.034],
          [[0.13, 0.38, 0.28], 0, 0],
        ],
        looks.skin,
        5,
      ),
    ),
  ];
  const above = [...skin([[[0, 0, 0.8], 0.19, 0.16], ...CHEST], coat, 12), ...headOf(looks)];
  return asPart('cloth', [
    ...leg,
    ...mirrored(leg),
    ...arm,
    ...mirrored(arm),
    ...moved(above, [0, 0, -SEAT]),
  ]);
}

export function driverInAStreet(looks: Looks, coat: Paint, rides = false): readonly Face[] {
  const above = [
    ...skin([[[0, 0, 0.8], 0.19, 0.16], CHEST[1] as Cut, CHEST[2] as Cut, CHEST[5] as Cut], coat, 5),
    ...skin([HEAD[1], HEAD[3], HEAD[4]] as readonly Cut[], looks.skin, 5),
    ...(looks.hat
      ? hat(looks.hat.sort, looks.hat.paint, 5)
      : skin([HAIR[0], HAIR[2], HAIR[4]] as readonly Cut[], looks.hair, 5)),
  ];
  const legs = rides
    ? block([-0.4, 0.4, -0.02, 0.24], [-0.6, 0.12], looks.legs, { high: [-0.17, 0.17, -0.1, 0.18] })
    : block([-0.19, 0.19, 0, 0.55], [-0.35, 0.16], looks.legs);
  return [...legs, ...moved(above, [0, 0, -SEAT])];
}

export function driverFromAfar(looks: Looks, coat: Paint): readonly Face[] {
  const top = looks.hat?.paint ?? looks.hair;
  return block([-0.22, 0.22, -0.16, 0.3], [0, 0.86], coat, { high: [-0.12, 0.12, -0.12, 0.12], top });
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

const IRON = colourOf('#3b403d');

/** A post of iron with a flame in a lantern on top. */
export function gasLamp(): readonly Face[] {
  const post = [
    [[0, 0, 0], 0.15, 0.15],
    [[0, 0, 0.3], 0.11, 0.11],
    [[0, 0, 0.42], 0.055, 0.055],
    [[0, 0, 2.75], 0.036, 0.036],
    [[0, 0, 2.95], 0.075, 0.075],
  ] as const;
  const [low, high] = [
    [-0.095, 0.095, -0.095, 0.095],
    [-0.17, 0.17, -0.17, 0.17],
  ] as const;
  return [
    ...skin(post, IRON, 8),
    ...block([-0.2, 0.2, -0.02, 0.02], [2.6, 2.64], IRON),
    ...block(low, [2.95, 3.36], 'white lamp', { high }),
    ...block([-0.19, 0.19, -0.19, 0.19], [3.36, 3.52], IRON, { high: [-0.05, 0.05, -0.05, 0.05] }),
    ...block([-0.03, 0.03, -0.03, 0.03], [3.52, 3.62], IRON),
  ];
}

export function gasLampFromAfar(): readonly Face[] {
  const foot = level([-0.07, 0.07, -0.07, 0.07], 0);
  return [
    ...sides(foot, level([-0.04, 0.04, -0.04, 0.04], 2.95), IRON),
    ...block([-0.12, 0.12, -0.12, 0.12], [2.95, 3.6], 'white lamp', { top: IRON }),
  ];
}
