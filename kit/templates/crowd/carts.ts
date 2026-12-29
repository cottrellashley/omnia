import { HARNESS, harness, horseCloseBy, horseFromAfar, horseInAStreet, reins, traces } from './horses.ts';
import { driver, driverFromAfar, driverInAStreet, type Looks } from './people.ts';
import {
  asPart,
  bar,
  block,
  type Colour,
  type Corner,
  colourOf,
  type Face,
  isSeen,
  kept,
  mirrored,
  moved,
  type Paint,
  type Ring,
  type Slice,
  sides,
  skin,
  tube,
  twoSided,
  within,
} from './shapes.ts';

/*
 * What horses draw: carts, wagons, coaches, chaises and long coaches for many. The middle of each lies over its place on its
 * line, with the horses before it. The own paint is the coat of the horses.
 */

const WOOD = colourOf('#7b5b3b');
const DARK_WOOD = colourOf('#4c3626');
const IRON: Colour = [0.03, 0.03, 0.032];
const CANVAS = colourOf('#cbc2ab');

/** From how close up something is seen. */
export type Far = 'close' | 'street' | 'afar';

interface Wheel {
  /** Where its axle ends on the right side: so far to the right, ahead, and as high as it is half as large. */
  readonly right: number;
  readonly ahead: number;
  readonly radius: number;
  readonly paint: Paint;
}

/** A wheel with spokes and an iron tyre, and the one on the other side. */
export function wheels({ right, ahead, radius, paint }: Wheel, far: Far): readonly Face[] {
  const round = (many: number, share: number, out: number): Ring => {
    return Array.from({ length: many }, (_, at): Corner => {
      const turn = (at / many) * 2 * Math.PI;
      return [right + out, ahead + share * radius * Math.cos(turn), radius * (1 + share * Math.sin(turn))];
    });
  };
  if (far !== 'close') {
    const one = twoSided(within(round(8, 1, 0), DARK_WOOD));
    return [...one, ...mirrored(one)];
  }
  const [rim, inner] = [round(16, 1, 0.03), round(16, 0.87, 0.03)];
  const felloe = sides(rim, inner, paint);
  const spokes = Array.from({ length: 12 }, (_, at) => {
    const turn = ((at + 0.5) / 12) * 2 * Math.PI;
    const [along, up] = [radius * Math.cos(turn), radius * Math.sin(turn)];
    return bar(
      [right + 0.02, ahead + 0.1 * along, radius + 0.1 * up],
      [right, ahead + 0.9 * along, radius + 0.9 * up],
      0.045,
      paint,
      0.032,
    );
  });
  const tyre = sides(round(16, 1, -0.05), rim, IRON).filter(isSeen);
  const one = [
    ...twoSided(felloe),
    ...spokes.flat(),
    ...tyre,
    ...skinAside([right - 0.06, ahead, radius], 0.13, 0.09, paint),
  ];
  return asPart('timber', [...one, ...mirrored(one)]);
}

/** A hub that reaches out to the right. */
function skinAside([right, ahead, up]: Corner, long: number, half: number, paint: Paint): readonly Face[] {
  const ring = (out: number, half: number): Ring => {
    return Array.from({ length: 6 }, (_, at): Corner => {
      const turn = (at / 6) * 2 * Math.PI;
      return [right + out, ahead + half * Math.cos(turn), up + half * Math.sin(turn)];
    });
  };
  const [inside, outside] = [ring(0, half), ring(long, 0.6 * half)];
  return [...sides(inside, outside, paint).filter(isSeen), ...within(outside, paint)];
}

const HORSE: Readonly<Record<Far, () => readonly Face[]>> = {
  close: kept(() => [...horseCloseBy(), ...harness()]),
  street: kept(horseInAStreet),
  afar: kept(horseFromAfar),
};

/** One horse with what it wears, so far to the right and so far ahead, and where what it draws is held. */
export function horse(
  far: Far,
  right: number,
  ahead: number,
  draws: readonly [number, number],
): readonly Face[] {
  const held = far === 'close' ? traces([draws[0] - ahead, draws[1]]) : [];
  return moved([...HORSE[far](), ...held], [right, ahead, 0]);
}

/** The two poles of a cart between which its horse goes, from the cart to so far ahead. */
export function shafts(from: number, to: number, up: number, half = 0.38): readonly Face[] {
  const one = bar([half, from, up], [half - 0.04, to, up + 0.16], 0.075, WOOD, 0.05);
  return asPart('timber', [...one, ...mirrored(one)]);
}

