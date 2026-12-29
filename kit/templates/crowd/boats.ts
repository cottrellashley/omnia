import {
  asPart,
  block,
  type Colour,
  type Corner,
  colourOf,
  type Face,
  isSeen,
  type Paint,
  type Ring,
  sides,
  within,
} from './shapes.ts';

/* The boats of a harbour. Each floats on the ground of its line, with a little of its hull under that. */

const [WHITE, PALE] = [colourOf('#e4e3de'), colourOf('#d9d7d0')];
const DECK = colourOf('#b9b3a6');

export interface Hull {
  readonly long: number;
  readonly wide: number;
  /** From how far under the water to how high over it, in metres. */
  readonly from: number;
  readonly to: number;
  /** How much of its length the bow takes up. */
  readonly bow: number;
  /** Whether it has a bow at both ends. */
  readonly goesBothWays?: boolean;
  readonly paint: Paint;
  readonly deck?: Paint;
}

/** The line round a hull at some height, a little wider the higher it is. */
function roundHull({ long, wide, bow, goesBothWays }: Hull, up: number, larger: number): Ring {
  const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const right = steps.map((step): Corner => {
    const aside = (wide / 2) * Math.sqrt(Math.max(0, 1 - step ** 2.2));
    return [larger * aside, larger * long * (0.5 - bow * (1 - step)), up];
  });
  const stern: Corner = [larger * 0.46 * wide, larger * -0.5 * long, up];
  if (goesBothWays) {
    // Half of the way round it, from the tip behind to the tip ahead.
    const back = right.map(([aside, ahead, up]): Corner => [aside, -ahead, up]).reverse();
    const half = [...back, ...right];
    const other = half.slice(1, -1).map(([aside, ahead, up]): Corner => [-aside, ahead, up]);
    return [...half, ...other.reverse()];
  }
  const half = [stern, ...right];
  const left = half.slice(0, -1).map(([aside, ahead, up]): Corner => [-aside, ahead, up]);
  return [...half, ...left.reverse()];
}

export function hull(of: Hull): readonly Face[] {
  const [low, high] = [roundHull(of, of.from, 1), roundHull(of, of.to, 1.03)];
  return [...sides(low, high, of.paint).filter(isSeen), ...within(high, of.deck ?? DECK)];
}

interface House {
  /** How far its middle lies ahead of that of the boat. */
  readonly at?: number;
  readonly long: number;
  readonly wide: number;
  readonly from: number;
  readonly to: number;
  readonly paint?: Paint;
  readonly roof?: Paint;
  /** Whether a row of windows goes round it. */
  readonly hasWindows?: boolean;
}

export function house(of: House): readonly Face[] {
  const { at = 0, long, wide, from, to, paint = WHITE, roof = PALE, hasWindows = true } = of;
  const reach = (more: number) =>
    [-wide / 2 - more, wide / 2 + more, at - long / 2 - more, at + long / 2 + more] as const;
  const [middle, half] = [from + 0.58 * (to - from), 0.18 * (to - from)];
  // The panes lie on the walls, as far out as nobody sees.
  const panes = block(reach(0.03), [middle - half, middle + half], 'glass').slice(0, 4);
  return [...block(reach(0), [from, to], paint, { top: roof }), ...(hasWindows ? panes : [])];
}

/** Two decks, white over a blue band. */
export function ferry(): readonly Face[] {
  const [long, wide, blue] = [27, 8, colourOf('#24425e')];
  const band = { long: 1.004 * long, wide: 1.01 * wide, from: -0.4, to: 0.75, bow: 0.34 };
  return [
    ...hull({ long, wide, from: -0.4, to: 1.9, bow: 0.34, paint: WHITE }),
    ...hull({ ...band, paint: blue, deck: blue }),
    ...house({ at: -2, long: 0.66 * long, wide: 0.84 * wide, from: 1.9, to: 4.4 }),
    ...house({ at: 1.5, long: 0.34 * long, wide: 0.6 * wide, from: 4.4, to: 6.8, roof: colourOf('#c9ccce') }),
  ];
}

