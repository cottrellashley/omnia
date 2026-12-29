import { house, hull } from './boats.ts';
import type { Far } from './carts.ts';
import { driver, driverFromAfar, driverInAStreet, type Looks } from './people.ts';
import {
  asPart,
  bar,
  block,
  type Colour,
  type Corner,
  colourOf,
  type Face,
  flat,
  from,
  isSeen,
  mirrored,
  moved,
  ofLength1,
  type Ring,
  sides,
  skin,
  turned,
  twoSided,
  within,
} from './shapes.ts';

/*
 * Ships that go with the wind, boats that steam, and canoes. The middle of each lies over its place on its line, and it
 * floats on the ground of that. A ship that lies at a pier has the same hull and the same masts, with its sails rolled up.
 */

const SPAR = colourOf('#8a6a44');
const TARRED: Colour = [0.024, 0.021, 0.019];
const CANVAS = colourOf('#ddd5c0');
const PLANKS = colourOf('#a98d66');
const WHITE = colourOf('#e2ded2');
const SOOT: Colour = [0.02, 0.019, 0.019];

/** A sail that the wind fills, between four corners. It bulges so many metres toward its front. */
function sail([one, two, three, four]: Face['corners'], bulge: number, far: Far): readonly Face[] {
  const [across, up] = [from(one, two), from(one, four)];
  const front = ofLength1([
    across[1] * up[2] - across[2] * up[1],
    across[2] * up[0] - across[0] * up[2],
    across[0] * up[1] - across[1] * up[0],
  ]);
  const at = (along: number, high: number): Corner => {
    // Close by it is held flat by the spar above it.
    const slack = far === 'close' ? 1 - 0.8 * high * high : 1;
    const full = bulge * 4 * along * (1 - along) * slack;
    return [0, 1, 2].map((axis) => {
      const low = (one[axis] as number) + along * ((two[axis] as number) - (one[axis] as number));
      const top = (four[axis] as number) + along * ((three[axis] as number) - (four[axis] as number));
      return low + high * (top - low) - full * (front[axis] as number);
    }) as unknown as Corner;
  };
  const [columns, rows] = far === 'close' ? [4, 2] : [2, 1];
  const faces = Array.from({ length: columns * rows }, (_, cell): Face => {
    const [column, row] = [cell % columns, Math.floor(cell / columns)];
    const [left, right] = [column / columns, (column + 1) / columns];
    const [low, high] = [row / rows, (row + 1) / rows];
    return { corners: [at(left, low), at(right, low), at(right, high), at(left, high)], paint: CANVAS };
  });
  return asPart('sail', twoSided(flat(faces)));
}

interface Mast {
  /** How far its foot lies ahead of the middle of the ship. */
  readonly at: number;
  readonly high: number;
  /** How long each yard across it is, from the lowest up. Without any it carries its sails along the ship. */
  readonly yards: readonly number[];
}

/** How high each yard hangs, of the whole height of its mast. */
const HANGS = [0.36, 0.59, 0.78, 0.93];

/** A mast with its yards. Where the ship goes with the wind its sails are set, and the yards are turned to that. */
function squareRig({ at, high, yards }: Mast, isSet: boolean, far: Far): readonly Face[] {
  const spars = yards.flatMap((long, which) => {
    const up = high * (HANGS[which] as number);
    const thick = far === 'close' ? 0.02 * long : 0.03 * long;
    const spar = bar([-long / 2, 0.35, up], [long / 2, 0.35, up], thick, SPAR);
    if (isSet || far === 'afar') return spar;
    // A sail that is rolled up lies along the top of its yard.
    const roll = bar([-0.46 * long, 0.42, up + 0.32], [0.46 * long, 0.42, up + 0.32], 0.55, CANVAS);
    return [...spar, ...asPart('sail', roll)];
  });
  const sails = isSet
    ? yards.flatMap((long, which) => {
        const top = high * (HANGS[which] as number) - 0.2;
        const below = which === 0 ? undefined : yards[which - 1];
        const low = which === 0 ? 0.14 * high + 2 : high * (HANGS[which - 1] as number) + 0.3;
        const wide = below === undefined ? 0.95 * long : 0.94 * below;
        return sail(
          [
            [wide / 2, 0.5, low],
            [-wide / 2, 0.5, low],
            [-0.47 * long, 0.5, top],
            [0.47 * long, 0.5, top],
          ],
          0.1 * long,
          far,
        );
      })
    : [];
  const mast = bar([0, 0, 2], [0, 0, high], 0.017 * high, SPAR, 0.006 * high);
  // The wind comes from behind, over the right side.
  return moved(
    [...asPart('timber', [...mast, ...turned(spars, isSet ? 24 : 0)]), ...turned(sails, isSet ? 24 : 0)],
    [0, at, 0],
  );
}

