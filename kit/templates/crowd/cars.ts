import {
  block,
  type Colour,
  type Corner,
  colourOf,
  type Face,
  level,
  madeOf,
  mirrored,
  type Paint,
  type Reach,
  type Ring,
  sides,
  smoothed,
  within,
} from './shapes.ts';

/* Cars, vans and buses. The paint of the body is the one that each has of its own. */

const TYRE: Colour = [0.003, 0.003, 0.0035];
const TRIM: Colour = [0.012, 0.013, 0.015];
const HUB = colourOf('#969694');

/** A slab between two heights that is as far to the left as to the right. */
type Slab = readonly [back: number, front: number, half: number];

const across = ([back, front, half]: Slab): Reach => [-half, half, back, front];

/** A car from afar: its body, and the windows round a roof. */
export function carFromAfar(): readonly Face[] {
  return [
    ...block(across([-2.3, 2.3, 0.92]), [0.1, 0.88], 'own'),
    ...block(across([-1.55, 1.05, 0.84]), [0.88, 1.44], 'glass', {
      high: across([-1.05, 0.35, 0.68]),
      top: 'own',
    }),
  ];
}

/** The same with its wheels and its lamps. */
export function carInAStreet(): readonly Face[] {
  return [
    ...block(across([-2.2, 2.2, 0.86]), [0.02, 0.3], TYRE),
    ...block(across([-2.3, 2.3, 0.92]), [0.28, 0.86], 'own', { high: across([-2.25, 2.22, 0.9]) }),
    ...block(across([-1.55, 1.05, 0.84]), [0.86, 1.42], 'glass', {
      high: across([-1.05, 0.35, 0.68]),
      top: 'own',
    }),
    ...lamps([-2.32, 2.32], [0.42, 0.82], [0.54, 0.76]),
  ];
}

/** Two white lamps before it and two red ones behind it. */
function lamps(
  [back, front]: readonly [number, number],
  [near, far]: readonly [number, number],
  [low, high]: readonly [number, number],
): readonly Face[] {
  const right: readonly Face[] = [
    {
      corners: [
        [far, front, low],
        [near, front, low],
        [near, front, high],
        [far, front, high],
      ],
      paint: 'white lamp',
    },
    {
      corners: [
        [near, back, low],
        [far, back, low],
        [far, back, high],
        [near, back, high],
      ],
      paint: 'red lamp',
    },
  ];
  return [...right, ...mirrored(right)];
}

/** How high the body of a car is, and half as wide as it is, from its back to its front. */
const HIGH = [
  [-2.3, 0.56],
  [-2.24, 0.8],
  [-2.05, 0.9],
  [-1.55, 0.95],
  [1, 0.97],
  [1.6, 0.9],
  [2.02, 0.8],
  [2.22, 0.66],
  [2.3, 0.5],
] as const;
const HALF = [
  [-2.3, 0.66],
  [-2.18, 0.82],
  [-1.7, 0.9],
  [0, 0.92],
  [1.6, 0.9],
  [2.12, 0.8],
  [2.3, 0.6],
] as const;
/** The places of its ribs. */
const RIBS = [-2.3, -2.24, -2.05, -1.75, -1.1, 0, 1, 1.6, 2.02, 2.22, 2.3];

/** What a list of places and heights says for a place between two of them. */
function between(list: readonly (readonly [number, number])[], place: number): number {
  const next = list.findIndex(([at]) => at >= place);
  const [to, from] = [list[next] ?? list.at(-1), list[next - 1]];
  if (!to) return 0;
  if (!from) return to[1];
  return from[1] + ((to[1] - from[1]) * (place - from[0])) / (to[0] - from[0]);
}

/** A cut through the body, on its right side from the foot up. */
function rib(place: number): Ring {
  const [half, high] = [between(HALF, place), between(HIGH, place)];
  const cut: readonly (readonly [number, number])[] = [
    [0.93 * half, 0.24],
    [half, 0.4],
    [half, 0.72 * high],
    [0.97 * half, high - 0.07],
    [0.88 * half, high],
  ];
  return cut.map(([right, up]) => [right, place, Math.min(up, high)]);
}

