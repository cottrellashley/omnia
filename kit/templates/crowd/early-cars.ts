import type { Far } from './carts.ts';
import {
  asPart,
  bar,
  block,
  type Colour,
  type Corner,
  colourOf,
  type Face,
  isSeen,
  mirrored,
  moved,
  type Paint,
  type Ring,
  type Slice,
  sides,
  skin,
  smoothed,
  tube,
  turned,
  within,
} from './shapes.ts';

/*
 * The first cars: high and narrow, on wheels with spokes, with their lamps and their mudguards outside the body. With them
 * come the electric cars that ran on rails. The paint of the body is the one that each has of its own.
 */

const TYRE: Colour = [0.006, 0.006, 0.0065];
const BLACK: Colour = [0.012, 0.012, 0.013];
const TOP = colourOf('#3b3733');
const BRASS = colourOf('#9a7f45');
const NICKEL = colourOf('#8f9090');

/** What the body of an early car is like. */
export type Body = 'open' | 'closed' | 'box';

/** A wheel with a fat tyre and spokes on the right side, so far ahead. */
function wheel(ahead: number, spokes: Paint, far: Far): readonly Face[] {
  const [right, radius] = [0.73, 0.38];
  const many = far === 'close' ? 14 : 8;
  const ring = (share: number, out: number): Ring => {
    return Array.from({ length: many }, (_, at): Corner => {
      const turn = (at / many) * 2 * Math.PI;
      return [right + out, ahead + share * radius * Math.cos(turn), radius * (1 + share * Math.sin(turn))];
    });
  };
  if (far !== 'close') return within(ring(1, 0.05), TYRE);
  const arms = Array.from({ length: 10 }, (_, at) => {
    const turn = ((at + 0.5) / 10) * 2 * Math.PI;
    const place = (share: number): Corner => [
      right + 0.02,
      ahead + share * radius * Math.cos(turn),
      radius * (1 + share * Math.sin(turn)),
    ];
    return bar(place(0.15), place(0.8), 0.035, spokes);
  });
  return [
    ...asPart('tyre', [
      ...sides(ring(1, -0.06), ring(1, 0.05), TYRE).filter(isSeen),
      ...sides(ring(1, 0.05), ring(0.8, 0.05), TYRE),
    ]),
    ...sides(ring(0.8, 0.045), ring(0.7, 0.045), spokes),
    ...asPart('timber', arms.flat()),
    ...within(ring(0.2, 0.06), NICKEL),
  ];
}

/** The guard over a wheel, on the right side, and the step between the two of them. */
function guards(front: number, back: number, far: Far): readonly Face[] {
  const [near, out] = [0.52, 0.84];
  const over = (ahead: number, ends: readonly [behind: number, before: number]): readonly Face[] => {
    const steps = far === 'close' ? 6 : 3;
    const place = (at: number, right: number): Corner => {
      const turn = ends[0] + ((ends[1] - ends[0]) * at) / steps;
      return [right, ahead + 0.47 * Math.sin(turn), 0.38 + 0.47 * Math.cos(turn)];
    };
    return Array.from({ length: steps }, (_, at): Face => {
      return {
        corners: [place(at, near), place(at, out), place(at + 1, out), place(at + 1, near)],
        paint: BLACK,
      };
    });
  };
  return [
    ...smoothed([...over(front, [-1.5, 1.05]), ...over(back, [-1.5, 1.2])]).filter(isSeen),
    ...block([near, out, back + 0.42, front - 0.44], [0.32, 0.38], BLACK),
  ];
}

/** One of the first cars. It is 3.7 m long. */
export function earlyCar(body: Body, spokes: Paint, far: Far): readonly Face[] {
  const [front, back] = [1.25, -1.25];
  const nose: readonly Slice[] = [
    [[0, 0.42, 0.98], 0.36, 0.3],
    [[0, 1.3, 0.95], 0.29, 0.26],
  ];
  const right = [...wheel(front, spokes, far), ...wheel(back, spokes, far), ...guards(front, back, far)];
  const bonnet =
    far === 'close'
      ? tube(nose, 'own', 10)
      : block([-0.34, 0.34, 0.4, 1.3], [0.6, 1.2], 'own', { high: [-0.27, 0.27, 0.4, 1.3] });
  const lamp = skin(
    [
      [[0.44, 1.42, 0.86], 0.075, 0.075],
      [[0.44, 1.42, 1.06], 0.075, 0.075],
      [[0.44, 1.42, 1.09], 0, 0],
    ],
    'white lamp',
    far === 'close' ? 8 : 4,
  );
  const all = [
    ...right,
    ...mirrored(right),
    ...block([-0.56, 0.56, -1.6, 1.3], [0.42, 0.62], BLACK),
    ...bonnet,
    ...block([-0.3, 0.3, 1.3, 1.36], [0.58, 1.24], body === 'closed' ? NICKEL : BRASS),
    ...lamp,
    ...mirrored(lamp),
  ];
  return [...all, ...cabin(body, far)];
}

