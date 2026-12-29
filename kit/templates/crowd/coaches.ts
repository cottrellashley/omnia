import { CARTER, type Far, horse, seated, shafts, wheels } from './carts.ts';
import { FELT, STRAW } from './hats.ts';
import { reins } from './horses.ts';
import type { Looks } from './people.ts';
import {
  asPart,
  bar,
  block,
  type Colour,
  type Corner,
  colourOf,
  type Face,
  mirrored,
  moved,
  type Paint,
  type Ring,
  type Slice,
  smoothed,
  tube,
  twoSided,
  within,
} from './shapes.ts';

/*
 * What horses draw people in: coaches, open chaises, long coaches for many, and cars on rails. Whoever goes by horse alone
 * is here too. The own paint is the coat of the horses.
 */

const BLACK: Colour = [0.016, 0.015, 0.016];
const ROOF = colourOf('#4a4642');
const LIVERY = colourOf('#2f3440');
const COACHMAN: Looks = { ...CARTER, hat: { sort: 'tall', paint: FELT } };

/** Panes one after the other along the right side, each from its back to its front, between two heights. */
function panes(
  places: readonly (readonly [back: number, front: number])[],
  right: number,
  [low, high]: readonly [number, number],
  paint: Paint = 'glass',
): readonly Face[] {
  return places.map(([back, front]) => ({
    corners: [
      [right, back, low],
      [right, front, low],
      [right, front, high],
      [right, back, high],
    ],
    paint,
  }));
}

/** A closed coach on four wheels, with two horses and somebody who drives them from a high seat. */
export function coach(paint: Colour, spokes: Colour, far: Far): readonly Face[] {
  const at = -1.55;
  const two = [
    ...horse(far, 0.42, 1.7, [0.35, 0.85]),
    ...horse(far, -0.42, 1.7, [0.35, 0.85]),
    ...seated(far, COACHMAN, LIVERY, [0, -0.32, 1.78]),
    ...wheels({ right: 0.8, ahead: at - 0.95, radius: 0.62, paint: spokes }, far),
    ...wheels({ right: 0.8, ahead: at + 1.25, radius: 0.46, paint: spokes }, far),
  ];
  const body = block([-0.72, 0.72, at - 0.98, at + 0.98], [1.18, 2.12], paint, {
    high: [-0.7, 0.7, at - 0.94, at + 0.94],
    top: ROOF,
  });
  if (far === 'afar') {
    return [...two, ...body, ...block([-0.6, 0.6, at - 0.8, at + 0.8], [0.6, 1.18], paint)];
  }
  // Below its waist a coach is round and narrow, like a boat.
  const belly = block([-0.5, 0.5, at - 0.62, at + 0.62], [0.68, 1.2], paint, {
    high: [-0.72, 0.72, at - 0.98, at + 0.98],
  });
  const side = panes(
    [
      [at - 0.8, at - 0.38],
      [at - 0.28, at + 0.28],
      [at + 0.38, at + 0.8],
    ],
    0.715,
    [1.45, 1.96],
  );
  const box = [
    ...block([-0.5, 0.5, -0.62, -0.1], [1.2, 1.62], paint, { top: BLACK }),
    ...block([-0.5, 0.5, -0.1, 0.32], [0.98, 1.08], paint, { top: BLACK }),
  ];
  return [
    ...two,
    ...smoothed([...belly, ...body]),
    ...side,
    ...mirrored(side),
    ...asPart('timber', box),
    ...(far === 'close'
      ? [
          ...asPart('timber', bar([0, 0.2, 0.75], [0, 2.75, 0.98], 0.085, BLACK, 0.055)),
          ...asPart('timber', bar([0, at - 1.1, 0.62], [0, 0.2, 0.66], 0.1, spokes)),
          ...lantern(0.76, -0.5),
          ...mirrored(lantern(0.76, -0.5)),
        ]
      : []),
  ];
}