/** Close by: a body drawn through ribs, a cabin with panes between posts, wheels, doors and lamps. */
export function carCloseBy(): readonly Face[] {
  const body = [...flank(), ...mirrored(flank()), ...bonnetAndRoof()];
  const right = [...cabinSide(), ...wheel(-1.4), ...wheel(1.42), ...fittings()];
  return [...smoothed(body), ...right, ...mirrored(right), ...ends()];
}

/** A lit sign on the roof tells a cab from the other cars. */
export function cab(car: readonly Face[]): readonly Face[] {
  return [
    ...car,
    ...block([-0.34, 0.34, -0.42, -0.2], [1.43, 1.56], 'white lamp', { high: [-0.3, 0.3, -0.38, -0.24] }),
  ];
}

/** The right side of the body, from rib to rib. */
function flank(): readonly Face[] {
  return RIBS.slice(1).flatMap((place, at) => {
    const [back, front] = [rib(RIBS[at] as number), rib(place)];
    return [1, 2, 3, 4].map((up): Face => {
      const [one, two] = [back[up - 1], front[up - 1]] as [Corner, Corner];
      const [three, four] = [front[up], back[up]] as [Corner, Corner];
      return { corners: [one, two, three, four], paint: up === 1 ? TRIM : 'own' };
    });
  });
}

/** What is flat on top runs right across the car, from its back to its front. Between the two it is a little arched. */
function arched(ring: Ring, rise: number): readonly Face[] {
  const at = (which: number, share: number): Corner => {
    const [half, ahead, up] = ring[which] as Corner;
    const isEnd = which === 0 || which === ring.length - 1;
    return [half * share, ahead, up + (isEnd ? 0 : rise * (1 - share * share))];
  };
  return ring.slice(1).flatMap((_, back) => {
    return [-1, -1 / 3, 1 / 3].map((left): Face => {
      const right = left + 2 / 3;
      return {
        corners: [at(back, left), at(back, right), at(back + 1, right), at(back + 1, left)],
        paint: 'own',
      };
    });
  });
}

/** The corners of the cabin on its right side: where the panes begin, and where the roof does, from back to front. */
const PANES: Ring = [
  [0.8, -1.62, 0.95],
  [0.81, -0.28, 0.975],
  [0.78, 1.12, 0.96],
];
const ROOF: Ring = [
  [0.6, -1.12, 1.4],
  [0.62, -0.36, 1.44],
  [0.6, 0.32, 1.41],
];

function bonnetAndRoof(): readonly Face[] {
  return [
    ...arched(
      RIBS.map((place) => rib(place)[4] as Corner),
      0.035,
    ),
    ...arched(ROOF, 0.03),
  ];
}

/** A pane within a frame. The frame is painted, and the pane lies on it. */
function pane(corners: Face['corners'], frame: number): readonly Face[] {
  const [one, two, three, four] = corners;
  const mix = (from: Corner, to: Corner, share: number): Corner => [
    from[0] + share * (to[0] - from[0]),
    from[1] + share * (to[1] - from[1]),
    from[2] + share * (to[2] - from[2]),
  ];
  const out = outOf(corners);
  const place = (along: number, up: number): Corner => {
    const [right, ahead, high] = mix(mix(one, two, along), mix(four, three, along), up);
    return [right + 0.012 * out[0], ahead + 0.012 * out[1], high + 0.012 * out[2]];
  };
  const [low, high] = [frame, 1 - frame];
  return [
    { corners, paint: 'own' },
    { corners: [place(low, low), place(high, low), place(high, high), place(low, high)], paint: 'glass' },
  ];
}

/** The way out of a face, 1 m long. */
function outOf([one, two, three]: Face['corners']): Corner {
  const [a, b] = [
    [two[0] - one[0], two[1] - one[1], two[2] - one[2]],
    [three[0] - one[0], three[1] - one[1], three[2] - one[2]],
  ] as [Corner, Corner];
  const out: Corner = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const long = Math.hypot(...out);
  return [out[0] / long, out[1] / long, out[2] / long];
}