function cabin(body: Body, far: Far): readonly Face[] {
  if (body === 'open') {
    const posts = [-1.45, -0.5, 0.42].flatMap((ahead) => {
      const post = bar([0.57, ahead, 1.15], [0.55, ahead - 0.04, 1.86], 0.035, TOP);
      return [...post, ...mirrored(post)];
    });
    return [
      ...block([-0.62, 0.62, -1.55, 0.42], [0.6, 1.14], 'own', { top: BLACK }),
      ...block([-0.56, 0.56, -0.62, -0.42], [1.14, 1.32], BLACK),
      ...block([-0.56, 0.56, -1.52, -1.32], [1.14, 1.34], BLACK),
      ...pane([-0.55, 0.55], 0.44, [1.14, 1.82]),
      ...(far === 'afar' ? [] : posts),
      ...asPart(
        'cloth',
        smoothed(block([-0.64, 0.64, -1.62, 0.5], [1.84, 1.95], TOP, { high: [-0.56, 0.56, -1.52, 0.42] })),
      ),
    ];
  }
  if (body === 'box') {
    // A small van: whoever drives sits under the same roof as the load.
    return [
      ...block([-0.7, 0.7, -1.85, -0.25], [0.62, 1.98], 'own', { top: TOP }),
      ...block([-0.62, 0.62, -0.25, 0.42], [0.62, 1.16], 'own'),
      ...block([-0.62, 0.62, -0.25, 0.42], [1.16, 1.88], 'glass', { top: TOP }),
      ...block([-0.68, 0.68, -0.3, 0.5], [1.88, 1.98], TOP),
    ];
  }
  const walls = [-0.62, 0.62, -1.62, 0.42] as const;
  const windows = [
    [-1.42, -0.98],
    [-0.88, -0.32],
    [-0.22, 0.3],
  ].map(([from, to]): Face => {
    const right = 0.612;
    return {
      corners: [
        [right, from as number, 1.24],
        [right, to as number, 1.24],
        [right, to as number, 1.72],
        [right, from as number, 1.72],
      ],
      paint: 'glass',
    };
  });
  return [
    ...block([...walls], [0.6, 1.18], 'own'),
    ...block([...walls], [1.18, 1.82], 'own', { high: [-0.59, 0.59, -1.56, 0.4] }),
    ...windows.map(outward),
    ...mirrored(windows.map(outward)),
    ...pane([-0.53, 0.53], 0.435, [1.24, 1.74]),
    ...smoothed(block([-0.62, 0.62, -1.6, 0.5], [1.82, 1.93], TOP, { high: [-0.5, 0.5, -1.45, 0.36] })),
  ];
}

/** A little further out than the wall it lies on. */
function outward(face: Face): Face {
  return moved([face], [0.012, 0, 0])[0] as Face;
}

/** The pane before whoever drives. */
function pane(
  [left, right]: readonly [number, number],
  ahead: number,
  [low, high]: readonly [number, number],
): readonly Face[] {
  return [
    {
      corners: [
        [right, ahead, low],
        [left, ahead, low],
        [left, ahead, high],
        [right, ahead, high],
      ],
      paint: 'glass',
    },
    {
      corners: [
        [left, ahead - 0.01, low],
        [right, ahead - 0.01, low],
        [right, ahead - 0.01, high],
        [left, ahead - 0.01, high],
      ],
      paint: 'glass',
    },
  ];
}

/** An electric car on rails. Both its ends look alike, so it never turns round. */
export function streetcar(far: Far): readonly Face[] {
  const [long, half] = [11, 1.2];
  const pale = colourOf('#d8cba6');
  const roof = colourOf('#5d5a55');
  // From afar nobody sees that it stands on wheels.
  const low = far === 'afar' ? 0.3 : 0.62;
  const main = [
    ...block([-half, half, -long / 2 + 0.9, long / 2 - 0.9], [low, 1.42], 'own'),
    ...block([-half, half, -long / 2 + 0.9, long / 2 - 0.9], [1.42, 2.62], pale, { top: roof }),
  ];
  // Seen from above, each end is narrower than the rest.
  const plan = (up: number, less: number): Ring => [
    [-half + less, long / 2 - 0.92, up],
    [half - less, long / 2 - 0.92, up],
    [0.72 - less, long / 2 - less, up],
    [-0.72 + less, long / 2 - less, up],
  ];
  const end = [
    ...sides(plan(0.55, 0), plan(1.42, 0), 'own').slice(1),
    ...sides(plan(1.42, 0.03), plan(2.5, 0.03), 'glass').slice(1),
    ...within(plan(2.6, 0), roof),
  ];
  const both = [...end, ...turned(end, 180)];
  const count = far === 'afar' ? 1 : 9;
  const step = (long - 2) / count;
  const windows = Array.from({ length: count }, (_, at): Face => {
    const [from, to] = [-long / 2 + 1 + at * step + 0.08, -long / 2 + 1 + (at + 1) * step - 0.08];
    return {
      corners: [
        [half + 0.012, from, 1.5],
        [half + 0.012, to, 1.5],
        [half + 0.012, to, 2.38],
        [half + 0.012, from, 2.38],
      ],
      paint: 'glass',
    };
  });
  if (far === 'afar') return [...main, ...both, ...windows, ...mirrored(windows)];
  const arch: readonly Slice[] = [
    [[0, -long / 2 + 0.1, 2.6], half + 0.06, 0.22],
    [[0, long / 2 - 0.1, 2.6], half + 0.06, 0.22],
  ];
  const lamp = block([-0.13, 0.13, long / 2 - 0.02, long / 2 + 0.08], [1.0, 1.26], 'white lamp');
  const trucks = [-2.6, 2.6].flatMap((ahead) => {
    return block([-1.02, 1.02, ahead - 1.1, ahead + 1.1], [0.08, 0.6], TYRE);
  });
  return [
    ...main,
    ...both,
    ...windows,
    ...mirrored(windows),
    ...tube(arch, roof, 12),
    ...block([-0.55, 0.55, -long / 2 + 1.1, long / 2 - 1.1], [2.76, 3.12], pale, { top: roof }),
    ...lamp,
    ...turned(lamp, 180),
    ...trucks,
  ];
}
