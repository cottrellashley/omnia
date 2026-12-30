import { sineAndCosine } from '../../../../contract/angles.ts';
import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { QUARTER, type TownPlan } from '../../../../contract/towns.ts';
import { noiseAt } from '../noise.ts';
import { suitedIn, type Town, takenBy, whenWithin } from './town.ts';

/*
 * How a town is laid out: in quarters between main streets, and each of those in blocks between its own streets.
 *
 * All of it is told by numbers that count the quarters and the blocks. So any part of a town can be worked out without the
 * rest, and two tiles that lie side by side come to the same streets.
 *
 * The town is first laid out on an even net. Then the corners of the net stray, and all that lies on it is bent a little, as
 * much as its streets wind. So the streets of an old town curve and those of a new one are straight, and where the two
 * meet, they join.
 */

/** A town with its streets. Each quarter is worked out once, when it is first asked for. */
export interface TownLaid {
  readonly town: Town;
  /** Where the centre lies on the unturned net, in metres, and the turn of the net on its sheet. */
  readonly middle: Offset;
  readonly turn: readonly [sine: number, cosine: number];
  readonly planAt: (column: number, row: number) => TownPlan | undefined;
  /** The quarter at a place of the net, or nothing where the town never came. */
  readonly quarterAt: (column: number, row: number) => Quarter | undefined;
  /** The quarters that may reach into a box on the sheet of the town. */
  readonly quartersIn: (box: Box) => readonly Quarter[];
}

/** A box on the sheet of a town, in metres to the east and to the north of its middle. */
export interface Box {
  readonly left: number;
  readonly right: number;
  readonly low: number;
  readonly high: number;
}

/**
 * A quarter. A place in it is told by two shares: along its blocks, and across them. Each goes from 0 at one main street to
 * 1 at the next.
 */
export interface Quarter {
  readonly plan: TownPlan;
  readonly seed: number;
  /** Where a place in it lies on the sheet of the town. */
  readonly placeOf: PlaceIn;
  /** How far it is through the quarter along its blocks and across them, in metres. */
  readonly long: number;
  readonly wide: number;
  readonly blocks: readonly Block[];
  readonly streets: readonly StreetHere[];
}

export type PlaceIn = (along: number, across: number) => Offset;

/** A part of a quarter: from one share to another along its blocks, and across them. */
export interface PartOfQuarter {
  readonly along: readonly [from: number, to: number];
  readonly across: readonly [from: number, to: number];
}

/** A block, without the streets round it. */
export interface Block extends PartOfQuarter {
  readonly seed: number;
  /** Whether it is the open square in the middle of the town. */
  readonly isSquare: boolean;
}

/** A street. It runs along the blocks or across them, so it has no width in one of its two shares. */
export interface StreetHere extends PartOfQuarter {
  /** In metres. */
  readonly width: number;
  readonly isMain: boolean;
}

/** The seeds of what belongs to the town as a whole. */
const [TURN, CORNERS, BENDS, QUARTERS] = [11, 12, 13, 14] as const;

/** A town that lies by the compass strays from it by so many degrees at most. */
const ASTRAY = 4;
/** A corner of the net strays by so much of a quarter at most, where the streets wind as much as they can. */
const CORNERS_STRAY = 0.17;
/** Streets are bent so far, in metres, and so many metres lie from one bend to the next. */
const [BENT, BEND] = [17, 120] as const;
/** No place on the net is moved further than this, in metres. */
const MOVED = Math.SQRT2 * (CORNERS_STRAY * QUARTER + BENT);

/** The same default grid can be drawn in a wash before a street can be seen. */
export function streetAxes(seed: number, turned?: number) {
  const byChance = thrown(seed, TURN);
  return sineAndCosine(turned === undefined ? 360 * byChance : ASTRAY * (2 * byChance - 1) - turned);
}

/** Winding streets change direction from one quarter to the next. Around an
 * older winding centre, later grids follow one axis for a whole neighbourhood.
 * A town laid out by the compass keeps its prescribed direction. */