function cabinSide(): readonly Face[] {
  return [1, 2].flatMap((at) => {
    const [back, front] = [PANES[at - 1], PANES[at]] as [Corner, Corner];
    const [over, before] = [ROOF[at - 1], ROOF[at]] as [Corner, Corner];
    return pane([back, front, before, over], 0.1);
  });
}

/** The panes before and behind, and the two ends of the body. */
function ends(): readonly Face[] {
  const left = ([right, ahead, up]: Corner): Corner => [-right, ahead, up];
  const [backPane, frontPane] = [PANES[0], PANES[2]] as [Corner, Corner];
  const [backRoof, frontRoof] = [ROOF[0], ROOF[2]] as [Corner, Corner];
  const [back, front] = [rib(RIBS[0] as number), rib(RIBS.at(-1) as number)];
  return [
    ...pane([frontPane, left(frontPane), left(frontRoof), frontRoof], 0.06),
    ...pane([left(backPane), backPane, backRoof, left(backRoof)], 0.07),
    ...within([...back, ...back.map(left).reverse()], 'own'),
    ...within([...front.map(left), ...front.toReversed()], 'own'),
    ...plate([-2.31, -1], [0.26, 0.4, 0.51], PLATE),
    ...plate([2.31, 1], [0.44, 0.34, 0.47], TRIM),
  ];
}

const PLATE = colourOf('#d8d6cc');

/** Something flat on the back or the front of a car: where that is and which way it looks, and half its width and heights. */
function plate(
  [ahead, looks]: readonly [number, -1 | 1],
  [half, low, high]: readonly [number, number, number],
  paint: Paint,
): readonly Face[] {
  const [one, other] = [-looks * -half, -looks * half];
  return [
    {
      corners: [
        [one, ahead, low],
        [other, ahead, low],
        [other, ahead, high],
        [one, ahead, high],
      ],
      paint,
    },
  ];
}

/**
 * A wheel on the right side of a body that is so wide on that side, with its tyre, its hub and the dark of the arch over
 * it. Nobody sees what it rolls on.
 */
function wheel(ahead: number, half = 0.92, radius = 0.325): readonly Face[] {
  const ring = (share: number, right: number): Ring => {
    return Array.from({ length: 12 }, (_, at): Corner => {
      const turn = (at / 12) * 2 * Math.PI;
      const up = radius + share * radius * Math.sin(turn);
      return [right, ahead + share * radius * Math.cos(turn), Math.max(up, 0)];
    });
  };
  const [inside, outside] = [ring(1, half - 0.18), ring(1, half + 0.025)];
  return [
    ...within(ring(1.23, half + 0.005), TRIM),
    ...madeOf('rubber', [
      ...sides(inside, outside, TYRE).filter(({ corners }) => outOf(corners)[2] > -0.5),
      ...within(outside, TYRE),
    ]),
    ...within(ring(0.65, half + 0.035), HUB),
  ];
}

/** The lines of the doors, the lamps and the mirror of the right side. */
function fittings(): readonly Face[] {
  const doors = [-1.02, -0.3, 0.98].map((ahead): Face => {
    const [back, front] = [ahead - 0.011, ahead + 0.011];
    return {
      corners: [
        [0.925, back, 0.4],
        [0.925, front, 0.4],
        [0.925, front, 0.88],
        [0.925, back, 0.88],
      ],
      paint: TRIM,
    };
  });
  return [
    ...doors,
    {
      corners: [
        [0.76, 2.235, 0.6],
        [0.5, 2.29, 0.6],
        [0.5, 2.255, 0.74],
        [0.74, 2.19, 0.74],
      ],
      paint: 'white lamp',
    },
    {
      corners: [
        [0.5, -2.3, 0.64],
        [0.78, -2.275, 0.64],
        [0.78, -2.235, 0.82],
        [0.5, -2.27, 0.82],
      ],
      paint: 'red lamp',
    },
    ...block([0.86, 1.04, 0.92, 1.06], [0.96, 1.1], 'own'),
  ];
}