/** A sail along the ship, on a mast, between a boom below and a gaff above. Both swing out to the left before the wind. */
function gaffRig(
  { at, high }: Pick<Mast, 'at' | 'high'>,
  [boom, gaff]: readonly [number, number],
  low: number,
  isSet: boolean,
  far: Far,
): readonly Face[] {
  const [throat, peak] = [0.68 * high, 0.86 * high];
  const mast = bar([0, 0, 1.5], [0, 0, high], 0.02 * high, SPAR, 0.007 * high);
  const [end, tip]: readonly Corner[] = [
    [0, -boom, low + 0.4],
    [0, -gaff, isSet ? peak : low + 1.4],
  ] as const;
  const spars = [
    ...bar([0, -0.3, low], end as Corner, 0.32, SPAR, 0.2),
    ...bar([0, -0.3, isSet ? throat : low + 0.9], tip as Corner, 0.26, SPAR, 0.16),
  ];
  const cloth = isSet
    ? sail(
        [
          [0, -0.35, low + 0.2],
          [0, -boom + 0.3, low + 0.6],
          [0, -gaff, peak - 0.2],
          [0, -0.35, throat - 0.2],
        ],
        0.07 * boom,
        far,
      )
    : asPart('sail', bar([0, -0.5, low + 0.55], [0, -boom + 0.8, low + 0.85], 0.7, CANVAS));
  const swung = turned([...asPart('timber', spars), ...cloth], isSet ? -26 : 0);
  return moved([...asPart('timber', mast), ...swung], [0, at, 0]);
}

/** A sail of three corners before the first mast. */
function jib(tack: Corner, head: Corner, sheet: Corner, far: Far): readonly Face[] {
  return sail([tack, sheet, head, head], 0.6, far);
}

interface Rigged {
  readonly long: number;
  readonly wide: number;
  /** How high its side stands over the water. */
  readonly side: number;
  readonly paint: Colour;
  readonly band?: Colour;
  readonly masts: readonly Mast[];
}

/** How wide a hull of wood is from its stern to its bow, against its full width there, and how far along it that is. */
const STATIONS = [
  [-0.5, 0.58],
  [-0.41, 0.82],
  [-0.24, 0.97],
  [0.02, 1],
  [0.22, 0.96],
  [0.36, 0.74],
  [0.45, 0.42],
  [0.5, 0.05],
] as const;
/** The same for one that is far off. */
const FEW_STATIONS = [STATIONS[0], STATIONS[2], STATIONS[4], STATIONS[7]] as const;

/**
 * A hull of wood. Its rail runs up to the bow and to the stern, and its deck lies deep within it. A band of another colour
 * may run along its side.
 */