export function canTurn(plan: TownPlan, first: TownPlan | undefined): boolean {
  return plan.winds > 0
    ? plan.turned === undefined
    : !!first && first.winds > 0 && first.turned === undefined;
}

/**
 * The streets of a quarter are laid out so many days after the town came there. A town of the table begins on the first day of
 * a year, and a plan of that year begins in its middle, because that is the day that a year alone stands for. Without the
 * wait, a town of the year 1000 could not have a plan that began in 1000.
 */
const LAID_OUT_AFTER = 1_000;

export function laidOut(town: Town, plans: readonly TownPlan[]): TownLaid {
  const {
    of,
    of: { seed: ofTown },
  } = town;
  const suited = suitedIn(plans, of);
  const bends = [seedIn(seedIn(ofTown, BENDS), 0), seedIn(seedIn(ofTown, BENDS), 1)] as const;

  /** A part of a town has the plan of the day on which the town first came there. */
  const planAt = onceEach((column, row) => {
    const [x, y] = [(column + 0.5) * QUARTER, (row + 0.5) * QUARTER];
    const nearest = Math.sqrt(x * x + y * y) - QUARTER / Math.SQRT2;
    const [first] = whenWithin(of, Math.max(1, nearest));
    return first && takenBy(of, suited, first.from + LAID_OUT_AFTER);
  });

  // The middle is the oldest part of a town, and all the rest is built on along its streets.
  const founding = planAt(0, 0);
  const turned = founding?.turned;
  const [sine, cosine] = streetAxes(ofTown, turned);

  const cornerAt = onceEach((column, row): Corner => {
    // Streets wind no more at a corner than in any of the quarters that meet there.
    const winds = CORNERS_OF_A_SQUARE.reduce((least, [x, y]) => {
      return Math.min(least, planAt(column - x, row - y)?.winds ?? 1);
    }, 1);
    const own = seedIn(seedIn(seedIn(ofTown, CORNERS), column), row);
    const strays = (at: number) => QUARTER * CORNERS_STRAY * winds * (2 * thrown(own, at) - 1);
    return { x: column * QUARTER + strays(0), y: row * QUARTER + strays(1), winds };
  });

  /** Where a place of a quarter lies, told by its shares to the right and up on the net, before the town is turned. */
  function onNet(column: number, row: number): PlaceIn {
    const [a, b, c, d] = CORNERS_OF_A_SQUARE.map(([x, y]) =>
      cornerAt(column + x, row + y),
    ) as unknown as Four<Corner>;
    return (right, up) => {
      const mixed = (of: 'x' | 'y' | 'winds') => {
        const low = a[of] + right * (b[of] - a[of]);
        return low + up * (c[of] + right * (d[of] - c[of]) - low);
      };
      const [x, y, far] = [mixed('x'), mixed('y'), BENT * mixed('winds')];
      if (far === 0) return [x, y];
      const bent = (seed: number) => far * noiseAt(seed, x / BEND, y / BEND, 0.5);
      return [x + bent(bends[0]), y + bent(bends[1])];
    };
  }

  const quarterOn = (column: number, row: number, onSheet: (place: Offset) => Offset) => {
    const plan = planAt(column, row);
    if (!plan) return undefined;
    const net = onNet(column, row);
    const seed = seedIn(seedIn(seedIn(ofTown, QUARTERS), column), row);
    const besides = [planAt(column - 1, row), planAt(column, row - 1)] as const;
    // The aerial net in settlements.wgsl uses the same signed groups of three.
    const group = (at: number) => Math.floor(at / 3);
    const turnSeed =
      plan.winds > 0 ? seed : seedIn(seedIn(seedIn(ofTown, QUARTERS), group(column)), group(row));
    const across = canTurn(plan, founding) && thrown(turnSeed, ALONG) < 0.5;
    const quarter = quarterOf(plan, seed, (right, up) => onSheet(net(right, up)), besides, across);
    return column === 0 && row === 0 ? withSquare(quarter) : quarter;
  };

  // The square lies in the first block of the first quarter, if the town has one. Its middle is the middle of the town.
  const first = quarterOn(0, 0, (place) => place);
  const middle = first ? middleOf(first, first.blocks[0] as Block) : ([0, 0] as const);
  const onSheet = ([x, y]: Offset): Offset => {
    const [right, up] = [x - middle[0], y - middle[1]];
    return [right * cosine - up * sine, right * sine + up * cosine];
  };
  const quarterAt = onceEach((column, row) => quarterOn(column, row, onSheet));

  return {
    town,
    middle,
    turn: [sine, cosine],
    planAt,
    quarterAt,
    quartersIn({ left, right, low, high }) {
      // From the sheet back to the net, with some more on each side for all that is moved there.
      const corners = CORNERS_OF_A_SQUARE.map(([a, b]): Offset => {
        const [x, y] = [a === 0 ? left : right, b === 0 ? low : high];
        return [x * cosine + y * sine + middle[0], y * cosine - x * sine + middle[1]];
      });
      const [columns, rows] = [0, 1].map((axis) => {
        const all = corners.map((corner) => corner[axis] as number);
        const from = Math.floor((Math.min(...all) - MOVED) / QUARTER);
        return [from, Math.floor((Math.max(...all) + MOVED) / QUARTER)] as const;
      }) as unknown as readonly [readonly [number, number], readonly [number, number]];
      const found: Quarter[] = [];
      for (let row = rows[0]; row <= rows[1]; row += 1) {
        for (let column = columns[0]; column <= columns[1]; column += 1) {
          const quarter = quarterAt(column, row);
          if (quarter) found.push(quarter);
        }
      }
      return found;
    },
  };
}