/** A small lamp on the side of a coach. */
function lantern(right: number, ahead: number): readonly Face[] {
  return block([right - 0.06, right + 0.06, ahead - 0.06, ahead + 0.06], [1.6, 1.8], 'white lamp', {
    high: [right - 0.03, right + 0.03, ahead - 0.03, ahead + 0.03],
  });
}

/** A light carriage on two wheels with a hood of leather, and one horse. */
export function chaise(paint: Colour, spokes: Colour, far: Far): readonly Face[] {
  const at = -1.6;
  const looks: Looks = { ...CARTER, hat: { sort: 'round', paint: FELT } };
  const all = [
    ...horse(far, 0, 0.95, [-0.6, 0.95]),
    ...wheels({ right: 0.72, ahead: at, radius: 0.66, paint: spokes }, far),
    ...seated(far, looks, LIVERY, [0, at + 0.08, 1.02]),
    ...block([-0.56, 0.56, at - 0.42, at + 0.3], [0.78, 1.0], paint, { top: BLACK }),
  ];
  if (far === 'afar') return [...all, ...block([-0.6, 0.6, at - 0.55, at + 0.2], [1, 2.05], BLACK)];
  const round = [
    [-0.5, 1.0],
    [-0.64, 1.45],
    [-0.52, 1.86],
    [-0.16, 2.06],
    [0.3, 2.04],
  ] as const;
  const [left, right] = [-1, 1].map((side): Ring => {
    return round.map(([ahead, up]): Corner => [0.6 * side, at + ahead, up]);
  }) as [Ring, Ring];
  const hood = round.slice(1).map((_, place): Face => {
    const [one, two] = [left[place + 1], left[place]] as [Corner, Corner];
    const [three, four] = [right[place], right[place + 1]] as [Corner, Corner];
    return { corners: [one, two, three, four], paint: BLACK };
  });
  const cheek = within(
    [right[0], [0.6, at - 0.05, 1.3], right[4], right[3], right[2], right[1]] as Ring,
    BLACK,
  );
  return [
    ...all,
    ...asPart('leather', [...twoSided(smoothed(hood)), ...twoSided(cheek), ...twoSided(mirrored(cheek))]),
    ...block([-0.5, 0.5, at + 0.3, at + 0.8], [0.72, 0.8], paint),
    ...shafts(-0.95, 1.5, 0.92),
    ...(far === 'close' ? moved(reins([0, at + 0.48 - 0.95, 1.3]), [0, 0.95, 0]) : []),
  ];
}

/** A long coach for many, with two horses. A band of windows goes along it, and its door is behind. */
export function omnibus(paint: Colour, spokes: Colour, far: Far): readonly Face[] {
  const [back, front] = [-3.95, -0.35];
  const all = [
    ...horse(far, 0.46, 2.45, [0.35, 0.85]),
    ...horse(far, -0.46, 2.45, [0.35, 0.85]),
    ...seated(far, COACHMAN, LIVERY, [0, front + 0.35, 2.16]),
    ...wheels({ right: 0.92, ahead: back + 0.85, radius: 0.62, paint: spokes }, far),
    ...wheels({ right: 0.92, ahead: front - 0.35, radius: 0.48, paint: spokes }, far),
    ...block([-0.78, 0.78, back, front], [0.72, 1.55], paint, { high: [-0.9, 0.9, back, front] }),
    ...block([-0.9, 0.9, back, front], [1.55, 2.5], paint, { top: ROOF }),
  ];
  const long = front - back;
  const places = Array.from({ length: 5 }, (_, at) => {
    const from = back + 0.14 + (at * (long - 0.2)) / 5;
    return [from, from + (long - 0.2) / 5 - 0.1] as const;
  });
  const side = panes(far === 'afar' ? [[back + 0.1, front - 0.1]] : places, 0.905, [1.62, 2.18]);
  if (far === 'afar') return [...all, ...side, ...mirrored(side)];
  return [
    ...all,
    ...side,
    ...mirrored(side),
    ...board(2.24, 2.42, 0.91, [back + 0.1, front - 0.1]),
    ...block([-0.6, 0.6, front, front + 0.62], [1.6, 2.02], paint, { top: BLACK }),
    ...block([-0.4, 0.4, back - 0.34, back], [0.5, 0.56], BLACK),
    ...(far === 'close' ? asPart('timber', bar([0, front, 0.75], [0, 3.4, 0.98], 0.09, BLACK, 0.06)) : []),
  ];
}