function woodenHull(
  { long, wide, side, paint, band = paint }: Omit<Rigged, 'masts'>,
  far: Far,
): readonly Face[] {
  const stations = far === 'afar' ? FEW_STATIONS : STATIONS;
  const other = ([right, ahead, up]: Corner): Corner => [-right, ahead, up];
  const rise = (share: number) => 0.13 * long * share * share;
  const ring = (high: number, wider: number) => {
    return stations.map(([share, full]): Corner => {
      const up = high < 0 ? high : high * (side + rise(share));
      return [(wide / 2) * full * wider, share * long, up];
    });
  };
  const strip = (low: readonly Corner[], high: readonly Corner[], colour: Colour) => {
    return low.slice(1).map((front, at): Face => {
      const [back, over, above] = [low[at], high[at + 1], high[at]] as [Corner, Corner, Corner];
      return { corners: [back, front, over, above], paint: colour };
    });
  };
  const rows =
    far === 'afar'
      ? ([[-0.6, 1, paint]] as const)
      : ([
          [-0.6, 0.5, paint],
          [0.5, 0.72, band],
          [0.72, 1, paint],
        ] as const);
  const flank = rows.flatMap(([low, high, colour]) => {
    const at = (up: number) => ring(up, up < 0 ? 0.9 : 0.94 + 0.06 * up);
    return strip(at(low), at(high), colour);
  });
  const rail = ring(1, 1);
  const floor =
    far === 'afar' ? rail : rail.map(([right, ahead, up]): Corner => [0.94 * right, ahead, up - 0.9]);
  const deck = floor.slice(1).map((front, at): Face => {
    const back = floor[at] as Corner;
    return { corners: [other(back), back, front, other(front)], paint: PLANKS };
  });
  const inside =
    far === 'afar'
      ? []
      : strip(floor, rail, PLANKS).map(({ corners: [a, b, c, d] }): Face => {
          return { corners: [b, a, d, c], paint: PLANKS };
        });
  const [foot, head] = [ring(-0.6, 0.9)[0], rail[0]] as [Corner, Corner];
  const [keel, nose] = [ring(-0.6, 0.9).at(-1), rail.at(-1)] as [Corner, Corner];
  const ends: readonly Face[] = [
    { corners: [other(foot), foot, head, other(head)], paint },
    { corners: [keel, other(keel), other(nose), nose], paint },
  ];
  return [...flank, ...mirrored(flank), ...deck, ...inside, ...mirrored(inside), ...ends];
}

/** The hull of a ship, with what stands on its deck. */
function shipHull(ship: Rigged, far: Far): readonly Face[] {
  const { long, wide, side, paint } = ship;
  const body = woodenHull(ship, far);
  if (far === 'afar') return asPart('timber', body);
  const deck = side - 0.8;
  const [stern, bow] = [side + 0.026 * long, side + 0.02 * long];
  return asPart('timber', [
    ...body,
    ...block([-0.3 * wide, 0.3 * wide, -0.46 * long, -0.29 * long], [deck, stern], paint, { top: PLANKS }),
    ...block([-0.2 * wide, 0.2 * wide, 0.17 * long, 0.27 * long], [deck, side + 1], WHITE, { top: PLANKS }),
    ...block([-0.13 * wide, 0.13 * wide, -0.1 * long, 0.02 * long], [deck, side - 0.1], PLANKS, {
      top: TARRED,
    }),
    ...block([-0.22 * wide, -0.06 * wide, 0.06 * long, 0.16 * long], [deck, side + 0.2], WHITE, {
      top: TARRED,
    }),
    ...bar([0, 0.42 * long, bow], [0, 0.72 * long, side + 0.17 * long], 0.5, SPAR, 0.2),
  ]);
}

/** The ropes that hold a mast to both sides. */
function shrouds({ at, high }: Pick<Mast, 'at' | 'high'>, wide: number, side: number): readonly Face[] {
  const right = [-0.05, -0.16].flatMap((back) => {
    return bar([0.48 * wide, at + back * high * 0.5, side], [0, at, 0.76 * high], 0.09, TARRED, 0.07);
  });
  return [...right, ...mirrored(right)];
}

function rigged(ship: Rigged, isSet: boolean, far: Far): readonly Face[] {
  const { long, wide, side, masts } = ship;
  const [first, last] = [masts[0], masts.at(-1)] as [Mast, Mast];
  const isSquare = first.yards.length > 0;
  const nose = 0.5 * long;
  const jibs = isSet
    ? [0.98, 0.72].slice(0, far === 'afar' ? 1 : 2).flatMap((share, which) => {
        const out: Corner = [0, nose * (1 + 0.42 * share), side + 0.155 * long * share];
        return jib(
          out,
          [0, first.at + 1, first.high * (0.8 - 0.16 * which)],
          [-0.12 * wide, first.at + 2.2, side + 2.2],
          far,
        );
      })
    : [];
  return [
    ...shipHull(ship, far),
    ...masts.flatMap((mast) => {
      const ropes = far === 'close' ? shrouds(mast, wide, side) : [];
      if (isSquare) return [...squareRig(mast, isSet, far), ...ropes];
      return [...gaffRig(mast, [0.36 * long, 0.2 * long], side + 1.6, isSet, far), ...ropes];
    }),
    ...(isSquare
      ? gaffRig({ at: last.at, high: 0.72 * last.high }, [0.24 * long, 0.15 * long], side + 2, isSet, far)
      : []),
    ...jibs,
  ];
}

