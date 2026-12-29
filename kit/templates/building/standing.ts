import { sineAndCosine } from '../../../contract/angles.ts';
import { middleOfArea } from '../../../contract/footprints.ts';
import type { Offset } from '../../../contract/plane.ts';
import { chanceOf, seedOf } from './chance.ts';
import { areaOf, areCrossed, boxRound, isOn, linesOf, type Plan, piecesOf, type Ring } from './polygon.ts';
import type { Corner, Face, Solid, SortOfFace } from './solid.ts';

/*
 * What stands on a flat roof: the houses of lifts and stairs, plant, and water tanks on legs.
 *
 * Nobody draws these in a map, and a roof without them looks like a model of cardboard. So they are set down by rule. A
 * recipe says how likely each is, the roof says how much room there is, and the chance of the building does the rest.
 */

/** A room on a roof, as a box that lies along it: its middle, its way, and half of its length and width. */
interface Room {
  readonly middle: Offset;
  readonly along: Offset;
  readonly long: number;
  readonly wide: number;
}

/** How large a roof has to be for each, in square metres. */
const LIFT = 110;
const SECOND_LIFT = 420;
const PLANT = 70;
const MORE_PLANT = 110;
const TANK = 130;

/** The most rows of plant on one roof, and the most pieces in one row. */
const MOST_ROWS = 6;
const MOST_IN_A_ROW = 5;

/**
 * A building as large as this, in metres, is on the pages that every picture of its town draws. So it has fewer rows, and
 * those have fewer pieces.
 */
const LARGE = 45;
const [ROWS_ON_LARGE, IN_A_ROW_ON_LARGE] = [2, 3];

/** Over this height a building has larger machines for its lifts, in metres. */
const TOWER = 60;

/**
 * Water from the street rises about 20 m by itself, so a lower building needs no tank. A tower has several, on floors
 * inside it. And a very wide roof has other ways.
 */
const [LOWEST_WITH_TANK, HIGHEST_WITH_TANK, WIDEST_WITH_TANK] = [19, 75, 2600];

/** How far anything that these rules set down on a roof can rise over it, in metres. */
export function mostStandingOn({ lifts = 0, plant = 0, tanks = 0 }: Partial<Solid['roof']>): number {
  if (tanks > 0) return LEGS + MORE_LEGS + TALL + MORE_TALL + LID * (WIDTH + MORE_WIDTH);
  if (lifts > 0) return 6.8;
  return plant > 0 ? 2.7 : 0;
}

/** The sizes of a tank, and by how much chance adds to each, in metres. */
const [WIDTH, MORE_WIDTH] = [1.55, 0.7];
const [LEGS, MORE_LEGS] = [2.6, 2.2];
const [TALL, MORE_TALL] = [3.2, 1.2];
/** How high the lid of a tank rises, as a share of half its width. */
const LID = 0.55;

export function standingOn(deck: Plan, high: number, solid: Solid): Face[] {
  const { lifts, plant, tanks } = solid.roof;
  if (lifts <= 0 && plant <= 0 && tanks <= 0) return [];
  const area = linesOf(deck).reduce((sum, ring) => sum + areaOf(ring), 0);
  if (area < PLANT) return [];
  const seed = seedOf(solid);
  const chance = (which: number) => chanceOf(seed, which);
  const { along, long, wide } = boxRound(deck.outline);
  const middle = placeOn(deck);
  const across = Math.sqrt(area);
  const at = (ahead: number, aside: number): Offset => [
    middle[0] + along[0] * ahead - along[1] * aside,
    middle[1] + along[1] * ahead + along[0] * aside,
  ];
  const faces: Face[] = [];
  const taken: Room[] = [];
  /** Takes a room where all of it, and a little more round it, lies on the roof and is free. */
  const isFree = (room: Room) => {
    if (!hasRoom(deck, room) || taken.some((other) => areClose(room, other))) return false;
    taken.push(room);
    return true;
  };
  if (area > LIFT && chance(1) < lifts) {
    const length = Math.min(between(1.6, across * (0.12 + 0.1 * chance(2)), 11), long * 0.7);
    const width = Math.min(length * (0.55 + 0.4 * chance(3)), wide * 0.62);
    const first = { middle: at(long * (chance(4) - 0.5) * 0.5, 0), along, long: length, wide: width };
    const tall = solid.height > TOWER ? 3.6 + 3.2 * chance(5) : 2.6 + 1.6 * chance(5);
    if (isFree(first)) faces.push(...boxOver(first, high, high + tall));
    const second = {
      middle: at(0 - long * (0.35 + 0.2 * chance(6)), 0),
      along,
      long: length * 0.6,
      wide: width * 0.75,
    };
    if (area > SECOND_LIFT && isFree(second))
      faces.push(...boxOver(second, high, high + 2 + 1.6 * chance(7)));
  }
  const canHaveTank = solid.height > LOWEST_WITH_TANK && solid.height < HIGHEST_WITH_TANK;
  if (canHaveTank && area > TANK && area < WIDEST_WITH_TANK && chance(8) < tanks) {
    const far = WIDTH + MORE_WIDTH * chance(9);
    const middle = at(long * (chance(10) - 0.5) * 1.1, wide * (chance(11) - 0.5) * 1.1);
    if (isFree({ middle, along, long: far * 1.1, wide: far * 1.1 })) {
      faces.push(
        ...tankOver(middle, far, high, high + LEGS + MORE_LEGS * chance(12), TALL + MORE_TALL * chance(13)),
      );
    }
  }
  const isLarge = Math.max(solid.height, 2 * long) >= LARGE;
  const [rows, most] = isLarge ? [ROWS_ON_LARGE, IN_A_ROW_ON_LARGE] : [MOST_ROWS, MOST_IN_A_ROW];
  const size = between(0.6, across / 18, 1.7);
  for (let row = 0; row < rows && area > PLANT + MORE_PLANT * row; row += 1) {
    const own = (which: number) => chance(20 + 8 * row + which);
    if (own(0) >= plant) continue;
    const half = 0.45 + 1.25 * own(1) * own(1) * size;
    const piece = { long: half * (1 + 0.7 * own(2)), wide: half };
    const top = high + 0.6 + 1.5 * own(3) * between(0.5, half, 1.4);
    // Most rows lie along the roof, and some across it.
    const way: Offset = own(4) < 0.3 ? [0 - along[1], along[0]] : along;
    const start = at(long * (own(5) - 0.5) * 1.7, wide * (own(6) - 0.5) * 1.7);
    const count = 1 + Math.floor(most * own(7));
    for (let one = 0; one < count; one += 1) {
      const far = (one - (count - 1) / 2) * (2 * piece.long + 0.6 * half + 0.3);
      const room = {
        ...piece,
        along: way,
        middle: [start[0] + far * way[0], start[1] + far * way[1]] as const,
      };
      if (isFree(room)) faces.push(...boxOver(room, high, top));
    }
  }
  return faces;
}