/** What a cart carries. */
export type Load = 'barrels' | 'sacks' | 'crates' | 'hay' | 'canvas';

/** A load on a floor that is so high, from its back to its front, and half as wide as it is. */
function loaded(
  load: Load,
  [back, front, half]: readonly [number, number, number],
  floor: number,
  far: Far,
): readonly Face[] {
  const long = front - back;
  const reach = [-half, half, back, front] as const;
  if (load === 'canvas') {
    const [low, high] = [floor + 0.45, floor + 1.35];
    if (far === 'afar') return block(reach, [floor, high], CANVAS);
    const middle = (at: number): Corner => [0, at, low];
    const arch: readonly Slice[] = [
      [middle(back), half * 1.02, high - low],
      [middle(back + 0.02), half * 1.06, 1.03 * (high - low)],
      [middle(front - 0.02), half * 1.06, 1.03 * (high - low)],
      [middle(front), half * 1.02, high - low],
    ];
    // The inside is dark, and only its ends show it.
    const end = (at: number) => {
      const ring = Array.from({ length: 8 }, (_, corner): Corner => {
        const turn = (corner / 7) * Math.PI;
        return [half * Math.cos(turn), at, low + 0.98 * (high - low) * Math.sin(turn)];
      });
      return at > 0.5 * (back + front) ? within(ring.toReversed(), HOLLOW) : within(ring, HOLLOW);
    };
    return asPart('cloth', [...tube(arch, CANVAS, 12), ...end(back + 0.05), ...end(front - 0.05)]);
  }
  if (load === 'hay') {
    const hay = colourOf('#8f7c4e');
    const wide = [-1.12 * half, 1.12 * half, back - 0.12, front + 0.1] as const;
    return block([...reach], [floor, floor + 0.5], hay, { high: wide }).concat(
      block(wide, [floor + 0.5, floor + 1.25], hay, {
        high: [-0.8 * half, 0.8 * half, back + 0.15, front - 0.15],
        top: colourOf('#9b8858'),
      }),
    );
  }
  if (far === 'afar') {
    const paint = { barrels: colourOf('#7a5534'), sacks: SACK, crates: CRATE }[load];
    return block([-0.9 * half, 0.9 * half, back + 0.1, front - 0.1], [floor, floor + 0.6], paint);
  }
  const many = far === 'close' ? 10 : 6;
  if (load === 'barrels') {
    const stave = colourOf('#80592f');
    const places = Array.from({ length: Math.floor(long / 0.68) }, (_, at) => back + 0.38 + 0.68 * at);
    return places.flatMap((ahead) =>
      [-0.5, 0.5].flatMap((side) => {
        const at = (up: number): Corner => [side * half, ahead, floor + up];
        const barrel = skin(
          [
            [at(0), 0.25, 0.25],
            [at(0.4), 0.31, 0.31],
            [at(0.8), 0.25, 0.25],
          ],
          stave,
          many,
        );
        const lid = Array.from({ length: many }, (_, corner): Corner => {
          const turn = ((corner + 0.5) / many) * 2 * Math.PI;
          return [side * half + 0.26 * Math.cos(turn), ahead + 0.26 * Math.sin(turn), floor + 0.8];
        });
        return asPart('timber', [...barrel, ...within(lid, colourOf('#a27a4b'))]);
      }),
    );
  }
  if (load === 'sacks') {
    const places = Array.from({ length: Math.floor(long / 0.52) }, (_, at) => back + 0.32 + 0.52 * at);
    return places.flatMap((ahead, row) =>
      [-0.48, 0.52].flatMap((side, column) => {
        const up = 0.42 + 0.1 * ((row + column) % 2);
        const at = (high: number): Corner => [side * half, ahead + 0.05 * column, floor + high];
        return asPart(
          'cloth',
          skin(
            [
              [at(0), 0.27, 0.24],
              [at(0.6 * up), 0.3, 0.26],
              [at(up), 0.14, 0.12],
              [at(up + 0.05), 0, 0],
            ],
            SACK,
            many,
          ),
        );
      }),
    );
  }
  const third = long / 3;
  return asPart('timber', [
    ...block([-0.92 * half, 0.05, back + 0.08, back + 1.4 * third], [floor, floor + 0.62], CRATE),
    ...block([0.1, 0.92 * half, back + 0.12, back + 1.1 * third], [floor, floor + 0.44], colourOf('#8a6a45')),
    ...block(
      [-0.86 * half, 0.4 * half, back + 1.55 * third, front - 0.1],
      [floor, floor + 0.5],
      colourOf('#8a6a45'),
    ),
    ...block([0.46 * half, 0.94 * half, back + 1.3 * third, front - 0.2], [floor, floor + 0.7], CRATE),
  ]);
}

