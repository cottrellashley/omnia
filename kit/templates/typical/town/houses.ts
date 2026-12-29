import type { Range } from '../../../../contract/amounts.ts';
import type { Style } from '../../../../contract/buildings.ts';
import type { Offset } from '../../../../contract/plane.ts';
import { thrown } from '../../../../contract/seeds.ts';
import type { TypicalHouse } from '../../../../contract/towns.ts';
import type { Block, Quarter } from './plan.ts';
import { type HouseOnDays, housesOn, type Plot, plotsOf, ROOM, widestOf } from './plots.ts';
import type { Days, Suited, Town } from './town.ts';

/*
 * The houses of a block as they stand there: the line round each, its yard, how high it is and which way its roof runs.
 *
 * All places are told on the sheet of the town, in metres to the east and to the north of its middle.
 */

export interface HouseThere extends HouseOnDays {
  readonly plot: Plot;
  /** Where its middle lies. The house belongs to the tile that this place lies in. */
  readonly middle: Offset;
  /** The corners of its foot, in order: along its front first, and then round it. */
  readonly outline: readonly Offset[];
  readonly yard?: readonly Offset[];
  /** How high its walls reach. */
  readonly height: number;
  /** The way that the ridge of its roof runs along, with the length 1. */
  readonly ridge: Offset;
  /** How far it is over the street to the houses opposite, from its back to the next ones, and to those at its sides. */
  readonly street: number;
  readonly behind: number;
  readonly beside: number;
  /** The houses to its two sides that it stands against while it is there, at the end of its front and at its start. */
  readonly against: readonly [atEnd: Neighbour | undefined, atStart: Neighbour | undefined];
}

/** A house that another one stands wall to wall with. */
export interface Neighbour {
  readonly height: number;
  /** How far it goes back from the street, as a share of how far this one does. */
  readonly deep: number;
}

/** The seeds of the parts of one house. The first two are taken by how it was chosen. */
const [WIDE, DEEP, HIGH, ASIDE, BACK, TURNED] = [11, 12, 13, 14, 15, 16] as const;

/** All houses of a block that stand there at any time in some days. */
export function housesIn(
  town: Town,
  quarter: Quarter,
  block: Block,
  suited: readonly Suited<TypicalHouse>[],
  styles: ReadonlyMap<string, Style>,
  asked: Days,
): HouseThere[] {
  return plotsOf(town, quarter, block).flatMap((plots) => {
    const onPlots = plots.map((plot) => {
      return [...housesOn(town, plot, suited, asked)].map((house) => shapeOf(quarter, plot, house, styles));
    });
    return onPlots.flatMap((houses, at) => {
      return houses.map(({ deep, ...house }): HouseThere => {
        const beside = (other: number) => besides(house, deep, onPlots[other] ?? []);
        return { ...house, against: [beside(at + 1), beside(at - 1)] };
      });
    });
  });
}

/** The house beside another that stands there for as long as that one does, where the two share a wall. */
function besides(house: Days & { readonly of: TypicalHouse }, deep: number, others: readonly Shaped[]) {
  if (house.of.stands === 'free') return undefined;
  const other = others.find(({ of, from, to }) => {
    return of.stands !== 'free' && from <= house.from && to >= house.to;
  });
  return other && { height: other.height, deep: other.deep / deep };
}

/** A house with its shape, for whoever does not ask what stands beside it. */
export interface Shaped extends Omit<HouseThere, 'against'> {
  /** How far it goes back from the street, in metres. */
  readonly deep: number;
}

/** How high a floor is where the style of a house does not say it, in metres. */
const USUAL_FLOOR = 3;
/** Where so little would be left behind a house, it goes back to the end of its plot. In metres. */
const SLIT = 1.5;
/** Where streets wind, a house that stands free is turned out of its street by up to so many metres for each metre of it. */
const TURNS = 0.13;

