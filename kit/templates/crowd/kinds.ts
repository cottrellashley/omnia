import { CROWDS, type NameOfCrowd } from '../../looks/crowds.ts';
import type { NameOfPlant } from '../../looks/plants.ts';
import { barge, boatFromAfar, ferry, greatFerry, sail, tug, yacht } from './boats.ts';
import {
  bus,
  busCloseBy,
  busFromAfar,
  cab,
  carCloseBy,
  carFromAfar,
  carInAStreet,
  lorry,
  lorryFromAfar,
  van,
  vanCloseBy,
  vanFromAfar,
} from './cars.ts';
import { cart, type Far, wagon } from './carts.ts';
import {
  BREECHES_AND_GOWNS,
  COATS_OF_BLACK,
  COATS_OF_WOOL,
  COATS_TODAY,
  SOFT_HATS,
  TALL,
  TALL_HATS_AND_BONNETS,
  TODAY,
} from './clothes.ts';
import { chaise, coach, HATS_OF_RIDERS, horseCar, omnibus, rider } from './coaches.ts';
import { type Body, earlyCar, streetcar } from './early-cars.ts';
import { COATS as COATS_OF_HORSES } from './horses.ts';
import {
  gasLamp,
  gasLampFromAfar,
  type Looks,
  personCloseBy,
  personFromAfar,
  personInAStreet,
  streetLamp,
  streetLampFromAfar,
} from './people.ts';
import { type Colour, colourOf, type Face, kept } from './shapes.ts';
import { canoe, liner, SHIPS, sailingShip, sloop, steamboat, steamFerry } from './ships.ts';

/*
 * What each sort of a crowd may be. Of every 64 of a sort so many have one shape, and so many another.
 *
 * A shape is made when somebody asks for its sort, and not before. All of them together take some 60,000 faces, and hardly
 * any picture shows more than a few sorts.
 */

/** So many of one sort may be told apart. */
export const KINDS = 64;

/** A thing from close by, as it stands in a street, and from afar. */
type Shape = readonly [close: readonly Face[], street: readonly Face[], afar: readonly Face[]];

/** What one of a sort may be. Of every 64 of them, so many are this. */
export interface Kind {
  readonly shape: Shape;
  readonly of64: number;
  readonly paint?: Colour;
  /** How many times as high as its shape it is. */
  readonly high?: number;
}

const same = (faces: readonly Face[], afar = faces): Shape => [faces, faces, afar];

const CAR = kept((): Shape => [carCloseBy(), carInAStreet(), carFromAfar()]);
const VAN = kept((): Shape => [vanCloseBy(), van(), vanFromAfar()]);
const BUS = kept((): Shape => [busCloseBy(), bus(), busFromAfar()]);
const WHITE = colourOf('#e4e3de');

/** The paints of private cars, and how many of a hundred have each. Most cars are white, grey or black. */
const PAINTS: readonly (readonly [Colour, number])[] = [
  [[0.74, 0.74, 0.73], 16],
  [[0.7, 0.71, 0.72], 6],
  [[0.018, 0.019, 0.021], 16],
  [[0.03, 0.032, 0.035], 10],
  [[0.1, 0.105, 0.11], 13],
  [[0.24, 0.25, 0.26], 10],
  [[0.4, 0.41, 0.42], 8],
  [[0.03, 0.06, 0.15], 5],
  [[0.05, 0.09, 0.16], 3],
  [[0.25, 0.02, 0.018], 4],
  [[0.17, 0.02, 0.02], 3],
  [[0.06, 0.09, 0.07], 3],
  [[0.32, 0.27, 0.2], 3],
];
/** Every other car is higher than the lowest, as many of them are. */
const HEIGHTS = [1, 1.18, 1, 1.28, 1, 1.18];

/** So many cars of all paints, in their shares. */
function cars(of64: number): readonly Kind[] {
  const all = PAINTS.reduce((sum, [, share]) => sum + share, 0);
  let [before, given] = [0, 0];
  return PAINTS.flatMap(([paint, share]) => {
    before += share;
    const many = Math.round((before / all) * of64) - given;
    given += many;
    return Array.from({ length: many }, (_, at) => {
      return { shape: CAR(), of64: 1, paint, high: HEIGHTS[(given + at) % HEIGHTS.length] as number };
    });
  });
}

const vans = (): Kind => ({ shape: VAN(), of64: 4, paint: [0.56, 0.56, 0.55] });
const VANS = 4;
/** Nobody looks at the paint of what has none of its own. */
export const NONE: Colour = [0, 0, 0];