/** A van close by, on its wheels, with panes in a frame. */
export function vanCloseBy(): readonly Face[] {
  const right = [...wheel(-1.75, 0.98, 0.35), ...wheel(1.95, 0.98, 0.35), ...doorsOfVan()];
  return [
    ...block(across([-2.93, 2.93, 0.95]), [0.22, 0.42], TRIM),
    ...block(across([-2.95, 2.95, 0.98]), [0.4, 1.05], 'own', { high: across([-2.95, 2.86, 0.98]) }),
    ...block(across([-2.95, 1.7, 0.98]), [1.05, 2.25], 'own', { high: across([-2.9, 1.25, 0.92]) }),
    ...block(across([1.68, 2.6, 0.92]), [1.05, 2.15], 'own', { high: across([1.24, 1.45, 0.86]) }),
    ...pane(
      [
        [0.92, 2.6, 1.05],
        [-0.92, 2.6, 1.05],
        [-0.86, 1.45, 2.15],
        [0.86, 1.45, 2.15],
      ],
      0.05,
    ),
    ...right,
    ...mirrored(right),
    ...plate([-2.97, -1], [0.26, 0.5, 0.62], PLATE),
    ...plate([2.96, 1], [0.5, 0.5, 0.7], TRIM),
    ...lamps([-2.97, 2.97], [0.62, 0.9], [0.62, 0.85]),
  ];
}

/** The pane beside whoever drives a van, and the lines of its doors, on its right side. */
function doorsOfVan(): readonly Face[] {
  const line = (ahead: number, low: number, high: number): Face => ({
    corners: [
      [0.987, ahead - 0.012, low],
      [0.987, ahead + 0.012, low],
      [0.987, ahead + 0.012, high],
      [0.987, ahead - 0.012, high],
    ],
    paint: TRIM,
  });
  const beside: Face = {
    corners: [
      [0.945, 1.76, 1.14],
      [0.935, 2.4, 1.14],
      [0.885, 1.62, 1.98],
      [0.895, 1.42, 1.98],
    ],
    paint: 'glass',
  };
  return [beside, line(1.66, 0.5, 1.04), line(0.3, 0.5, 1.04), line(-1.1, 0.5, 1.04)];
}

/** A van is one block with a short nose. */
export function van(): readonly Face[] {
  return [
    ...block(across([-2.8, 2.8, 0.9]), [0.02, 0.34], TYRE),
    ...block(across([-2.95, 2.95, 0.98]), [0.32, 1.05], 'own'),
    ...block(across([-2.95, 1.7, 0.98]), [1.05, 2.25], 'own', { high: across([-2.9, 1.25, 0.92]) }),
    ...block(across([1.69, 2.6, 0.9]), [1.05, 2.15], 'glass', {
      high: across([1.24, 1.45, 0.84]),
      top: 'own',
    }),
    ...lamps([-2.97, 2.97], [0.5, 0.9], [0.6, 0.85]),
  ];
}

/** The same from afar: its body, and a nose that is glass on top. */
export function vanFromAfar(): readonly Face[] {
  return [
    ...block(across([-2.95, 1.7, 0.98]), [0.2, 2.25], 'own', { high: across([-2.9, 1.25, 0.92]) }),
    ...block(across([1.7, 2.95, 0.96]), [0.2, 1.05], 'own', { high: across([1.5, 2.8, 0.9]), top: 'glass' }),
  ];
}

