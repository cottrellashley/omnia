import type { Building, Style } from '../../../../contract/buildings.ts';
import { FACES_A_PAGE, STAYS_A_PAGE, stepOfSize } from '../../../../contract/lives.ts';
import { degreesOf, type Offset } from '../../../../contract/plane.ts';
import { thrown } from '../../../../contract/seeds.ts';
import { type Direction, directionIn, type Tile } from '../../../../contract/tiles.ts';
import type { TypicalHouse, TypicalTowns } from '../../../../contract/towns.ts';
import { dressOf } from '../../building/dress.ts';
import { mostFacesOf } from '../../building/faces.ts';
import { solidOn } from '../../building/from-recipe.ts';
import { byteOf, bytesOf, UNSEEN, type WallSight } from '../../building/packed.ts';
import { areaOf, planOf, type Ring } from '../../building/polygon.ts';
import type { Solid } from '../../building/solid.ts';
import { placedIn, type StayMade } from '../placed.ts';
import { type HouseThere, housesIn, type Neighbour } from './houses.ts';
import { type Block, type Box, middleOf, type Quarter, type TownLaid } from './plan.ts';
import { inShades, shadesOf } from './shades.ts';
import { type Days, suitedIn, type Town } from './town.ts';

/*
 * The houses of a town as solids on a tile, in the form that a page holds.
 *
 * The one angle always looks at made ground from the south. So of each house only the walls that look south are told, and
 * a wall that stands against another house is not, unless it rises over that one.
 */

/** A house as a page holds it, with the days on which it stands. */
export type HouseMade = StayMade & Days & { readonly chance: number };

/** What the houses ask of the ground under them. */
export interface UnderHouses {
  /** Whether a house has room to stand here, so many metres to every side. */
  readonly isOpen: (way: Direction, inTile: Offset, room: number) => boolean;
  /** On which day the ground there goes to another town, if it ever does. No house of this one is left there from then on. */
  readonly goesOn?: (way: Direction) => number;
  /** How high the ground lies at a place of the tile or a little beside it, in metres over the globe. */
  readonly heightAt: (inTile: Offset) => number;
}

/** The houses of a town whose middle lies in a tile, and which stand there at any time in some days. */
export function* housesOnTile(
  rules: TypicalTowns,
  laid: TownLaid,
  on: OnTile,
  under: UnderHouses,
  asked: Days,
): Generator<HouseMade> {
  const { town } = laid;
  const suited = suitedIn(rules.houses, town.of);
  const styles = stylesOf(rules);
  const built: Built[] = [];
  for (const quarter of laid.quartersIn(boxOf(town, on.tile, 0))) {
    for (const block of quarter.blocks) {
      if (block.isSquare || !reachesInto(on, town, quarter, block)) continue;
      for (const house of housesOnce(town, quarter, block, suited, styles, asked)) {
        const one = builtOn(house, town, on, under, asked);
        if (one) built.push(one);
      }
    }
  }
  const all = withRoom(built, asked, (one) => {
    return asSolid(one, styles.get(one.house.of.style) as Style, town, on);
  });
  // A house in the next tile may have found no room there, so nobody relies on it. Nor on one that has to go before.
  const goes = new Map(all.map(({ house }) => [house.middle, house.to]));
  for (const one of all)
    yield asMade(one, ({ middle }) => (goes.get(middle) ?? one.house.from) >= one.house.to);
}

/**
 * As many houses as a page has room for. Those come first that stand there for the longest of its days, so that on any one
 * day few plots are empty for want of room.
 */
function withRoom(
  built: readonly Built[],
  { from, to }: Days,
  solidOf: (one: Built) => HouseAsSolid | undefined,
): readonly HouseAsSolid[] {
  const counts = new Map(
    built.map((one) => {
      const { house } = one;
      return [
        one,
        [Math.min(house.to, to) - Math.max(house.from, from), thrown(house.seed, LEFT_OUT)],
      ] as const;
    }),
  );
  const all: HouseAsSolid[] = [];
  let faces = 0;
  const inOrder = built.toSorted((one, other) => {
    const [[long, chance], [asLong, itsChance]] = [counts.get(one), counts.get(other)] as [Offset, Offset];
    return asLong - long || itsChance - chance;
  });
  for (const one of inOrder) {
    if (all.length === STAYS_A_PAGE) break;
    const made = solidOf(one);
    if (!made || faces + made.faces > FACES_A_PAGE) continue;
    faces += made.faces;
    all.push(made);
  }
  return all;
}