/**
 * So many people, each with a coat and a height of their own. The three lists have no common measure, so few are alike.
 */
function people(looks: readonly Looks[], coats: readonly Colour[]): readonly Kind[] {
  const shapes = looks.map((one): Shape => [personCloseBy(one), personInAStreet(one), personFromAfar(one)]);
  return Array.from({ length: KINDS }, (_, at): Kind => {
    return {
      shape: shapes[at % shapes.length] as Shape,
      of64: 1,
      paint: coats[at % coats.length] as Colour,
      high: TALL[at % TALL.length] as number,
    };
  });
}

/** Something from each of the three distances. */
const seen = (draw: (far: Far) => readonly Face[]): Shape => [draw('close'), draw('street'), draw('afar')];

const loaded = (): readonly Shape[] => [
  seen((far) => cart('barrels', far)),
  seen((far) => wagon('crates', far)),
  seen((far) => cart('sacks', far)),
  seen((far) => wagon('canvas', far)),
  seen((far) => cart('crates', far)),
  seen((far) => wagon('hay', far)),
  seen((far) => cart('hay', far)),
  seen((far) => wagon('barrels', far)),
];
const [GREEN, MAROON, YELLOW] = [colourOf('#24362c'), colourOf('#4a2023'), colourOf('#b88f35')];
const coaches = (): readonly Shape[] => [
  seen((far) => coach([0.014, 0.014, 0.016], YELLOW, far)),
  seen((far) => chaise([0.03, 0.022, 0.018], MAROON, far)),
  seen((far) => coach(GREEN, colourOf('#7c6a3a'), far)),
  seen((far) => chaise(GREEN, YELLOW, far)),
  seen((far) => coach(MAROON, colourOf('#8a2f22'), far)),
];
const riders = (): readonly Shape[] => {
  return HATS_OF_RIDERS.map((hat, at) => {
    return seen((far) => rider(COATS_OF_WOOL[2 * at] as Colour, hat, far));
  });
};
const longCoaches = (): readonly Shape[] => [
  seen((far) => omnibus(colourOf('#cdbf94'), colourOf('#8a2f22'), far)),
  seen((far) => omnibus(colourOf('#7a2c25'), YELLOW, far)),
  seen((far) => omnibus(colourOf('#3e5c4c'), colourOf('#c9a94f'), far)),
];
const horseCars = (): readonly Shape[] => [
  seen((far) => horseCar(colourOf('#8b2f24'), far)),
  seen((far) => horseCar(colourOf('#38573f'), far)),
  seen((far) => horseCar(colourOf('#b9892f'), far)),
];

/** Every ship as often as the next. */
function ships(isSet: boolean): readonly Shape[] {
  const all = Object.keys(SHIPS) as (keyof typeof SHIPS)[];
  return all.map((which) => seen((far) => sailingShip(which, isSet, far)));
}
/** The same boat in each of these paints. */
function inPaints(
  paints: readonly string[],
  boat: (paint: Colour, far: Far) => readonly Face[],
): readonly Shape[] {
  return paints.map((paint) => seen((far) => boat(colourOf(paint), far)));
}

/** Each of these shapes as often as the next, in its own colours. */
function shared(shapes: readonly Shape[]): readonly Kind[] {
  return Array.from({ length: KINDS }, (_, at) => ({ shape: shapes[at % shapes.length] as Shape, of64: 1 }));
}

/** The first cars. Nearly all are dark, every tenth is a yellow cab, and every eighth a small van. */
function earlyCars(): readonly Kind[] {
  const shape = (body: Body, spokes: Colour) => seen((far) => earlyCar(body, spokes, far));
  const [open, closed, box] = [
    shape('open', colourOf('#8a6a3c')),
    shape('closed', colourOf('#2b2a29')),
    shape('box', colourOf('#7a3328')),
  ];
  const paints = [
    colourOf('#1f1f21'),
    colourOf('#1c1d20'),
    colourOf('#26303f'),
    colourOf('#1e1e1f'),
    colourOf('#2c3a30'),
    colourOf('#4a2427'),
    colourOf('#222223'),
  ];
  return Array.from({ length: KINDS }, (_, at): Kind => {
    const paint = paints[at % paints.length] as Colour;
    if (at % 10 === 4) return { shape: closed, of64: 1, paint: [0.55, 0.32, 0.03] };
    if (at % 8 === 7) return { shape: box, of64: 1, paint: at % 16 === 7 ? colourOf('#3f5a4a') : paint };
    return { shape: at % 5 < 2 ? open : closed, of64: 1, paint };
  });
}
function streetcars(): readonly Kind[] {
  const shape = seen(streetcar);
  return ['#8f2f25', '#9a7433', '#2f5540', '#8f2f25'].map((paint) => {
    return { shape, of64: 16, paint: colourOf(paint) };
  });
}