/** A bus close by: one window after another along its sides, its doors on the right, and its wheels. */
export function busCloseBy(): readonly Face[] {
  const [plant, top]: readonly [Paint, Paint] = [colourOf('#8f938f'), colourOf('#c9ccc8')];
  const beside = (from: number, to: number, low: number, high: number): Face => ({
    corners: [
      [1.285, from, low],
      [1.285, to, low],
      [1.285, to, high],
      [1.285, from, high],
    ],
    paint: 'glass',
  });
  // The fifth window and the last one are doors on the right.
  const windows = Array.from({ length: 8 }, (_, at) => [-5.75 + 1.42 * at, -4.45 + 1.42 * at] as const);
  const panes = windows.map(([from, to]) => beside(from, to, 1.35, 2.4));
  const right = windows.flatMap(([from, to], at) => {
    if (at !== 4 && at !== 7) return [panes[at] as Face];
    return [beside(from, from + 0.62, 0.5, 2.5), beside(to - 0.62, to, 0.5, 2.5)];
  });
  const wheels = [...wheel(-3.3, 1.27, 0.48), ...wheel(3.5, 1.27, 0.48)];
  return [
    ...block(across([-5.95, 5.95, 1.22]), [0.2, 0.42], TRIM),
    ...block(across([-6, 6, 1.27]), [0.4, 2.85], 'own'),
    ...smoothed(block(across([-6, 6, 1.27]), [2.85, 3.05], 'own', { high: across([-5.9, 5.9, 1.12]), top })),
    ...right,
    ...mirrored(panes),
    ...wheels,
    ...mirrored(wheels),
    ...plate([6.02, 1], [1.14, 1.15, 2.6], 'glass'),
    ...plate([-6.02, -1], [0.95, 1.6, 2.4], 'glass'),
    ...block([-0.85, 0.85, -4.9, -2.2], [3.04, 3.3], plant, { high: [-0.75, 0.75, -4.8, -2.3] }),
    ...block([-0.6, 0.6, 1.2, 2.6], [3.04, 3.2], plant, { high: [-0.52, 0.52, 1.28, 2.52] }),
    ...lamps([-6.03, 6.03], [0.8, 1.15], [0.7, 0.95]),
  ];
}

/** A bus: a long block with a band of windows round it. */
export function bus(): readonly Face[] {
  const reach = (more: number) => across([-6 - more, 6 + more, 1.27 + more]);
  const panes = sides(level(reach(0.02), 1.35), level(reach(0.02), 2.35), 'glass');
  const [plant, top]: readonly [Paint, Paint] = [colourOf('#8f938f'), colourOf('#c9ccc8')];
  return [
    ...block(across([-5.6, 5.6, 1.2]), [0.02, 0.4], TYRE),
    ...block(reach(0), [0.36, 3.05], 'own', { top }),
    ...panes,
    ...block([-0.8, 0.8, -4.6, -2], [3.05, 3.3], plant),
    ...lamps([-6.04, 6.04], [0.75, 1.15], [0.7, 0.95]),
  ];
}

export function busFromAfar(): readonly Face[] {
  const reach = (more: number) => across([-6 - more, 6 + more, 1.27 + more]);
  return [
    ...block(reach(0), [0.2, 3.05], 'own', { top: colourOf('#c9ccc8') }),
    ...sides(level(reach(0.05), 1.35), level(reach(0.05), 2.35), 'glass'),
  ];
}

/** The box of a lorry. */
const BOX = colourOf('#cfd0cb');

/** A lorry: a cab, and a box behind it. */
export function lorry(): readonly Face[] {
  return [
    ...block(across([-4.3, 4.2, 1.1]), [0.02, 0.95], TYRE),
    ...block(across([-4.5, 2.1, 1.25]), [0.95, 3.4], BOX),
    ...block(across([2.3, 4.5, 1.18]), [0.5, 1.6], 'own'),
    ...block(across([2.3, 4.5, 1.16]), [1.6, 2.7], 'glass', { high: across([2.3, 4.05, 1.1]), top: 'own' }),
    ...lamps([-4.52, 4.52], [0.7, 1.1], [0.7, 0.95]),
  ];
}

export function lorryFromAfar(): readonly Face[] {
  return [
    ...block(across([-4.5, 2.1, 1.25]), [0.3, 3.4], BOX),
    ...block(across([2.3, 4.5, 1.18]), [0.2, 2.7], 'own', { high: across([2.3, 4.05, 1.1]) }),
  ];
}