const SHIP: Rigged = {
  long: 46,
  wide: 10.5,
  side: 4.4,
  paint: TARRED,
  band: WHITE,
  masts: [
    { at: 13, high: 35, yards: [19, 15.5, 11.5, 8] },
    { at: -1.5, high: 38, yards: [21, 17, 12.5, 8.5] },
    { at: -15.5, high: 29, yards: [14.5, 11.5, 8.5] },
  ],
};
const BRIG: Rigged = {
  long: 32,
  wide: 8.4,
  side: 3.4,
  paint: colourOf('#4b3a2c'),
  band: colourOf('#b99b5a'),
  masts: [
    { at: 7.5, high: 27, yards: [15.5, 12.5, 9] },
    { at: -6, high: 29, yards: [16.5, 13, 9.5] },
  ],
};
const SCHOONER: Rigged = {
  long: 30,
  wide: 7.6,
  side: 2.7,
  paint: colourOf('#39443c'),
  masts: [
    { at: 6, high: 26, yards: [] },
    { at: -4.5, high: 27.5, yards: [] },
  ],
};

export const SHIPS = { ship: SHIP, brig: BRIG, schooner: SCHOONER } as const;

/** A ship with all its sails set, or one at rest with them rolled up. */
export function sailingShip(which: keyof typeof SHIPS, isSet: boolean, far: Far): readonly Face[] {
  return flat(rigged(SHIPS[which], isSet, far)).filter(isSeen);
}

/** A broad boat with one tall mast and one large sail, as they carry goods on rivers. */
export function sloop(paint: Colour, far: Far): readonly Face[] {
  const [long, wide, side] = [21, 7, 1.7];
  const mast = { at: 3.8, high: 27 };
  const onDeck =
    far === 'afar'
      ? []
      : [
          ...block([-1.6, 1.6, -7.5, -4], [side - 0.8, side + 0.8], WHITE, { top: PLANKS }),
          ...block([-1.3, 1.3, -1.8, 1.6], [side - 0.8, side + 0.1], PLANKS, { top: TARRED }),
          ...bar([0, 8.8, side + 0.6], [0, 15.5, side + 2], 0.34, SPAR, 0.2),
        ];
  return flat([
    ...asPart('timber', [...woodenHull({ long, wide, side, paint, band: WHITE }, far), ...onDeck]),
    ...gaffRig(mast, [15.5, 7.5], side + 1.5, true, far),
    ...jib([0, 15, side + 1.7], [0, 4.4, 21], [-0.8, 5, side + 1.6], far),
    ...(far === 'close' ? shrouds(mast, wide, side) : []),
  ]).filter(isSeen);
}

/** Half a wheel in a box on the right side of a boat, with its middle so far ahead and so high. */
function paddleBox(
  [near, out]: readonly [number, number],
  [ahead, up]: readonly [number, number],
  radius: number,
  far: Far,
): readonly Face[] {
  const many = far === 'close' ? 12 : 6;
  const ring = (right: number, share: number): Ring => {
    return Array.from({ length: many + 1 }, (_, at): Corner => {
      const turn = (at / many) * Math.PI;
      return [right, ahead + share * radius * Math.cos(turn), up + share * radius * Math.sin(turn)];
    });
  };
  const [inside, outside] = [ring(near, 1), ring(out, 1)];
  const top = outside.slice(1).map((corner, at): Face => {
    return {
      corners: [corner, outside[at] as Corner, inside[at] as Corner, inside[at + 1] as Corner],
      paint: WHITE,
    };
  });
  const fan = far === 'close' ? within(ring(out + 0.05, 0.62), colourOf('#b5893c')) : [];
  return [...top, ...within(outside, WHITE), ...fan];
}

/** A tall pipe for smoke. */
function funnel(
  right: number,
  ahead: number,
  [low, high]: readonly [number, number],
  half: number,
): readonly Face[] {
  return skin(
    [
      [[right, ahead, low], half, half],
      [[right, ahead, high], half, half],
      [[right, ahead, high + 0.1], 0, 0],
    ],
    SOOT,
    8,
  );
}