/** What is left of a block beside its square is built on where it goes so many metres back at least. */
const LEAST_BEHIND = 14;

/**
 * A quarter with the square in its first block. It lies on the street in the middle of that, as wide as the plan has it, and
 * the houses go on round it. Where too little of the block would be left, the square takes that as well.
 */
function withSquare(quarter: Quarter): Quarter {
  const { plan, long, wide, blocks } = quarter;
  const [block, ...others] = blocks as readonly [Block, ...Block[]];
  if (plan.square === undefined) return quarter;
  const {
    along: [left, right],
    across: [low, high],
    seed,
  } = block;
  const beside = (right - left - plan.square / long) / 2;
  const [from, to] = beside * long < plan.plots.least ? [left, right] : [left + beside, right - beside];
  const back = (high - low) * wide - plan.square < LEAST_BEHIND ? high : low + plan.square / wide;
  const parts: readonly Block[] = [
    { ...block, along: [left, from], seed: seedIn(seed, 1) },
    { ...block, along: [to, right], seed: seedIn(seed, 2) },
    { ...block, along: [from, to], across: [back, high], seed: seedIn(seed, 3) },
  ];
  const built = parts.filter(({ along, across }) => along[0] < along[1] && across[0] < across[1]);
  const square: Block = { ...block, along: [from, to], across: [low, back], isSquare: true };
  return { ...quarter, blocks: [square, ...built, ...others] };
}

interface Corner {
  readonly x: number;
  readonly y: number;
  readonly winds: number;
}

type Four<Of> = readonly [Of, Of, Of, Of];

/** The corners of a square: the two at the bottom from the left, and then the two at the top. */
const CORNERS_OF_A_SQUARE = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;

/** So much is kept of one town. Whoever wanders through a great city would else fill the memory. */
const MOST_KEPT = 2_000;

/** Works out something for a place of the net once, and then keeps it. */
function onceEach<Of>(make: (column: number, row: number) => Of): (column: number, row: number) => Of {
  const known = new Map<string, Of>();
  return (column, row) => {
    const word = `${column} ${row}`;
    if (known.has(word)) return known.get(word) as Of;
    const made = make(column, row);
    if (known.size >= MOST_KEPT) known.clear();
    known.set(word, made);
    return made;
  };
}

/** The seeds of the parts of a quarter. */
const [ALONG, ROWS, SHIFTS, CUTS, BLOCKS] = [1, 2, 3, 4, 5] as const;