/** A tile, and where a way from the middle of the globe comes through it, by its shares from the left and the bottom. */
export interface OnTile {
  readonly tile: Tile;
  readonly radius: number;
  /** How far it is through the tile, across and up, in metres. */
  readonly metres: Offset;
  /** Nothing where the way comes through another face of the globe. */
  readonly inTile: (way: Direction) => Offset | undefined;
}

const STYLES = new WeakMap<TypicalTowns, ReadonlyMap<string, Style>>();

export function stylesOf(rules: TypicalTowns): ReadonlyMap<string, Style> {
  const known = STYLES.get(rules);
  if (known) return known;
  const styles = new Map(rules.styles.map((style) => [style.name, facedWith(style)]));
  STYLES.set(rules, styles);
  return styles;
}

/** A plain wall of wood has no windows. Its bays are the spaces between the posts that carry its boards. */
function facedWith(style: Style): Style {
  if (style.walls !== 'plain' || style.material !== 'wood' || !style.floor) return style;
  return { ...style, walls: 'boarded', bay: style.bay ?? 2.1 };
}

/** The box on the sheet of a town that a tile lies in, with so many metres more on each side. */
export function boxOf({ offsetOf }: Town, tile: Tile, more: number): Box {
  const places = ROUND_IT.map(([across, up]) => offsetOf(directionIn(tile, across, up)));
  const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
  return {
    left: Math.min(...xs) - more,
    right: Math.max(...xs) + more,
    low: Math.min(...ys) - more,
    high: Math.max(...ys) + more,
  };
}

const ROUND_IT = [0, 0.5, 1].flatMap((across) => [0, 0.5, 1].map((up) => [across, up] as const));

/** Whether a block may reach into a box. */
export function mayReach(quarter: Quarter, block: Block, { left, right, low, high }: Box): boolean {
  const [x, y] = middleOf(quarter, block);
  const far = furthestOf(quarter, block);
  return x > left - far && x < right + far && y > low - far && y < high + far;
}

/** Whether a block may reach into a tile. */
export function reachesInto(
  { inTile, metres }: OnTile,
  { wayOf }: Pick<Town, 'wayOf'>,
  quarter: Quarter,
  block: Block,
): boolean {
  const at = inTile(wayOf(middleOf(quarter, block)));
  // Beside another face of the globe nobody can say, so it is looked at.
  if (!at) return true;
  const far = furthestOf(quarter, block);
  return at.every((share, axis) => {
    const metresIn = metres[axis] as number;
    return share * metresIn > -far && (share - 1) * metresIn < far;
  });
}

/** No part of a block lies further from its middle than this, in metres. */
function furthestOf({ long, wide }: Quarter, { along, across }: Block): number {
  const [x, y] = [(along[1] - along[0]) * long, (across[1] - across[0]) * wide];
  // Streets that wind carry a corner of a block some way further than the block is long.
  return 0.6 * Math.sqrt(x * x + y * y) + 20;
}

/** The houses of a block that were worked out last. The tile beside asks for the same ones. */
const WORKED_OUT = new WeakMap<Block, Days & { readonly houses: readonly HouseThere[] }>();

function housesOnce(...asked: Parameters<typeof housesIn>): readonly HouseThere[] {
  const [block, { from, to }] = [asked[2], asked[5]];
  const known = WORKED_OUT.get(block);
  if (known && known.from === from && known.to === to) return known.houses;
  const houses = housesIn(...asked);
  WORKED_OUT.set(block, { from, to, houses });
  return houses;
}

/** The ground under a house falls away from its middle by so much of its width at most. */
export const STEEPEST = 0.4;

/** The seeds of the looks of one house. */
const [WALLS, ROOF, OWN, LEFT_OUT] = [21, 22, 23, 24] as const;

/** A house that gets built on a tile. */
interface Built {
  readonly house: HouseThere;
  /** Where its middle lies in the tile, and how high the ground is there. */
  readonly at: Offset;
  readonly height: number;
  /** How far the ground falls away from there under the rest of it. */
  readonly falls: number;
}