/** The beam that rocks over the engine of a boat with wheels, on its frame. */
function walkingBeam(ahead: number, [low, high]: readonly [number, number], long: number): readonly Face[] {
  const frame = [-1.4, 1.4].flatMap((side) => {
    return [-2, 2].flatMap((foot) => bar([side, ahead + foot, low], [0.5 * side, ahead, high], 0.34, SOOT));
  });
  const edge = (right: number): Ring => [
    [right, ahead - long / 2, high],
    [right, ahead, high - 0.8],
    [right, ahead + long / 2, high],
    [right, ahead, high + 0.8],
  ];
  return [
    ...frame,
    ...within(edge(0.25), SOOT),
    ...within(edge(-0.25).toReversed(), SOOT),
    ...sides(edge(0.25), edge(-0.25), SOOT).filter(isSeen),
  ];
}

/** A long white boat with a wheel on each side, for a river. */
export function steamboat(far: Far): readonly Face[] {
  const [long, wide] = [74, 9.6];
  const roof = colourOf('#c9c2b2');
  const box = paddleBox([6.2, 9.4], [2, 2.2], 5.2, far);
  const all = [
    ...hull({ long, wide, from: -0.5, to: 1.9, bow: 0.3, paint: WHITE }),
    ...hull({
      long: 0.99 * long,
      wide: 17,
      from: 1.9,
      to: 2.3,
      bow: 0.42,
      paint: colourOf('#7f8c84'),
      deck: PLANKS,
    }),
    ...box,
    ...mirrored(box),
    ...house({ at: -3, long: 54, wide: 12.4, from: 2.3, to: 5, roof, hasWindows: far !== 'afar' }),
    ...house({ at: -4, long: 44, wide: 9, from: 5.1, to: 7.6, roof, hasWindows: far !== 'afar' }),
    ...funnel(-2.6, 9, [5, 17], 0.75),
    ...funnel(2.6, 9, [5, 17], 0.75),
  ];
  if (far === 'afar') return all;
  return [
    ...all,
    ...house({ at: 15.5, long: 3.6, wide: 3.8, from: 7.6, to: 10.2, roof: colourOf('#7a3b2c') }),
    ...walkingBeam(0, [7.4, 13], 10),
    ...asPart('timber', bar([0, 33, 2], [0, 33, 13], 0.3, SPAR, 0.16)),
    ...asPart('timber', bar([0, -34, 2], [0, -34, 10], 0.24, SPAR, 0.14)),
  ];
}

/** A ship that carries people over an ocean. It is as long as two streets are apart. */
export function liner(far: Far): readonly Face[] {
  const [long, wide] = [220, 25];
  const [black, red, buff] = [colourOf('#1d1f22'), colourOf('#a4402c'), colourOf('#b98a4a')];
  const deck = colourOf('#b7a47f');
  const at = [48, 18, -12, -42];
  const pipes = at.flatMap((ahead) =>
    skin(
      [
        [[0, ahead, 22], 3.4, 4.6],
        [[0, ahead - 1.2, 38], 3.3, 4.4],
      ],
      buff,
      far === 'close' ? 12 : 6,
    ).concat(
      skin(
        [
          [[0, ahead - 1.2, 38], 3.32, 4.42],
          [[0, ahead - 1.4, 41], 3.3, 4.4],
          [[0, ahead - 1.4, 41.1], 0, 0],
        ],
        black,
        far === 'close' ? 12 : 6,
      ),
    ),
  );
  const houses = [
    ...house({ at: 2, long: 150, wide: 24, from: 12.5, to: 16, roof: deck, hasWindows: far !== 'afar' }),
    ...house({ at: 2, long: 128, wide: 21, from: 16, to: 19.4, roof: deck, hasWindows: far !== 'afar' }),
    ...house({ at: 2, long: 112, wide: 17, from: 19.4, to: 22, roof: deck, hasWindows: far !== 'afar' }),
  ];
  const all = [
    ...hull({ long, wide, from: -0.8, to: 1.2, bow: 0.24, paint: red }),
    ...hull({ long: 1.004 * long, wide: 1.01 * wide, from: 1.2, to: 12.5, bow: 0.24, paint: black, deck }),
    ...houses,
    ...pipes,
  ];
  if (far === 'afar') return all;
  const mast = (ahead: number) => bar([0, ahead, 12], [0, ahead - 2.5, 52], 0.9, buff, 0.4);
  // The boats that hang along both sides of the highest deck.
  const boats = Array.from({ length: far === 'close' ? 12 : 6 }, (_, which) => {
    const step = far === 'close' ? 8.6 : 17.2;
    const one = block([9.4, 11.4, -46 + step * which, -39 + step * which], [20.2, 21.8], WHITE);
    return [...one, ...mirrored(one)];
  });
  return [
    ...all,
    ...mast(84),
    ...mast(-72),
    ...house({ at: 60, long: 9, wide: 24, from: 19.4, to: 24.5 }),
    ...boats.flat(),
    ...block([-2.5, 2.5, 78, 84], [12.5, 14], TARRED),
    ...block([-2.5, 2.5, -84, -78], [12.5, 14], TARRED),
  ];
}