function between(least: number, number: number, most: number): number {
  return Math.max(least, Math.min(most, number));
}

/** A place on a roof that lies well inside it: its middle, or that of its largest piece where the middle is not on it. */
function placeOn(deck: Plan): Offset {
  const middle = middleOfArea(deck.outline);
  if (isOn(deck, middle)) return middle;
  const pieces = piecesOf(deck);
  const areas = pieces.map(areaOf);
  return middleOfArea(pieces[areas.indexOf(Math.max(...areas))] as Ring);
}

/** How much more room a thing takes than it fills, so that somebody could walk round it. */
const ROUND = 1.12;

function cornersOf({ middle: [x, y], along: [ahead, north], long, wide }: Room, by = 1): Offset[] {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]): Offset => {
    const [toLong, toWide] = [(a as number) * long * by, (b as number) * wide * by];
    return [x + ahead * toLong - north * toWide, y + north * toLong + ahead * toWide];
  });
}

function hasRoom(deck: Plan, room: Room): boolean {
  const corners = cornersOf(room, ROUND);
  if (!corners.every((corner) => isOn(deck, corner))) return false;
  const own: Plan = { outline: corners, yards: [] };
  if (deck.yards.some((yard) => isOn(own, yard[0] as Offset))) return false;
  return linesOf(deck).every((ring) => {
    return ring.every((a, at) => {
      const b = ring[(at + 1) % ring.length] as Offset;
      return corners.every((c, side) => !areCrossed(a, b, c, corners[(side + 1) % 4] as Offset));
    });
  });
}

function areClose(one: Room, other: Room): boolean {
  const [x, y] = [one.middle[0] - other.middle[0], one.middle[1] - other.middle[1]];
  const reach = (room: Room) => Math.sqrt(room.long * room.long + room.wide * room.wide);
  const far = reach(one) + reach(other);
  return x * x + y * y < far * far;
}

function boxOver(room: Room, low: number, high: number, sort: SortOfFace = 'unit'): Face[] {
  return [...wallsOver(cornersOf(room), low, high, sort), topOver(cornersOf(room), high, sort)];
}

function wallsOver(ring: Ring, low: number, high: number, sort: SortOfFace): Face[] {
  return ring.map((a, at): Face => {
    const b = ring[(at + 1) % ring.length] as Offset;
    return {
      sort,
      corners: [
        [...a, low],
        [...b, low],
        [...b, high],
        [...a, high],
      ],
    };
  });
}

function topOver(ring: Ring, high: number, sort: SortOfFace): Face {
  return { sort, corners: ring.map((corner): Corner => [...corner, high]) };
}

/** How many sides a round tank has. */
const SIDES = 8;

/** A round tank on four legs, under a lid that comes to a point. */
function tankOver([x, y]: Offset, far: number, deck: number, low: number, tall: number): Face[] {
  const ring = Array.from({ length: SIDES }, (_, side): Offset => {
    const [north, east] = sineAndCosine((360 / SIDES) * (side + 0.5));
    return [x + far * east, y + far * north];
  });
  const high = low + tall;
  const legs = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].flatMap(([a, b]) => {
    const middle: Offset = [x + 0.6 * far * (a as number), y + 0.6 * far * (b as number)];
    return wallsOver(cornersOf({ middle, along: [1, 0], long: 0.14, wide: 0.14 }), deck, low, 'tank');
  });
  const lid = ring.map((a, at): Face => {
    const b = ring[(at + 1) % SIDES] as Offset;
    return {
      sort: 'tank',
      corners: [
        [...a, high],
        [...b, high],
        [x, y, high + LID * far],
      ],
    };
  });
  return [...legs, ...wallsOver(ring, low, high, 'tank'), ...lid];
}