/** A pale board with a name on it along both sides, too small to read. */
function board(
  low: number,
  high: number,
  right: number,
  [back, front]: readonly [number, number],
): readonly Face[] {
  const one = panes([[back, front]], right, [low, high], colourOf('#d8c48a'));
  return [...one, ...mirrored(one)];
}

/** A car on rails with a pair of horses. Whoever drives stands before it, and people get on behind. */
export function horseCar(paint: Colour, far: Far): readonly Face[] {
  const [back, front] = [-4.0, 0.4];
  const pale = colourOf('#d9cfae');
  const standing = moved(seated(far, COACHMAN, LIVERY, [0.3, front + 0.35, 1.5]), [0, 0, 0]);
  const all = [
    ...horse(far, 0.46, 3.1, [1.15, 0.7]),
    ...horse(far, -0.46, 3.1, [1.15, 0.7]),
    ...standing,
    ...block([-1.02, 1.02, back, front], [0.62, 1.4], paint),
    ...block([-1.02, 1.02, back, front], [1.4, 2.5], pale, { top: ROOF }),
    ...block([-1.0, 1.0, back - 0.95, front + 0.95], [0.5, 0.66], BLACK),
  ];
  const long = front - back;
  const places = Array.from({ length: 7 }, (_, at) => {
    const from = back + 0.12 + (at * (long - 0.16)) / 7;
    return [from, from + (long - 0.16) / 7 - 0.12] as const;
  });
  const side = panes(far === 'afar' ? [[back + 0.1, front - 0.1]] : places, 1.025, [1.48, 2.22]);
  if (far === 'afar') return [...all, ...side, ...mirrored(side)];
  const arch: readonly Slice[] = [
    [[0, back - 0.9, 2.5], 1.04, 0.2],
    [[0, front + 0.9, 2.5], 1.04, 0.2],
  ];
  const upper: readonly Slice[] = [
    [[0, back + 0.1, 2.74], 0.5, 0.16],
    [[0, front - 0.1, 2.74], 0.5, 0.16],
  ];
  const dash = (ahead: number) => block([-0.95, 0.95, ahead - 0.03, ahead + 0.03], [0.6, 1.42], paint);
  return [
    ...all,
    ...side,
    ...mirrored(side),
    ...tube(arch, ROOF, 12),
    ...tube(upper, colourOf('#6b655d'), 8),
    ...dash(front + 0.95),
    ...dash(back - 0.95),
    ...wheels({ right: 0.86, ahead: back + 1.2, radius: 0.36, paint: BLACK }, 'street'),
    ...wheels({ right: 0.86, ahead: front - 1.2, radius: 0.36, paint: BLACK }, 'street'),
  ];
}

const RIDER: Looks = {
  skin: [0.45, 0.27, 0.19],
  hair: [0.12, 0.06, 0.03],
  legs: colourOf('#b7a988'),
  shoes: BLACK,
  wears: 'jacket',
  hat: { sort: 'three corners', paint: FELT },
};

/** Somebody on a horse. */
export function rider(coat: Colour, hat: NonNullable<Looks['hat']>, far: Far): readonly Face[] {
  const looks = { ...RIDER, hat };
  const saddle = block([-0.2, 0.2, -0.3, 0.22], [1.5, 1.6], BLACK, { high: [-0.14, 0.14, -0.26, 0.18] });
  return [
    ...horse(far === 'close' ? 'close' : far, 0, 0, [-0.3, 1.3]),
    ...asPart('leather', saddle),
    ...seated(far, looks, coat, [0, -0.06, 1.56], true),
  ];
}

export const HATS_OF_RIDERS = [
  { sort: 'broad', paint: FELT },
  { sort: 'three corners', paint: FELT },
  { sort: 'tall', paint: FELT },
  { sort: 'straw', paint: STRAW },
] as const;
