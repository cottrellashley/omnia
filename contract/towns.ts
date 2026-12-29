import { type Range, range, share } from './amounts.ts';
import { type Colour, colour, type RoofShape, type Style, styles } from './buildings.ts';
import { type Evidence, evidenceFor } from './evidence.ts';
import { type Id, id } from './names.ts';
import { perhaps } from './nearest.ts';
import { metres } from './places.ts';
import {
  andThen,
  eachNamed,
  type Fields,
  type Given,
  inside,
  list,
  name,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  repeatIn,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';
import { type Suits, suits } from './suits.ts';
import type { Span } from './time/dates.ts';
import { duration, type Life, lifeOnGround } from './time/life.ts';

/*
 * Typical towns: how the streets of a town run and what its houses look like, wherever nobody has told of either.
 *
 * Nobody knows every house of every town there ever was. So a globe says which sorts of houses there were, and which ways
 * to lay out a town: when, in which regions, in which climate, and in how large a town. A rule in the kit
 * (`kit/templates/typical/town`) then lays out a town from little: where its middle is, how far it reached in each year,
 * its region, its climate, and a number by chance. So the same town is the same for everybody.
 *
 * Few sorts give many towns. A plan never names the houses that stand in it. It says how wide its plots are, and each plot
 * takes a house that fits the plot, the year, the region and the climate. When that one has had its time, the next is
 * built by what suits the later year.
 */
export interface TypicalTowns {
  /** The globe that they stand on. It has typical ground. */
  readonly of: Id;
  /** The kind of typical ground that lies under a town, by its name. */
  readonly ground: string;
  /** Other kinds for the towns of some climates. A town has the first of them that suits it, and else the one above. */
  readonly grounds: readonly GroundOfTowns[];
  /** The parts of the globe where people build in ways of their own. A town lies in one of them. */
  readonly regions: readonly string[];
  /** What the houses look like, as a piece of ground says it. */
  readonly styles: readonly Style[];
  readonly houses: readonly TypicalHouse[];
  readonly plans: readonly TownPlan[];
  readonly covers: readonly TownCover[];
  readonly evidence: readonly Evidence[];
}

/** A kind of typical ground that lies under the towns of a climate. */
export interface GroundOfTowns extends Suits {
  readonly ground: string;
}

/** The names of all kinds of ground that lie under towns. */
export function groundsOfTowns({ ground, grounds }: Pick<TypicalTowns, 'ground' | 'grounds'>): string[] {
  return [ground, ...grounds.map((other) => other.ground)];
}

/** Which towns something belongs to. What is left out asks for nothing. */
export interface InTowns extends Suits {
  /** In which years it was built or laid out. */
  readonly life?: Life;
  readonly regions?: readonly string[];
  /** A piece of the globe that keeps apart what one region holds side by side. */
  readonly within?: Within;
  /** How far such a town reaches from its middle, in metres. */
  readonly reach?: Range;
  /** How often it is met beside others that suit a town as well. Without this, as often as they are. */
  readonly often: number;
}

/** A piece of a globe between two longitudes, from the west to the east, and two latitudes. All four in degrees. */
export interface Within {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

/** A sort of house. */
export interface TypicalHouse extends InTowns {
  readonly name: string;
  readonly style: string;
  /** Each house takes one of these for its walls, and one for its roof. Without them it has those of its style. */
  readonly colours?: readonly Colour[];
  readonly roofColours?: readonly Colour[];
  readonly outline: Outline;
  /** Whether it fills its plot from one side to the other, or stands free on it. */
  readonly stands: 'wall to wall' | 'free';
  /** Along the street, and away from it, in metres. A round house is as deep as it is wide. */
  readonly wide: Range;
  readonly deep?: Range;
  readonly floors: Range;
  /** How long one stands before another is built in its place. That is the mean. */
  readonly lasts: Span;
  /** Which way the ridge of its roof runs. Without this it runs along the longer side. */
  readonly ridge?: 'along the street' | 'away from the street';
  /**
   * Where in a town it stands, as a share of the way from the middle to the edge. Without this, anywhere. In a place that
   * reaches less than `VILLAGE` it says nothing, because nobody lives far from the edge there.
   */
  readonly out?: Range;
}

export const OUTLINES = ['square', 'round', 'round a yard'] as const;
export type Outline = (typeof OUTLINES)[number];

/**
 * A way to lay out a part of a town. A town keeps the plan of the time when it first reached a place. So an old town lies
 * in the middle of the newer ones round it.
 */
export interface TownPlan extends InTowns {
  readonly name: string;
  /** How much its streets wind: 0 is straight, and 1 is as much as they can. */
  readonly winds: number;
  /**
   * How far its streets are turned from north to the east, in degrees: 0 for a town that lies by the compass. Each town
   * strays from that a little. Without this a town lies any way, by chance.
   */
  readonly turned?: number;
  /** How long a block is between two streets, and how deep, in metres. */
  readonly blocks: { readonly long: number; readonly deep: number };
  /** How wide its plots are along the street, in metres. */
  readonly plots: Range;
  /** How wide its streets are, and those that part the town into quarters, in metres. */
  readonly streets: number;
  readonly mainStreets: number;
  /** How wide the square in its middle is, in metres. Without this it has none. */
  readonly square?: number;
  /** How many of its plots have a house, as a share, in the middle of the town and at its edge. */
  readonly full: { readonly middle: number; readonly edge: number };
}

/**
 * What the ground of a town is covered with, beside its houses: the yards of its blocks, the pavements along its streets,
 * the streets, and the square in the middle. Each lies over those before it.
 */
export const LAID_ON = ['yards', 'pavements', 'streets', 'squares'] as const;

export interface TownCover extends InTowns {
  /** The name of one of the covers of the typical ground. */
  readonly cover: string;
  readonly on: (typeof LAID_ON)[number];
  /** How wide a pavement is on each side of a street, in metres. */
  readonly wide?: number;
}

/** A town is parted into quarters by its main streets. One is so wide, in metres. No block is longer than that. */
export const QUARTER = 240;

/** What reaches less than this from its middle, in metres, is a village. */
export const VILLAGE = 250;

const above = number('a number, more than 0', (value) => value > 0);
const longitude = number('degrees, from -180 to 180', (angle) => angle >= -180 && angle <= 180);
const latitude = number('degrees, from -90 to 90', (angle) => angle >= -90 && angle <= 90);
const fromNorth = number('degrees from north to the east, from -90 to 90', (angle) => {
  return angle >= -90 && angle <= 90;
});
const within: Reader<Within> = andThen(
  record<Within>({ west: longitude, south: latitude, east: longitude, north: latitude }),
  (piece, given) => {
    if (piece.south < piece.north) return piece;
    return refuse(given, 'Give a "north" that lies further north than the "south".');
  },
);
const floors = number('a whole number of floors, 1 or more', (many) => Number.isInteger(many) && many >= 1);

function inTowns(terms: Terms): Fields<InTowns> {
  return {
    ...suits,
    life: optional(lifeOnGround(terms)),
    regions: optional(list(name)),
    within: optional(within),
    reach: optional(range(number('metres, 0 or more', (length) => length >= 0))),
    often: optional(above, 1),
  };
}

export function typicalTowns(terms: Terms): Reader<TypicalTowns> {
  const house = andThen(
    record<TypicalHouse>({
      name,
      style: name,
      colours: optional(list(colour)),
      roofColours: optional(list(colour)),
      outline: optional(oneOf(...OUTLINES), 'square'),
      stands: oneOf('wall to wall', 'free'),
      wide: range(metres),
      deep: optional(range(metres)),
      floors: optional(range(floors), { least: 1, most: 1 }),
      lasts: duration(terms),
      ridge: optional(oneOf('along the street', 'away from the street')),
      out: optional(range(share)),
      ...inTowns(terms),
    }),
    itsShape,
  );
  const plan = andThen(
    record<TownPlan>({
      name,
      winds: optional(share, 0),
      turned: optional(fromNorth),
      blocks: record<TownPlan['blocks']>({ long: metres, deep: metres }),
      plots: range(metres),
      streets: metres,
      mainStreets: metres,
      square: optional(metres),
      full: optional(record<TownPlan['full']>({ middle: share, edge: share }), { middle: 1, edge: 1 }),
      ...inTowns(terms),
    }),
    itsBlocks,
  );
  const cover = andThen(
    record<TownCover>({ cover: name, on: oneOf(...LAID_ON), wide: optional(metres), ...inTowns(terms) }),
    (cover, given) => {
      const isPavement = cover.on === 'pavements';
      if (isPavement && cover.wide === undefined) {
        say(given, 'Say in "wide" how wide this pavement is, in metres.');
      }
      if (!isPavement && cover.wide !== undefined) {
        say(inside(given, 'wide'), `Only a pavement says how wide it is. Leave this out.`);
      }
      return cover;
    },
  );
  const fields = record<TypicalTowns>({
    of: { field: 'typical towns', reader: id },
    ground: name,
    grounds: optional(list(record<GroundOfTowns>({ ground: name, ...suits })), []),
    regions: optional(list(name), []),
    styles,
    houses: eachNamed(house),
    plans: eachNamed(plan),
    covers: optional(list(cover, 0), []),
    evidence: evidenceFor('houses', 'plans', 'covers'),
  });
  return andThen(fields, itsOwnNames);
}

/** The roofs that a round house can have: those that come to a point in the middle, and those that lie flat. */
const ON_ROUND: readonly RoofShape[] = ['flat', 'pyramid', 'dome'];

function itsShape(house: TypicalHouse, given: Given): TypicalHouse {
  const isRound = house.outline === 'round';
  if (isRound && house.stands !== 'free') {
    say(
      inside(given, 'stands'),
      'A round house cannot fill its plot from side to side. Let it stand "free".',
    );
  }
  if (isRound && house.deep) {
    say(inside(given, 'deep'), 'A round house is as deep as it is wide. Leave this out.');
  }
  if (!isRound && !house.deep) say(given, 'Say in "deep" how far such a house goes back from the street.');
  return house;
}

function itsBlocks(plan: TownPlan, given: Given): TownPlan {
  const { blocks, plots, full } = plan;
  if (full.edge > full.middle) {
    const said = 'A town is never fuller at its edge than in its middle. Give "edge" no more than "middle".';
    say(inside(given, 'full'), said);
  }
  for (const side of ['long', 'deep'] as const) {
    if (blocks[side] <= QUARTER) continue;
    const said = `A block is no longer than ${QUARTER} m, because main streets lie that far apart. Give less.`;
    say(inside(given, 'blocks', side), said);
  }
  if (plots.least > blocks.long) {
    say(
      inside(given, 'plots'),
      'These plots are wider than a block is long. Give narrower ones, or longer blocks.',
    );
  }
  return plan;
}

function itsOwnNames(towns: TypicalTowns, given: Given): TypicalTowns {
  const { regions, houses, plans, covers } = towns;
  const twice = repeatIn(regions);
  if (twice >= 0)
    say(inside(given, 'regions', twice), `"${regions[twice]}" stands here twice. Name it once.`);
  const known = new Map(towns.styles.map((style) => [style.name, style]));
  for (const [at, { style, outline, ridge }] of houses.entries()) {
    const shape = known.get(style)?.roof.shape;
    if (shape === undefined) {
      const said = `There is no style "${style}" here.${perhaps(style, [...known.keys()])}`;
      say(inside(given, 'houses', at, 'style'), said);
    }
    if (outline === 'round' && !ON_ROUND.includes(shape as RoofShape)) {
      const said = `The roof of the style "${style}" is ${shape}, and a round house has none like that. Give it a style whose roof is flat, a pyramid or a dome.`;
      say(inside(given, 'houses', at, 'style'), said);
    }
    if (ridge !== undefined && shape !== 'gabled' && shape !== 'hipped') {
      const said = `The roof of the style "${style}" is ${shape}, so it has no ridge. Leave this out.`;
      say(inside(given, 'houses', at, 'ridge'), said);
    }
  }
  for (const [field, all] of Object.entries({ houses, plans, covers })) {
    for (const [at, { regions: named = [] }] of all.entries()) {
      const strange = named.findIndex((region) => !regions.includes(region));
      if (strange < 0) continue;
      const region = named[strange];
      const said = `There is no region "${region}" here.${perhaps(region, regions)} Correct the name, or add it to "regions".`;
      say(inside(given, field, at, 'regions', strange), said);
    }
  }
  return towns;
}