/** All that horses draw, each with horses of some colour. */
function byHorse(shapes: readonly Shape[]): readonly Kind[] {
  const coats = COATS_OF_HORSES.flatMap(([paint, many]) => Array.from({ length: many }, () => paint));
  return Array.from({ length: KINDS }, (_, at): Kind => {
    // Every shape comes with every colour, one round of shapes after the other.
    const coat = coats[(5 * at + Math.floor(at / shapes.length)) % coats.length] as Colour;
    return { shape: shapes[at % shapes.length] as Shape, of64: 1, paint: coat };
  });
}

const alone = (shape: Shape, paint?: Colour): readonly Kind[] => [
  { shape, of64: KINDS, ...(paint && { paint }) },
];

/** What each sort looks like. Plants are drawn by themselves. */
const MODELS: Readonly<Record<Exclude<NameOfCrowd, NameOfPlant>, () => readonly Kind[]>> = {
  car: () => [...cars(KINDS - VANS), vans()],
  'car or cab': () => {
    const [close, street, afar] = CAR();
    return [
      { shape: [cab(close), cab(street), afar], of64: 11, paint: [0.78, 0.42, 0.02] },
      { shape: BUS(), of64: 1, paint: [0.55, 0.58, 0.62] },
      vans(),
      ...cars(KINDS - 12 - VANS),
    ];
  },
  lorry: () => alone(same(lorry(), lorryFromAfar()), [0.2, 0.05, 0.04]),
  bus: () => alone(BUS(), [0.55, 0.58, 0.62]),
  lamp: () => alone(same(streetLamp(), streetLampFromAfar())),
  ferry: () => {
    const afar = boatFromAfar([27, 8], [1.9, 5.4], [WHITE, WHITE, colourOf('#d9d7d0')]);
    return alone(same(ferry(), afar));
  },
  'great ferry': () => alone(same(greatFerry())),
  tug: () => {
    const paints = [colourOf('#3a2f2b'), colourOf('#a8452e'), colourOf('#d9d7d0')] as const;
    return alone(same(tug(), boatFromAfar([26, 8.6], [2.1, 5.6], paints)));
  },
  barge: () => alone(same(barge())),
  yacht: () => alone(same(yacht(), boatFromAfar([15, 4.3], [1.5, 2.8], [WHITE, WHITE, WHITE]))),
  sail: () => alone(same(sail())),
  person: () => people(TODAY, COATS_TODAY),
  cart: () => byHorse(loaded()),
  coach: () => byHorse(coaches()),
  rider: () => byHorse(riders()),
  omnibus: () => byHorse(longCoaches()),
  'horse car': () => byHorse(horseCars()),
  'gas lamp': () => alone(same(gasLamp(), gasLampFromAfar())),
  'person in breeches or gown': () => people(BREECHES_AND_GOWNS, COATS_OF_WOOL),
  'person in tall hat or bonnet': () => people(TALL_HATS_AND_BONNETS, COATS_OF_BLACK),
  'person in soft hat': () => people(SOFT_HATS, COATS_TODAY),
  'early car': earlyCars,
  streetcar: streetcars,
  'sailing ship': () => shared(ships(true)),
  'ship at rest': () => shared(ships(false)),
  sloop: () => shared(inPaints(['#33503f', '#5a3a2a', '#27303b'], sloop)),
  steamboat: () => alone(seen(steamboat)),
  'steam ferry': () => shared(inPaints(['#7a2f26', '#2f5a46', '#a5823b'], steamFerry)),
  canoe: () => alone(seen(canoe)),
  liner: () => alone(seen(liner)),
};

/**
 * Makes each of the 64 things that one of a sort may be, by the place of the sort in CROWDS. Plants have none. Whoever needs
 * them again keeps them.
 */
export function kindsOf(look: number): readonly Kind[] {
  const makes: Readonly<Record<string, () => readonly Kind[]>> = MODELS;
  const kinds = makes[CROWDS[look]?.name ?? '']?.() ?? [];
  return kinds.flatMap((kind) => Array.from({ length: kind.of64 }, () => kind));
}