/** It never turns round, so both its ends look alike. */
export function greatFerry(): readonly Face[] {
  const [long, wide] = [92, 20];
  const bridges = [-0.27, 0.27].flatMap((share) => {
    return house({ at: share * long, long: 7, wide: 9, from: 12.8, to: 16.2 });
  });
  return [
    ...hull({
      long,
      wide,
      from: -0.6,
      to: 5,
      bow: 0.26,
      goesBothWays: true,
      paint: colourOf('#b5622a'),
      deck: colourOf('#a8a39a'),
    }),
    ...house({ long: 0.8 * long, wide: 0.92 * wide, from: 5, to: 9.2, paint: colourOf('#b9672f') }),
    ...house({ long: 0.7 * long, wide: 0.8 * wide, from: 9.2, to: 12.8, paint: colourOf('#c0c2bf') }),
    ...bridges,
    ...house({ long: 6, wide: 4, from: 12.8, to: 18, paint: colourOf('#3a4148'), hasWindows: false }),
  ];
}

export function tug(): readonly Face[] {
  const [long, wide] = [26, 8.6];
  const [dark, red] = [colourOf('#3a2f2b'), colourOf('#a8452e')];
  const funnel = colourOf('#22252a');
  return [
    ...hull({ long, wide, from: -0.4, to: 2.1, bow: 0.42, paint: dark, deck: colourOf('#7a4a38') }),
    ...house({ at: 3, long: 0.38 * long, wide: 0.62 * wide, from: 2.1, to: 5, paint: red }),
    ...house({ at: 4.5, long: 4.6, wide: 0.5 * wide, from: 5, to: 7.8 }),
    ...house({
      at: -2.5,
      long: 1.8,
      wide: 1.8,
      from: 5,
      to: 8.4,
      paint: funnel,
      roof: funnel,
      hasWindows: false,
    }),
  ];
}

export function barge(): readonly Face[] {
  const [long, wide] = [76, 16];
  const load = { long: 0.2 * long, wide: 0.74 * wide, from: 2.8, to: 4.6, hasWindows: false };
  const [paint, roof] = [colourOf('#6c5c4e'), colourOf('#8a7662')];
  return [
    ...hull({
      long,
      wide,
      from: -0.4,
      to: 2.8,
      bow: 0.05,
      paint: colourOf('#4a3f38'),
      deck: colourOf('#7c6a5c'),
    }),
    ...[-0.3, 0, 0.3].flatMap((share) => house({ ...load, at: share * long, paint, roof })),
  ];
}

export function yacht(): readonly Face[] {
  const [long, wide] = [15, 4.3];
  return asPart('hull', [
    ...hull({ long, wide, from: -0.3, to: 1.5, bow: 0.5, paint: WHITE }),
    ...house({ at: -1.2, long: 0.42 * long, wide: 0.7 * wide, from: 1.5, to: 3.1 }),
  ]);
}

export function sail(): readonly Face[] {
  const [long, wide] = [11, 3.3];
  const [cloth, mast] = [colourOf('#efece2'), colourOf('#c9c9c5')];
  // The wind comes from the right, so both sails stand out to the left.
  const main: Ring = [
    [0, 0.8, 2],
    [-1.1, -4.4, 2],
    [0, 0.8, 13.6],
  ];
  const fore: Ring = [
    [0, 5, 1.6],
    [-1.2, 0.8, 2.2],
    [0, 0.8, 12],
  ];
  const twoSided = (ring: Ring) => [...within(ring, cloth), ...within(ring.toReversed(), cloth)];
  return [
    ...asPart('hull', hull({ long, wide, from: -0.3, to: 1.1, bow: 0.55, paint: WHITE })),
    ...block([-0.08, 0.08, 0.72, 0.88], [1, 14], mast),
    ...asPart('sail', [...twoSided(main), ...twoSided(fore)]),
  ];
}

/** A boat from afar: a hull with something on it. */
export function boatFromAfar(
  [long, wide]: readonly [number, number],
  [deck, top]: readonly [number, number],
  [paint, houses, roof]: readonly [Colour, Colour, Colour],
): readonly Face[] {
  const half = wide / 2;
  const bow: Ring = [0, deck].flatMap((up): Corner[] => [
    [-half, -long / 2, up],
    [half, -long / 2, up],
    [half, 0.2 * long, up],
    [0, long / 2, up],
    [-half, 0.2 * long, up],
  ]);
  const [low, high] = [bow.slice(0, 5), bow.slice(5)];
  return [
    ...sides(low, high, paint),
    ...within(high, DECK),
    ...block([-0.8 * half, 0.8 * half, -0.38 * long, 0.3 * long], [deck, top], houses, { top: roof }),
  ];
}