/** A street strays from its even place by so much of a block at most, where streets wind as much as they can. */
const STREETS_STRAY = 0.22;
/** The cross streets of one row of blocks do not go on in the next. They are shifted by so much of a block at most. */
const SHIFTED = 0.45;

function quarterOf(
  plan: TownPlan,
  seed: number,
  onSheet: PlaceIn,
  [toTheLeft, below]: readonly [TownPlan | undefined, TownPlan | undefined],
  isTurned: boolean,
): Quarter {
  const placeOf: PlaceIn = isTurned ? (along, across) => onSheet(across, along) : onSheet;
  const long = (lengthOf(placeOf, [0, 0], [1, 0]) + lengthOf(placeOf, [0, 1], [1, 1])) / 2;
  const wide = (lengthOf(placeOf, [0, 0], [0, 1]) + lengthOf(placeOf, [1, 0], [1, 1])) / 2;
  const {
    winds,
    blocks: { long: length, deep },
    mainStreets,
  } = plan;
  const strays = (own: number, at: number) => STREETS_STRAY * winds * (2 * thrown(own, at) - 1);
  const many = Math.max(1, Math.round(wide / deep));
  const inRow = Math.max(1, Math.round(long / length));
  const lines = shares(many, (at) => strays(seedIn(seed, ROWS), at));
  const blocks: Block[] = [];
  const streets: StreetHere[] = [];
  for (let row = 0; row < many; row += 1) {
    const [low, high] = [lines[row] as number, lines[row + 1] as number];
    const shift = SHIFTED * winds * (2 * thrown(seedIn(seed, SHIFTS), row) - 1);
    const cuts = shares(inRow, (at) => shift + strays(seedIn(seedIn(seed, CUTS), row), at));
    if (row > 0) streets.push({ along: [0, 1], across: [low, low], width: plan.streets, isMain: false });
    for (let at = 0; at < inRow; at += 1) {
      const [left, right] = [cuts[at] as number, cuts[at + 1] as number];
      if (at > 0)
        streets.push({ along: [left, left], across: [low, high], width: plan.streets, isMain: false });
      const half = (isEdge: boolean, metres: number) => (isEdge ? mainStreets : plan.streets) / 2 / metres;
      blocks.push({
        along: [left + half(at === 0, long), right - half(at === inRow - 1, long)],
        across: [low + half(row === 0, wide), high - half(row === many - 1, wide)],
        seed: seedIn(seedIn(seed, BLOCKS), row * MOST_IN_A_ROW + at),
        isSquare: false,
      });
    }
  }
  // Each quarter tells of two of the main streets round it. The others are told by those beside it. Between two quarters
  // that differ, the street is as wide as in the one whose houses stand closer.
  const width = (beside: TownPlan | undefined) => Math.min(mainStreets, beside?.mainStreets ?? mainStreets);
  const [first, second] = isTurned ? [below, toTheLeft] : [toTheLeft, below];
  streets.push(
    { along: [0, 0], across: [0, 1], width: width(first), isMain: true },
    { along: [0, 1], across: [0, 0], width: width(second), isMain: true },
  );
  return { plan, seed, placeOf, long, wide, blocks, streets };
}

const MOST_IN_A_ROW = 1_000;

/** The shares at which so many parts of a whole begin and end. All but the first and the last stray. */
function shares(many: number, strays: (at: number) => number): number[] {
  return Array.from({ length: many + 1 }, (_, at) => {
    return at === 0 ? 0 : at === many ? 1 : (at + strays(at)) / many;
  });
}

function lengthOf(placeOf: PlaceIn, from: Offset, to: Offset): number {
  const [[x, y], [toX, toY]] = [placeOf(...from), placeOf(...to)];
  return Math.sqrt((toX - x) ** 2 + (toY - y) ** 2);
}

/** Where the middle of a part of a quarter lies on the sheet. */
export function middleOf({ placeOf }: Pick<Quarter, 'placeOf'>, { along, across }: PartOfQuarter): Offset {
  return placeOf((along[0] + along[1]) / 2, (across[0] + across[1]) / 2);
}