const HOLLOW: Colour = [0.05, 0.045, 0.04];
const SACK = colourOf('#b3a380');
const CRATE = colourOf('#a07f55');

/** The open box of a cart: its floor and a low wall of boards round it. */
function boards(
  [back, front, half]: readonly [number, number, number],
  floor: number,
  high: number,
  far: Far,
) {
  const reach = [-half, half, back, front] as const;
  if (far === 'afar') return block(reach, [floor - 0.12, floor + 0.25], WOOD);
  const inner = [-half + 0.06, half - 0.06, back + 0.06, front - 0.06] as const;
  const low = floor + 0.02;
  // The inner sides of the wall look inward.
  const well = sides(level4(inner, floor + high), level4(inner, low), DARK_WOOD);
  return asPart('timber', [
    ...sides(level4(reach, floor - 0.12), level4(reach, floor + high), WOOD),
    ...well,
    ...within(level4(inner, low), WOOD),
    ...sides(level4(reach, floor + high), level4(inner, floor + high), WOOD),
  ]);
}

function level4([left, right, back, front]: readonly [number, number, number, number], up: number): Ring {
  return [
    [left, back, up],
    [right, back, up],
    [right, front, up],
    [left, front, up],
  ];
}

/** Somebody who sits on something so far to the right, so far ahead and so high, in a coat of some colour. */
export function seated(far: Far, looks: Looks, coat: Paint, at: Corner, rides = false): readonly Face[] {
  const sits = { close: driver, street: driverInAStreet, afar: driverFromAfar }[far];
  return moved(sits(looks, coat, rides), at);
}

const DRAB = colourOf('#6d6352');
/** Whoever drives a load, or somebody else's coach. */
export const CARTER: Looks = {
  skin: [0.42, 0.25, 0.17],
  hair: [0.09, 0.045, 0.025],
  legs: [0.07, 0.06, 0.05],
  shoes: HARNESS,
  wears: 'jacket',
  hat: { sort: 'broad', paint: [0.05, 0.04, 0.03] },
};

/** A cart on two wheels with one horse. Who drives it sits on its front. */
export function cart(load: Load, far: Far): readonly Face[] {
  const box = [-2.5, -0.35, 0.68] as const;
  return [
    ...boards(box, 0.98, 0.3, far),
    ...loaded(load, [-2.44, -0.75, 0.62], 1, far),
    ...wheels({ right: 0.76, ahead: -1.5, radius: 0.72, paint: DARK_WOOD }, far),
    ...(far === 'afar' ? [] : shafts(-0.4, 1.75, 0.94)),
    ...horse(far, 0, 1.2, [-0.4, 0.95]),
    ...(far === 'close' ? moved(reins([0, -1.72, 1.55]), [0, 1.2, 0]) : []),
    ...seated(far, CARTER, DRAB, [0, -0.62, 1.3]),
  ];
}

/** A wagon on four wheels with two horses side by side. */
export function wagon(load: Load, far: Far): readonly Face[] {
  const box = [-3.3, 0.1, 0.78] as const;
  const [right, left] = [0.42, -0.42];
  return [
    ...boards(box, 1.05, 0.36, far),
    ...loaded(load, [-3.22, -0.55, 0.72], 1.07, far),
    ...wheels({ right: 0.88, ahead: -2.55, radius: 0.66, paint: DARK_WOOD }, far),
    ...wheels({ right: 0.88, ahead: -0.4, radius: 0.5, paint: DARK_WOOD }, far),
    ...(far === 'afar' ? [] : asPart('timber', bar([0, 0, 0.8], [0, 2.6, 0.98], 0.09, WOOD, 0.06))),
    ...horse(far, right, 1.55, [0.15, 0.85]),
    ...horse(far, left, 1.55, [0.15, 0.85]),
    ...seated(far, CARTER, DRAB, [0.1, -0.2, 1.5]),
  ];
}