/** How far from its middle an outline reaches, in metres. */
export function roomFor([x, y]: Offset, line: readonly Offset[]): number {
  let far = 0;
  for (const [a, b] of line) far = Math.max(far, (a - x) ** 2 + (b - y) ** 2);
  return Math.sqrt(far);
}

/** Nobody builds in water, on ice, on ground that another town has, or on a cliff. */
function builtOn(
  told: HouseThere,
  town: Town,
  on: OnTile,
  under: UnderHouses,
  asked: Days,
): Built | undefined {
  const way = town.wayOf(told.middle);
  const at = on.inTile(way);
  if (!at || at[0] < 0 || at[1] < 0 || at[0] >= 1 || at[1] >= 1) return undefined;
  if (!under.isOpen(way, at, roomFor(told.middle, told.outline))) return undefined;
  const to = Math.min(told.to, under.goesOn?.(way) ?? told.to);
  if (to <= Math.max(told.from, asked.from)) return undefined;
  const house = to < told.to ? { ...told, to } : told;
  const height = under.heightAt(at);
  const lowest = house.outline.reduce((least, corner) => {
    const place = on.inTile(town.wayOf(corner));
    return place ? Math.min(least, under.heightAt(place)) : least;
  }, height);
  const falls = height - lowest;
  const wide = Math.sqrt(Math.abs(areaOf(house.outline)));
  return falls > STEEPEST * wide ? undefined : { house, at, height, falls };
}

/** A house with all that its page tells of it, but for what stands before its walls. */
interface HouseAsSolid extends Built {
  readonly place: Pick<StayMade, 'across' | 'up'>;
  readonly style: Style;
  readonly solid: Solid;
  readonly faces: number;
  /** Its walls, in the order in which the solid has them. */
  readonly sides: readonly Side[];
  readonly yard: Ring | undefined;
}

function asSolid(built: Built, style: Style, town: Town, on: OnTile): HouseAsSolid | undefined {
  const { house, at, falls } = built;
  const { of, seed, middle, ridge, height } = house;
  const { sheet, ...place } = placedIn(on.tile, at, on.radius);
  const onSheet = (corner: Offset) => sheet.offsetOf(town.wayOf(corner));
  const sides = sidesOf(house);
  const yard = house.yard && turnedRight(house.yard);
  const [outline, yards] = [sides.map(({ from }) => onSheet(from)), yard ? [yard.map(onSheet)] : []];
  const plan = planOf(outline, yards);
  if (!plan) return undefined;
  const along = wayOnSheet(onSheet, middle, ridge);
  const told = { style: of.style, outline, yards, height, along, roofGoesRound: yard !== undefined };
  const solid = solidOn(plan, told, style, { falls, chance: Math.floor(256 * thrown(seed, OWN)) });
  return { ...built, place, style, solid, faces: mostFacesOf(solid), sides, yard };
}

function asMade(one: HouseAsSolid, isThere: (next: Neighbour) => boolean): HouseMade {
  const { house, place, height, style, solid, faces, sides, yard } = one;
  const { plan } = solid;
  const many = plan.outline.length + (plan.yards[0]?.length ?? 0);
  const walls = [...wallsRound(house, sides, isThere), ...(yard ? wallsOfYard(yard, house.height) : [])];
  return {
    ...place,
    height,
    size: stepOfSize(Math.max(house.height, Math.sqrt(Math.abs(areaOf(plan.outline))))),
    own: dressOfHouse(house, style),
    // A corner that lay in one line with those beside it is not in the plan. Then nobody can say which wall is which.
    shape: bytesOf(solid, {
      walls: walls.length === many ? walls : Array.from({ length: many }, () => OPEN),
      roof: OVER_ROOFS,
    }),
    faces,
    from: house.from,
    to: house.to,
    chance: thrown(house.seed, LEFT_OUT),
  };
}

/** The way that a ridge runs in the frame of a tile, in degrees from the way up in it toward the right. */
function wayOnSheet(onSheet: (place: Offset) => Offset, [x, y]: Offset, [toX, toY]: Offset): number {
  const [from, to] = [onSheet([x, y]), onSheet([x + 10 * toX, y + 10 * toY])];
  const way = degreesOf(to[0] - from[0], to[1] - from[1]);
  return way < 0 ? way + 360 : way;
}