export function shapeOf(
  quarter: Quarter,
  plot: Plot,
  house: HouseOnDays,
  styles: ReadonlyMap<string, Style>,
): Shaped {
  const { of, seed } = house;
  const { plan } = quarter;
  const by = (range: Range, part: number) => range.least + (range.most - range.least) * thrown(seed, part);
  const front = of.stands === 'free' ? frontOf(quarter, plot) : undefined;
  const most = front ? front.wide - 2 * ROOM : plot.wide;
  const wide = front || plot.wide > widestOf(of) ? Math.min(most, by(of.wide, WIDE)) : plot.wide;
  const wanted = Math.min(front ? front.deep - ROOM : plot.deep, of.deep ? by(of.deep, DEEP) : wide);
  const deep = !front && plot.deep - wanted < SLIT ? plot.deep : wanted;
  const many = of.floors.most - of.floors.least + 1;
  // Low houses are met more often than high ones.
  const floors = of.floors.least + Math.min(many - 1, Math.floor(many * thrown(seed, HIGH) ** 1.5));
  const style = styles.get(of.style);
  const rim = style?.roof.shape === 'flat' ? (style.roof.rim ?? 0) : 0;
  const placed = front ? freeOn(front, plan, of, seed, wide, deep) : wallToWallOn(quarter, plot, wide, deep);
  const { placeOf } = placed;
  const outline = of.outline === 'round' ? roundIn(placeOf) : SQUARE.map(([x, y]) => placeOf(x, y));
  const yard = of.outline === 'round a yard' ? yardIn(placeOf, wide, deep) : undefined;
  const runs = of.ridge ? of.ridge === 'along the street' : wide >= deep;
  return {
    ...house,
    plot,
    deep,
    middle: placeOf(0.5, 0.5),
    outline,
    ...(yard && { yard }),
    height: floors * (style?.floor ?? USUAL_FLOOR) + rim,
    ridge: runs ? wayFrom(placeOf(0, 0.5), placeOf(1, 0.5)) : wayFrom(placeOf(0.5, 0), placeOf(0.5, 1)),
    street: placed.front * 2 + (isEdge(plot) ? plan.mainStreets : plan.streets),
    behind: Math.max(1, 2 * (plot.deep - deep - placed.front)),
    beside: plot.wide - wide,
  };
}

/** Whether the front of a plot lies on a main street. */
function isEdge({ isFrontLow, across: [low, high] }: Plot): boolean {
  return isFrontLow ? low < NEAR_THE_EDGE : high > 1 - NEAR_THE_EDGE;
}

const NEAR_THE_EDGE = 0.04;

/** The corners of a house by its two shares: from one end of its front to the other, and from its front to its back. */
const SQUARE = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
] as const;

/** Where a house lies, by those two shares, and how far its front lies back from the street, in metres. */
interface PlacedOnPlot {
  readonly placeOf: (along: number, back: number) => Offset;
  readonly front: number;
}

/** A house from one side of its plot to the other. It shares its corners with those beside it, so no gap is left. */
function wallToWallOn(quarter: Quarter, plot: Plot, wide: number, deep: number): PlacedOnPlot {
  const {
    along: [left, right],
    across: [low, high],
    isFrontLow,
  } = plot;
  const [front, back] = isFrontLow ? [low, high] : [high, low];
  const [toEnd, toBack] = [((right - left) * wide) / plot.wide, ((back - front) * deep) / plot.deep];
  return {
    placeOf: (along, share) => quarter.placeOf(left + along * toEnd, front + share * toBack),
    front: 0,
  };
}

/** Where a plot meets its street, for a house that stands free and square to that. */
interface Front {
  /** The middle of it. */
  readonly foot: Offset;
  /** The way along the street, and the way from there into the plot. Both are 1 long. */
  readonly along: Offset;
  readonly away: Offset;
  /** How long the front is, and how far the plot goes back straight from it. Where streets cross askew, that is less. */
  readonly wide: number;
  readonly deep: number;
}