/** A ferry with a wheel on each side. It never turns round, so both its ends look alike. */
export function steamFerry(paint: Colour, far: Far): readonly Face[] {
  const [long, wide] = [50, 16.4];
  const roof = colourOf('#b7b0a2');
  const box = paddleBox([6.8, 8.8], [0, 1.6], 4.4, far);
  const all = [
    ...hull({ long, wide, from: -0.5, to: 1.8, bow: 0.3, goesBothWays: true, paint, deck: PLANKS }),
    ...box,
    ...mirrored(box),
    ...house({ long: 38, wide: 14, from: 1.8, to: 5.6, paint: WHITE, roof, hasWindows: far !== 'afar' }),
    ...funnel(0, 3.6, [5.6, 15], 0.8),
  ];
  if (far === 'afar') return all;
  const ends = [-13.5, 13.5].flatMap((at) => {
    return house({ at, long: 3, wide: 3.2, from: 5.6, to: 8.4, paint: WHITE, roof: colourOf('#7a3b2c') });
  });
  // Wagons drive through its middle from end to end.
  const gate = block([-2.6, 2.6, -19.1, 19.1], [1.8, 4.7], SOOT);
  return [...all, ...ends, ...gate, ...walkingBeam(-3.5, [5.5, 11.5], 8.4)];
}

const PADDLER: Looks = {
  skin: [0.23, 0.12, 0.072],
  hair: [0.011, 0.01, 0.012],
  hasLongHair: true,
  legs: colourOf('#7d6040'),
  shoes: colourOf('#6a4d33'),
  wears: 'jacket',
};

/** A boat cut out of one trunk, with three who paddle. */
export function canoe(far: Far): readonly Face[] {
  const [long, wide, wood] = [7.4, 0.96, colourOf('#5f452e')];
  const shape = { bow: 0.49, goesBothWays: true, paint: wood };
  // Its rim is the wood of the trunk, and what is dark within it is the hollow.
  const body = [
    ...hull({ ...shape, long, wide, from: -0.16, to: 0.42, deck: wood }),
    ...hull({ ...shape, long: 0.94 * long, wide: 0.8 * wide, from: 0.41, to: 0.43, deck: TARRED }),
  ];
  const sits = { close: driver, street: driverInAStreet, afar: driverFromAfar }[far];
  const coats = [PADDLER.skin, colourOf('#8f7049'), PADDLER.skin];
  const crew = [-2, 0.1, 2.1].flatMap((ahead, at) => {
    // They kneel, so their legs lie within the boat.
    const above = sits(PADDLER, coats[at] as Colour).filter(({ corners }) =>
      corners.every(([, , up]) => up > -0.06),
    );
    const side = at % 2 === 0 ? 1 : -1;
    const paddle = bar(
      [0.12 * side, ahead + 0.45, 0.98],
      [0.62 * side, ahead + 0.62, -0.1],
      0.05,
      SPAR,
      0.12,
    );
    return [...moved(above, [0, ahead, 0.36]), ...(far === 'afar' ? [] : asPart('timber', paddle))];
  });
  return [...asPart('timber', body), ...crew];
}
