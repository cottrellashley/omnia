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
  /** How far it is over the street to the houses opposite, and from its back to the next ones. */
  readonly street: number;
  readonly behind: number;
  /** What lies to its two sides, at the end of its front and at its start. */
  readonly beside: readonly [atEnd: Beside, atStart: Beside];
}

/** What lies to one side of a house. */
export interface Beside {
  /** How far it is to whatever stands next there, in metres. */
  readonly gap: number;
  /** The house that it shares its wall with, for as long as it is there itself. */
  readonly against?: Neighbour;
}

/** A house that another one stands wall to wall with. */
export interface Neighbour extends Pick<HouseThere, 'middle' | 'outline' | 'height'> {
  /** How far it goes back from the street, as a share of how far that other one does. */
  readonly goesBack: number;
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
      return [...housesOn(town, plot, suited, asked)].flatMap((house) => {
        return shapeOf(quarter, plot, house, styles) ?? [];
      });
    });
    return onPlots.flatMap((houses, at) => {
      const next = (other: number) => ({
        houses: onPlots[other] ?? [],
        // At the end of a row lies a street.
        wide: plots[other]?.wide ?? quarter.plan.streets,
      });
      return houses.map((house): HouseThere => {
        const { deep, leaves, ...there } = house;
        return {
          ...there,
          beside: [besides(house, 'end', next(at + 1)), besides(house, 'start', next(at - 1))],
        };
      });
    });
  });
}

/** What lies at the end of the front of a house, or at its start, where the next plot is so wide and has these houses. */
function besides(
  { of, from, to, deep, leaves }: Shaped,
  side: 'end' | 'start',
  { houses, wide }: { readonly houses: readonly Shaped[]; readonly wide: number },
): Beside {
  // What a house that stands free leaves to its two sides is about as much as lies between it and the next one.
  if (of.stands === 'free') return { gap: leaves };
  const next = houses.find((other) => other.of.stands !== 'free' && other.from <= from && other.to >= to);
  // Any other house begins where its plot does. So what it leaves of that lies at its end.
  if (!next) return { gap: wide + (side === 'end' ? leaves : 0) };
  const gap = side === 'end' ? leaves : next.leaves;
  return gap > 0 ? { gap } : { gap, against: { ...next, goesBack: next.deep / deep } };
}