function frontOf(
  { placeOf }: Quarter,
  { along: [left, right], across: [low, high], isFrontLow }: Plot,
): Front {
  const [front, back] = isFrontLow ? [low, high] : [high, low];
  const middle = (left + right) / 2;
  const [start, end] = [placeOf(left, front), placeOf(right, front)];
  const [foot, far] = [placeOf(middle, front), placeOf(middle, back)];
  const along = wayFrom(start, end);
  const aside = along[0] * (far[1] - foot[1]) - along[1] * (far[0] - foot[0]);
  return {
    foot,
    along,
    // Away from the street is to the one side of the way along it or to the other.
    away: aside > 0 ? [0 - along[1], along[0]] : [along[1], 0 - along[0]],
    wide: Math.sqrt((end[0] - start[0]) ** 2 + (end[1] - start[1]) ** 2),
    deep: Math.abs(aside),
  };
}

function freeOn(
  { foot, wide: room, deep: back, ...ways }: Front,
  { winds }: Quarter['plan'],
  { outline }: TypicalHouse,
  seed: number,
  wide: number,
  deep: number,
): PlacedOnPlot {
  const aside = (room - wide - 2 * ROOM) * 0.7 * (thrown(seed, ASIDE) - 0.5);
  const behind = Math.max(0, back - deep - ROOM);
  const setBack = Math.min(
    behind,
    outline === 'round' ? behind * thrown(seed, BACK) : behind * (0.1 + 0.4 * thrown(seed, BACK)),
  );
  // It is turned no further than it has room for between its neighbours.
  const most = Math.max(0, (room - wide - ROOM) / 2 - Math.abs(aside)) / (setBack + deep);
  const turned = Math.min(most, Math.max(-most, TURNS * winds * (2 * thrown(seed, TURNED) - 1)));
  const [along, away] = [turnedALittle(ways.along, turned), turnedALittle(ways.away, turned)];
  return {
    placeOf: (share, toBack) => {
      const [x, y] = [aside + (share - 0.5) * wide, setBack + toBack * deep];
      return [foot[0] + x * along[0] + y * away[0], foot[1] + x * along[1] + y * away[1]];
    },
    front: setBack,
  };
}

function wayFrom([x, y]: Offset, [toX, toY]: Offset): Offset {
  const length = Math.sqrt((toX - x) ** 2 + (toY - y) ** 2);
  return length === 0 ? [1, 0] : [(toX - x) / length, (toY - y) / length];
}

/** A way that is turned so that its end goes that much of its length aside, and is 1 long again. */
function turnedALittle([x, y]: Offset, aside: number): Offset {
  const [toX, toY] = [x - aside * y, y + aside * x];
  const length = Math.sqrt(toX * toX + toY * toY);
  return [toX / length, toY / length];
}

/** The corners of a round house, as shares of its width and its depth. */
const ROUND = [
  [1, 0.5],
  [0.9045, 0.7939],
  [0.6545, 0.9755],
  [0.3455, 0.9755],
  [0.0955, 0.7939],
  [0, 0.5],
  [0.0955, 0.2061],
  [0.3455, 0.0245],
  [0.6545, 0.0245],
  [0.9045, 0.2061],
] as const;

function roundIn(placeOf: PlacedOnPlot['placeOf']): Offset[] {
  return ROUND.map(([x, y]) => placeOf(x, y));
}

/** The rooms round a yard are so deep, as a share of the shorter side of the house, and in metres. */
const [ROOMS, SHALLOWEST, DEEPEST] = [0.29, 2.6, 5.5] as const;
/** No yard is narrower than this, in metres. */
const NARROWEST = 2;

function yardIn(placeOf: PlacedOnPlot['placeOf'], wide: number, deep: number): Offset[] | undefined {
  const rooms = Math.min(DEEPEST, Math.max(SHALLOWEST, ROOMS * Math.min(wide, deep)));
  if (Math.min(wide, deep) - 2 * rooms < NARROWEST) return undefined;
  const [aside, back] = [rooms / wide, rooms / deep];
  return SQUARE.map(([x, y]) => placeOf(x === 0 ? aside : 1 - aside, y === 0 ? back : 1 - back));
}