/** One side of a house: where it begins, as one walks round the house leftward, and what lies before it. */
interface Side {
  readonly from: Offset;
  readonly is: 'front' | 'end' | 'back' | 'start' | 'round';
}

const ROUND_A_SQUARE = ['front', 'end', 'back', 'start'] as const;

function sidesOf({ outline }: HouseThere): readonly Side[] {
  const sides = outline.map((from, at): Side => {
    return { from, is: outline.length === 4 ? (ROUND_A_SQUARE[at] as Side['is']) : 'round' };
  });
  if (areaOf(outline) > 0) return sides;
  // Whoever goes the other way round begins each side at its other end.
  return sides.map((_, at) => {
    const [from, side] = [sides.at(0 - at) as Side, sides.at(0 - at - 1) as Side];
    return { from: from.from, is: side.is };
  });
}

function turnedRight(ring: Ring): Ring {
  return areaOf(ring) < 0 ? ring : ring.toReversed();
}

/** A wall that nothing takes any sky from. */
const OPEN: WallSight = { look: 'seen', rise: 0, gap: 0 };
/** How much of the sky a roof sees in a town, from 0 to 255. Whatever is higher takes some of it. */
export const OVER_ROOFS = 242;
/** A wall is as high as the one beside it, and goes back as far, if it is so within these shares. */
const AS_GOOD_AS = 0.98;

function wallsRound(
  { height, street, behind, beside: [atEnd, atStart] }: HouseThere,
  sides: readonly Side[],
  isThere: (next: Neighbour) => boolean,
): WallSight[] {
  return sides.map(({ from, is }, at): WallSight => {
    const to = (sides[(at + 1) % sides.length] as Side).from;
    if (!looksSouth(from, to)) return UNSEEN;
    if (is === 'front') return inShade(height, street);
    if (is === 'back') return inShade(height, behind);
    const { gap, against } = is === 'start' ? atStart : atEnd;
    if (!against) return inShade(height, gap);
    // The wall between two houses has no windows, whether the other one is there or not.
    if (!isThere(against)) return { ...inShade(height, street), look: 'bare' };
    if (against.height >= AS_GOOD_AS * height && against.goesBack >= AS_GOOD_AS) return UNSEEN;
    // What shows of it is what rises over the neighbour, and nothing takes any sky from that.
    return { look: 'bare', rise: byteOf(against.height), gap: 1 };
  });
}

function wallsOfYard(yard: Ring, height: number): WallSight[] {
  return yard.map((from, at): WallSight => {
    const [to, after] = [yard[(at + 1) % yard.length] as Offset, yard[(at + 2) % yard.length] as Offset];
    if (!looksSouth(from, to)) return UNSEEN;
    return inShade(height, Math.sqrt((after[0] - to[0]) ** 2 + (after[1] - to[1]) ** 2));
  });
}

/** Whether somebody sees a wall from the south. The open air lies to the right of whoever walks along it. */
export function looksSouth([x, y]: Offset, [toX, toY]: Offset): boolean {
  return toX - x > 0.02 * Math.abs(toY - y);
}

/** A wall with others about as high as it is, so many metres away. */
export function inShade(height: number, gap: number): WallSight {
  return { look: 'seen', rise: Math.max(1, byteOf(height)), gap: Math.max(1, byteOf(gap)) };
}

const DRESSES = new WeakMap<TypicalHouse, Map<string, Uint8Array>>();

export function dressOfHouse({ of, seed }: Pick<HouseThere, 'of' | 'seed'>, style: Style): Uint8Array {
  const { colours = [], roofColours = [] } = of;
  const [ofWalls, ofRoof] = [
    Math.floor(colours.length * thrown(seed, WALLS)),
    Math.floor(roofColours.length * thrown(seed, ROOF)),
  ];
  const known = DRESSES.get(of) ?? new Map<string, Uint8Array>();
  DRESSES.set(of, known);
  const shades = shadesOf(seed);
  const which = `${ofWalls} ${ofRoof} ${shades}`;
  const dress =
    known.get(which) ??
    inShades(
      // The days of a plot are the whole life of its house, even when the page tells of only a few of them.
      dressOf({ wallColour: colours[ofWalls], roofColour: roofColours[ofRoof] } as Building, style, true),
      shades,
    );
  known.set(which, dress);
  return dress;
}