/** A house with its shape, for whoever does not ask what stands beside it. */
export interface Shaped extends Omit<HouseThere, 'beside'> {
  /** How far it goes back from the street, in metres. */
  readonly deep: number;
  /** How much of the front of its plot it leaves free, in metres. */
  readonly leaves: number;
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
): Shaped | undefined {
  const { of, seed } = house;
  const { plan } = quarter;
  const by = (range: Range, part: number) => range.least + (range.most - range.least) * thrown(seed, part);
  const wanted = { wide: by(of.wide, WIDE), deep: of.deep && by(of.deep, DEEP) };
  const placed =
    of.stands === 'free' ? freeOn(quarter, plot, of, seed, wanted) : wallToWallOn(quarter, plot, of, wanted);
  if (!placed) return undefined;
  const { placeOf, wide, deep } = placed;
  const many = of.floors.most - of.floors.least + 1;
  // Low houses are met more often than high ones.
  const floors = of.floors.least + Math.min(many - 1, Math.floor(many * thrown(seed, HIGH) ** 1.5));
  const style = styles.get(of.style);
  const rim = style?.roof.shape === 'flat' ? (style.roof.rim ?? 0) : 0;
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
    leaves: plot.wide - wide,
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

/** How large its builder wants a house, in metres. */
interface WantedSize {
  readonly wide: number;
  /** Without it, it is as deep as it is wide. */
  readonly deep: number | undefined;
}

/** Where a house lies, by those two shares, how large it is, and how far its front lies back from the street, in metres. */
interface PlacedOnPlot {
  readonly placeOf: (along: number, back: number) => Offset;
  readonly wide: number;
  readonly deep: number;
  readonly front: number;
}

/** A house from one side of its plot to the other. It shares its corners with those beside it, so no gap is left. */
function wallToWallOn(quarter: Quarter, plot: Plot, of: TypicalHouse, wanted: WantedSize): PlacedOnPlot {
  const {
    along: [left, right],
    across: [low, high],
    isFrontLow,
  } = plot;
  const wide = plot.wide > widestOf(of) ? Math.min(plot.wide, wanted.wide) : plot.wide;
  const goesBack = Math.min(plot.deep, wanted.deep ?? wide);
  const deep = plot.deep - goesBack < SLIT ? plot.deep : goesBack;
  const [front, back] = isFrontLow ? [low, high] : [high, low];
  const [toEnd, toBack] = [((right - left) * wide) / plot.wide, ((back - front) * deep) / plot.deep];
  return {
    placeOf: (along, share) => quarter.placeOf(left + along * toEnd, front + share * toBack),
    wide,
    deep,
    front: 0,
  };
}

/**
 * A plot as it lies from its street, for a house that stands free and square to that. Its places are told in metres: along
 * the street from the middle of its front, and straight away from there.
 */
interface FromStreet {
  readonly foot: Offset;
  /** The way along the street, and the way into the plot. Both are 1 long. */
  readonly along: Offset;
  readonly away: Offset;
  /** The four sides of it, each through three places. Those between two neighbours go from the street to the back. */
  readonly front: Side;
  readonly back: Side;
  readonly left: Side;
  readonly right: Side;
}

type Side = readonly [Offset, Offset, Offset];

function fromStreet(
  { placeOf }: Quarter,
  { along: [left, right], across: [low, high], isFrontLow }: Plot,
): FromStreet {
  const [front, back] = isFrontLow ? [low, high] : [high, low];
  const [middle, half] = [(left + right) / 2, (low + high) / 2];
  const [start, end, far] = [placeOf(left, front), placeOf(right, front), placeOf(middle, back)];
  const foot: Offset = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
  const along = wayFrom(start, end);
  const aside = along[0] * (far[1] - foot[1]) - along[1] * (far[0] - foot[0]);
  // Away from the street is to the one side of the way along it or to the other.
  const away: Offset = aside > 0 ? [0 - along[1], along[0]] : [along[1], 0 - along[0]];
  const seen = ([x, y]: Offset): Offset => {
    const [toX, toY] = [x - foot[0], y - foot[1]];
    return [toX * along[0] + toY * along[1], toX * away[0] + toY * away[1]];
  };
  const corners = [start, end, placeOf(left, back), placeOf(right, back)].map(seen);
  const [frontLeft, frontRight, backLeft, backRight] = corners as [Offset, Offset, Offset, Offset];
  return {
    foot,
    along,
    away,
    front: [frontLeft, seen(placeOf(middle, front)), frontRight],
    back: [backLeft, seen(far), backRight],
    left: [frontLeft, seen(placeOf(left, half)), backLeft],
    right: [frontRight, seen(placeOf(right, half)), backRight],
  };
}

/** How far along the street a side of a plot lies, at the places of it that are so far back from the street. */
function alongAt(side: Side, from: number, to: number): number[] {
  return [0, 1].flatMap((at) => {
    const [[x, y], [toX, toY]] = [side[at] as Offset, side[at + 1] as Offset];
    const [low, high] = [Math.max(from, Math.min(y, toY)), Math.min(to, Math.max(y, toY))];
    if (low > high || y === toY) return [];
    return [low, high].map((back) => x + ((back - y) / (toY - y)) * (toX - x));
  });
}

/** A house with room all round it, square to its street or nearly so. There is none where the plot has no room for it. */
function freeOn(
  quarter: Quarter,
  plot: Plot,
  { outline }: TypicalHouse,
  seed: number,
  wanted: WantedSize,
): PlacedOnPlot | undefined {
  const { foot, along, away, front, back, left, right } = fromStreet(quarter, plot);
  // Where its street bends, the plot begins further back.
  const from = Math.max(0, ...front.map(([, y]) => y));
  const behind = Math.min(...back.map(([, y]) => y)) - ROOM - from;
  const most = Math.min(behind, wanted.deep ?? wanted.wide);
  const spare = behind - most;
  const setBack = from + spare * (outline === 'round' ? thrown(seed, BACK) : 0.1 + 0.4 * thrown(seed, BACK));
  const [start, end] = [
    Math.max(...alongAt(left, setBack, setBack + most), front[0][0]) + ROOM,
    Math.min(...alongAt(right, setBack, setBack + most), front[2][0]) - ROOM,
  ];
  const wide = Math.min(end - start, wanted.wide);
  const deep = wanted.deep === undefined ? Math.min(most, wide) : most;
  if (wide < NARROW || deep < NARROW) return undefined;
  const beside = end - start - wide;
  const aside = beside * 0.7 * (thrown(seed, ASIDE) - 0.5);
  // It is turned no further than it has room for between its neighbours, and before it and behind it.
  const room = Math.min(beside / 2 - Math.abs(aside), setBack - from, behind + from - setBack - deep);
  const furthest = room / (0.5 * Math.sqrt(wide * wide + deep * deep));
  const turns = TURNS * quarter.plan.winds * (2 * thrown(seed, TURNED) - 1);
  const turned = Math.min(furthest, Math.max(0 - furthest, turns));
  const [beam, ahead] = [turnedALittle(along, away, turned), turnedALittle(away, along, 0 - turned)];
  const [x, y] = [(start + end) / 2 + aside, setBack + deep / 2];
  const middle = [0, 1].map((axis) => {
    return (foot[axis] as number) + x * (along[axis] as number) + y * (away[axis] as number);
  }) as [number, number];
  return {
    placeOf: (share, toBack) => {
      const [toSide, on] = [(share - 0.5) * wide, (toBack - 0.5) * deep];
      return [middle[0] + toSide * beam[0] + on * ahead[0], middle[1] + toSide * beam[1] + on * ahead[1]];
    },
    wide,
    deep,
    front: setBack,
  };
}

/** No house is narrower or less deep than this, in metres. */
const NARROW = 2.2;

function wayFrom([x, y]: Offset, [toX, toY]: Offset): Offset {
  const length = Math.sqrt((toX - x) ** 2 + (toY - y) ** 2);
  return length === 0 ? [1, 0] : [(toX - x) / length, (toY - y) / length];
}

/** A way that is turned toward another so that its end goes that much of its length aside, and is 1 long again. */
function turnedALittle([x, y]: Offset, [asideX, asideY]: Offset, much: number): Offset {
  const length = Math.sqrt(1 + much * much);
  return [(x + much * asideX) / length, (y + much * asideY) / length];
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
