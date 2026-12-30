import { directionOf } from '../../contract/directions.ts';
import type { TileEntry } from '../../contract/directory.ts';
import { type ColdAtDate, liesBy, staysBy } from '../../contract/ground-by-date.ts';
import { HEIGHTS } from '../../contract/heights.ts';
import { firstStepFrom, type Heights, sizeOfStep, stepOfSize } from '../../contract/lives.ts';
import {
  CELL,
  CORNERS_ACROSS,
  type GroundToMake,
  type HereMade,
  type LandMade,
  nameOfMade,
  PARTS_ACROSS,
  type Reserve,
} from '../../contract/made.ts';
import type { GroundOutside, LayerOutside, Outside } from '../../contract/outside.ts';
import type { PageName, PartOnPage, TypicalHeader, TypicalSet } from '../../contract/pages.ts';
import { type Carrier, NO_PLATE, type Pair } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import { blockOf, clearance } from '../../contract/reserves.ts';
import { type Direction, directionIn, type Tile } from '../../contract/tiles.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  type Stretch,
  spanOf,
} from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View, Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import type { Globe, Settlements } from '../plan/plan.ts';
import { type Need, type RestsOn, SNOW_ACROSS, type SnowSeen } from '../plan/plan.ts';
import { COMES_OUT } from './coming.ts';
import { countrysideOn } from './countryside.ts';
import { type Directory, overAt, type Said } from './entries.ts';
import { dateToMakeFor, stepToMakeFor } from './flow.ts';
import type { BallSeen } from './globe.ts';
import type { GroundOnBall } from './land.ts';
import { axesOfPlate, comeIn, pictureOn } from './layers.ts';
import { type PiecesHere, piecesHere } from './made-here.ts';
import { pagesOfPlates, plateNear } from './plate.ts';
import { reachedBy } from './reach.ts';
import type { MayStandIn } from './rising.ts';
import { highestOver } from './season.ts';
import { settlementsOn } from './settlements.ts';
import { halvesOf } from './shares.ts';
import { plateOfPair } from './stand.ts';
import { placeIn, type Sight, tileUnder } from './tiles.ts';
import { wayTo } from './tree.ts';
import { into, lengthOf, outOf, times } from './vectors.ts';

/*
 * The ground of a globe where nobody has described it.
 *
 * The visitor's own machine makes it, by the rules of the globe, by its climate and by what its maps show at the date. No
 * page of the directory tells of it: the name of each of its pages follows from what it is made from (`contract/made.ts`).
 * So whoever knows what is there knows the names of all pages as well, and nobody waits to hear them.
 */

/** Which of its pages: those with its heights, with what covers it, with what stands on it by the many, or with houses. */
export type SortOfMade = GroundToMake['holds'];

/** A ground that is made by rules, as one picture asks for it. */
export interface MadeGround {
  readonly reserves?: readonly Reserve[];
  readonly rules: TypicalHeader;
  /** The dates that a page of it serves. Whatever changes on it gets a page of another name. */
  readonly dates: Stretch;
  /** The heights of all of it, in metres. */
  readonly heights: Heights;
  /** The page with one sort of what is made for a tile. Nothing, while it is not known what is there. */
  pageFor(sort: SortOfMade, tile: Tile): PageName | undefined;
  /** Whether a town may reach into a tile. While nobody knows what is there, one may. */
  isSettled(tile: Tile): boolean;
  /** The page that the picture before this one showed for a tile. It stands in for one that is not made yet. */
  before(sort: SortOfMade, tile: Tile): PageName | undefined;
  /** Notes that this picture shows a page for a tile, and gives all that were noted. */
  shows(sort: SortOfMade, tile: Tile, page: PageName): void;
  readonly shown: ReadonlyMap<string, PageName>;
  /** Where snow lies round the middle of the picture, or nothing where none ever does, or while nobody knows it. */
  snow(): SnowSeen | undefined;
  /** The cover that lies in the middle in the place of another one: snow, or ice on water, on a day on which that hides it. */
  coverAt(cover: number, cold: ColdAtDate | undefined): number;
}

/** The made grounds of a picture, with what they were worked out from. */
export interface MadeGrounds {
  readonly carriers: ReadonlyMap<string, Globe['axes']>;
  readonly countryside: ReadonlyMap<string, NonNullable<Globe['countryside']>>;
  readonly settlements: ReadonlyMap<string, Settlements>;
  readonly grounds: readonly GroundOnBall[];
  readonly restsOn: RestsOn;
  /** What is not held of all that says how they are made. */
  readonly needs: readonly Need[];
}

/** The name of the ground, and that of the map which says what covers it. */
const NAME = 'typical ground';

const { groundRises } = limits.pictures;
/** In nanoseconds. */
const A_DAY = SECONDS_A_DAY * NANOSECONDS_A_SECOND;
/** The rules are asked for where the view is so many times as wide as where the ground begins to rise, */
const RULES_FROM = 16 * groundRises.fromMetres;
/** and what is there from here on. So it is known when the first of the ground is asked for. */
const PIECES_FROM = 1.5 * groundRises.fromMetres;

/**
 * Each survey owns its own footprint. A frame can contain a survey, the ordinary
 * ground around it, and any number of unrelated settlements at the same time.
 */
export function madeGroundsOn(
  known: Known,
  view: View,
  window: Window,
  balls: readonly BallSeen[],
  described: readonly GroundOnBall[],
): MadeGrounds {
  const asked = new Asked();
  const carriers = new Map<string, Globe['axes']>();
  const countryside = new Map<string, NonNullable<Globe['countryside']>>();
  const settlements = new Map<string, Settlements>();
  const halves = halvesOf(window);
  const grounds = balls.flatMap((ball): GroundOnBall[] => {
    const { outside, metre, wide } = ball;
    const { typical, climate, known: itsKnown } = outside;
    if (!typical) return [];
    // The visible plate is also the coordinate system of the close
    // elevation tiles. Keep it beyond the range of houses and trees.
    const map = pictureOn(outside, view.date);
    const transition = map && comeIn({ map }, outside, view.date) < 1;
    const region = wide / metre <= RULES_FROM;
    const follows = (!map || transition) && wide / ball.radius < 0.46;
    const carrier = follows || (!map && region) ? carrierUnder(known, view, ball, asked) : NO_PLATE;
    if (follows && carrier !== undefined && carrier !== NO_PLATE) {
      carriers.set(outside.id, axesOfPlate(carrier, outside, ball.axes, view.date));
    }
    if (!region) return [];
    const rules = asked.of(known.typical(typical), typical, { typical });
    const itsClimate =
      climate === undefined ? undefined : asked.of(known.climate(climate), climate, { climate });
    const knownGround =
      itsKnown === undefined
        ? undefined
        : asked.of(known.knownGround(itsKnown), itsKnown, { knownGround: itsKnown });
    const plate = map ? NO_PLATE : (plateOfPair(view, wayTo(known, view.chosen) ?? [], outside) ?? carrier);
    if (!rules || (climate !== undefined && !itsClimate) || plate === undefined) return [];
    if (itsKnown !== undefined && !knownGround) return [];
    const farmed = known.farmed?.(typical);
    if (farmed && knownGround && pictureOn(outside, view.date)) {
      const rural = countrysideOn(ball, knownGround, rules.radius, view.date, farmed);
      if (rural) countryside.set(outside.id, rural);
    }
    const axes = axesOfPlate(plate, outside, ball.axes, view.date);
    const centre = into(axes, times(-1 / lengthOf(ball.at), ball.at));
    const reserves = described.flatMap((on): Reserve[] => {
      if (on.ball !== ball) return [];
      const carried = on.place.plate ?? NO_PLATE;
      const way = directionOf(on.place.ground);
      const up =
        carried === plate ? way : into(axes, outOf(axesOfPlate(carried, outside, ball.axes, view.date), way));
      const out = on.ground.across / (2 * rules.radius);
      const over = 1 / Math.sqrt(1 + out * out);
      // Match the chord measured by rimOf on the survey's tangent plane.
      return [{ up, halfWidth: rules.radius * out * over * Math.sqrt(2 / (1 + over)) }];
    });
    const margin = (LEANS * Math.hypot(...halves)) / metre;
    if (reserves.some((r) => clearance(r, centre, rules.radius) < -margin)) return [];
    if (map)
      for (const common of knownGround?.commons ?? []) {
        if (compareDates(view.date, common.start.date) >= 0) reserves.push(blockOf(common));
      }
    if (knownGround?.towns && pictureOn(outside, view.date) && rules.levels.houses.length) {
      const wash = settlementsOn(ball, knownGround.towns, rules, view.date, (town, reach) =>
        known.streetNet?.(typical, town, itsClimate, view.date.day, reach),
      );
      if (wash) {
        // The distant wash eases in outside a survey over another radius.
        // Retain the boundary until its entire transition is out of sight.
        const near = reserves.filter(
          (r) => clearance(r, centre, rules.radius) < margin + (r.strip ? 0 : r.halfWidth),
        );
        settlements.set(outside.id, near.length ? { ...wash, reserves: near } : wash);
      }
    }
    if (wide / metre > PIECES_FROM || !isAnyMapThere(outside, rules, view.date)) return [];
    const by = {
      ball,
      rules,
      climate: itsClimate,
      knownGround,
      pages: {
        rules: typical,
        ...(climate !== undefined && { climate }),
        ...(itsKnown !== undefined && { known: itsKnown }),
      },
      plate,
      date: dateToMakeFor(known, view),
      untilNext: Number(stepToMakeFor(known, view)) / A_DAY,
      highest: highestOver(wayTo(known, outside.id) ?? [], view.date),
    };
    const { highest } = by;
    const pieces = piecesHere(known, by, sightOf(ball, rules, plate, halves, view.date));
    asked.also(pieces);
    return [
      groundOn(known, ball, { rules, page: typical, plate, pieces, date: view.date, highest, reserves }),
    ];
  });
  return { grounds, carriers, countryside, settlements, restsOn: asked.restsOn, needs: asked.needs };
}

/** What a picture asks for until it is known how its ground is made. */
class Asked {
  readonly needs: Need[] = [];
  readonly restsOn = { directory: [] as RestsOn['directory'][number][], pages: [] as PageName[] };

  /** What a page says, which the picture then rests on. Or it asks for the page. */
  of<Held>(held: Held | undefined, page: PageName, need: Need): Held | undefined {
    if (held === undefined) this.needs.push(need);
    else this.restsOn.pages.push(page);
    return held;
  }

  also({ restsOn: { directory, pages }, needs }: Pick<PiecesHere, 'restsOn' | 'needs'>): void {
    this.restsOn.directory.push(...directory);
    this.restsOn.pages.push(...pages);
    this.needs.push(...needs);
  }
}

/** The ground at the upper edge of a picture lies no more than so many times as far off as the edge itself. */
const LEANS = 1.5;

/**
 * What carries the ground under the middle of a picture. Where the globe shows a picture of its ground, that never moves,
 * and nothing under it does. Nothing is known while a page with outlines is missing.
 */
function carrierUnder(known: Known, view: View, ball: BallSeen, asked: Asked): Carrier | undefined {
  const { outside, at, axes, metre, radius } = ball;
  const { date } = view;
  // A pin can follow a different plate where outlines overlap. Sample
  // the sheet drawn here, even when that pin carries the camera.
  const pages = pagesOfPlates(outside, date);
  const outlines = pages.map((page) => asked.of(known.outlines(page), page, { outlines: page }));
  if (outlines.includes(undefined)) return undefined;
  const middle = pairOf(into(axes, times(-1 / lengthOf(at), at)));
  const degrees = ((NEAR_LAND * metre) / radius) * (180 / Math.PI);
  return plateNear(outside, middle, degrees, date, (page) => known.outlines(page) ?? []) ?? NO_PLATE;
}

/** Off a coast the sea goes with the land for so many metres. So nothing on a coast moves as the eye passes over it. */
const NEAR_LAND = 2 * groundRises.fromMetres;

/** Whether any map is there that says what is on the ground. Before the first of them nobody can say it. */
function isAnyMapThere({ maps, life }: Outside, { layers }: TypicalHeader, date: ExactDate): boolean {
  return maps.some((map) => {
    if (!isThere(date, map.life ?? life)) return false;
    return map.picture !== undefined || map.layers.some(({ name }) => layers.includes(name));
  });
}

/** What of the ball a picture may show anything of, along the axes of what carries the ground. */
function sightOf(
  { outside, axes, at, radius, perspective, metre }: BallSeen,
  rules: TypicalHeader,
  plate: Carrier,
  halves: Sight['halves'],
  date: ExactDate,
): Sight {
  const sight = { axes: axesOfPlate(plate, outside, axes, date), at, radius, halves, perspective };
  const reach = Math.max(0, ...Object.values(rules.levels).flatMap((sets) => sets.map(({ reach }) => reach)));
  return reachedBy({ heights: heightsOf(rules), reach }, sight, metre, 1);
}

/** Between which heights all ground lies that the rules make, in whole metres. */
function heightsOf({ heights: { lowest, highest } }: TypicalHeader): Heights {
  return [Math.floor(lowest), Math.ceil(highest)];
}

/** What one made ground is worked out from. */
interface MadeOf {
  readonly rules: TypicalHeader;
  readonly page: PageName;
  readonly plate: Carrier;
  readonly reserves: readonly Reserve[];
  readonly pieces: PiecesHere;
  readonly date: ExactDate;
  /** The sine of the highest that its lamp ever stands over the equator, if it goes round one. */
  readonly highest: number | undefined;
}

const A_NANOSECOND = spanOf(1n);

function groundOn(
  known: Known,
  ball: BallSeen,
  { rules, page, plate, pieces, date, highest, reserves }: MadeOf,
): GroundOnBall {
  const { outside, ground } = asGround(ball.outside, rules);
  const of = ball.outside.id;
  // Only the tiles touching a boundary need different pages. Use the same
  // ownership for temporary stand-ins, so rewinding cannot borrow an old town.
  const forTile = new Map<string, { near: Reserve[]; key: string }>();
  const around = (tile: Tile) => {
    const id = `${tile.face} ${tile.level} ${tile.x} ${tile.y}`;
    const hit = forTile.get(id);
    if (hit) return hit;
    const up = directionIn(tile, 0.5, 0.5);
    const reach = (4 * rules.radius) / 2 ** tile.level;
    const near = reserves.filter((r) => clearance(r, up, rules.radius) <= reach);
    const match = { near, key: near.length ? JSON.stringify(near) : '' };
    forTile.set(id, match);
    return match;
  };
  const keyOf = (sort: SortOfMade, tile: Tile) => {
    const { face, level, x, y } = tile;
    return `${sort} ${of} ${plate} ${face} ${level} ${x} ${y}${sort === 'heights' ? '' : around(tile).key}`;
  };
  const shown = new Map<string, PageName>();
  const axes = axesOfPlate(plate, ball.outside, ball.axes, date);
  // It lies all round the ball. So its middle may be wherever the eye looks, and its rim is never seen.
  const middle: Pair = pairOf(into(axes, times(-1 / lengthOf(ball.at), ball.at)));
  return {
    ball,
    outside,
    ground,
    place: { ground: middle, plate },
    there: 1,
    made: {
      rules,
      reserves,
      dates: { from: rules.since, to: addSpan(known.release.present, A_NANOSECOND) },
      heights: heightsOf(rules),
      pageFor(sort, tile) {
        const here = pieces.over(tile);
        if (!here) return;
        const { near, key } = around(tile);
        const used = sort !== 'heights' && near.length > 0;
        return namedOn(
          here,
          { holds: sort, of, rules: page, plate, tile, ...(used && { reserves: near }) },
          used ? key : '',
        );
      },
      isSettled(tile) {
        const here = pieces.over(tile);
        return !here || townsOver(here, tile) !== undefined;
      },
      before: (sort, tile) => known.made?.get(keyOf(sort, tile)),
      shows: (sort, tile, page) => shown.set(keyOf(sort, tile), page),
      shown,
      snow: () => snowRound(pieces, directionOf(middle), highest),
      coverAt: (cover, cold) => coverInWinter(pieces, directionOf(middle), highest, cover, cold),
    },
  };
}

/** Which corner between the parts of a piece lies nearest to a place on it. */
function cornerNear(piece: Tile, way: Direction): readonly [across: number, up: number] {
  const [x, y] = placeIn(piece, way) ?? [0, 0];
  return [Math.round(x * PARTS_ACROSS), Math.round(y * PARTS_ACROSS)];
}

/** The cover that lies at a place in the place of another one, on a day on which snow or ice hides it. */
function coverInWinter(
  pieces: PiecesHere,
  way: Direction,
  highest: number | undefined,
  cover: number,
  cold: ColdAtDate | undefined,
): number {
  const piece = tileUnder(CELL, way);
  const { winter } = pieces.over(piece) ?? {};
  if (!winter || !cold) return cover;
  const [across, up] = cornerNear(piece, way);
  const what = winter.water.includes(cover) ? 'ice' : 'snow';
  const number = winter.numbers[up * CORNERS_ACROSS + across] ?? 0;
  if (liesBy(what, number, way[2], cold) <= 0) return cover;
  // Where no summer melts it, the ground is one of ice, and where that is bare it stays so.
  const stays = highest !== undefined && staysBy(what, number, way[2], { highest, ice: cold.ice }) > 0;
  return stays ? cover : (winter[what] ?? cover);
}

/**
 * The numbers of snow at the corners round a place, between the parts of its pieces. A corner on a piece that is not held,
 * or past the edge of the face, has the number of the nearest one on the piece in the middle.
 */
function snowRound(pieces: PiecesHere, way: Direction, highest: number | undefined): SnowSeen | undefined {
  const middle = tileUnder(CELL, way);
  const own = pieces.over(middle);
  if (!own) return undefined;
  const { face } = middle;
  const [across, up] = cornerNear(middle, way);
  const beside = (SNOW_ACROSS - 1) / 2;
  const on = ({ winter }: HereMade, column: number, row: number) => {
    return winter?.numbers[row * CORNERS_ACROSS + column] ?? 0;
  };
  const onItsPiece = (corner: number) => (corner < 0 ? -1 : corner > PARTS_ACROSS ? 1 : 0);
  const onThisOne = (corner: number) => Math.min(PARTS_ACROSS, Math.max(0, corner));
  const numbers = Array.from({ length: SNOW_ACROSS * SNOW_ACROSS }, (_, at) => {
    const column = across - beside + (at % SNOW_ACROSS);
    const row = up - beside + Math.floor(at / SNOW_ACROSS);
    const [x, y] = [onItsPiece(column), onItsPiece(row)];
    const piece = pieces.over({ ...middle, x: middle.x + x, y: middle.y + y });
    if (!piece) return on(own, onThisOne(column), onThisOne(row));
    return on(piece, column - x * PARTS_ACROSS, row - y * PARTS_ACROSS);
  });
  if (numbers.every((number) => number === 0)) return undefined;
  return {
    face,
    squares: PARTS_ACROSS * 2 ** CELL,
    first: [middle.x * PARTS_ACROSS + across - beside, middle.y * PARTS_ACROSS + up - beside],
    numbers,
    ...(highest !== undefined && { highest }),
  };
}

/** The names of the pages for each piece whose page is held. They are long, and every picture asks for them. */
const NAMES = new WeakMap<HereMade, Map<string, PageName>>();

/** The name of a page of the ground, by what is there on its piece. */
function namedOn(here: HereMade, made: Omit<GroundToMake, 'here' | 'towns'>, ownership: string): PageName {
  const { holds, plate, tile } = made;
  const names = NAMES.get(here) ?? new Map<string, PageName>();
  NAMES.set(here, names);
  const key = `${holds} ${plate} ${tile.level} ${tile.x} ${tile.y}${ownership}`;
  const known = names.get(key);
  if (known !== undefined) return known;
  const text = numberOver(here.parts, tile) ?? 0;
  const land = here.land?.on.includes(text) ? landFor(here.land, holds) : undefined;
  const towns = holds === 'heights' ? undefined : townsOver(here, tile);
  const name = nameOfMade({
    ...made,
    here: here.texts[text] ?? '',
    ...(land !== undefined && { land }),
    ...(towns !== undefined && { towns }),
  });
  names.set(key, name);
  return name;
}

/** What people made of the land, for whatever has to know of it. No field changes how high the ground lies. */
function landFor({ inYears, onDate }: LandMade, holds: SortOfMade): string | undefined {
  return holds === 'covers' ? inYears : holds === 'crowds' ? onDate : undefined;
}

/**
 * The towns that reach into a tile, as the name of a page tells of them, or nothing where none does. A tile that is larger than
 * a part is told of its towns alone. The ground of the villages in it comes with the land.
 */
function townsOver({ towns }: HereMade, tile: Tile): string | undefined {
  if (!towns) return undefined;
  const { parts, texts, withTowns } = towns;
  const own = numbersOver(parts, tile);
  if (2 ** (tile.level - CELL) >= PARTS_ACROSS) return own[0] ? texts[own[0]] : undefined;
  return own.some((number) => number > 0 && number <= withTowns) ? texts[0] : undefined;
}

/** The number that all parts of a tile have alike, or nothing where they differ. */
function numberOver(parts: Uint8Array, tile: Tile): number | undefined {
  const [first = 0, ...others] = numbersOver(parts, tile);
  return others.every((number) => number === first) ? first : undefined;
}

/** The numbers of all parts of a tile. A small one lies in one part, or in a share of that. */
function numbersOver(parts: Uint8Array | Uint16Array, { level, x, y }: Tile): readonly number[] {
  const many = 2 ** (level - CELL);
  const across = PARTS_ACROSS / many;
  const [left, bottom] = [(x % many) * across, (y % many) * across].map(Math.floor) as [number, number];
  const wide = Math.max(1, across);
  return Array.from({ length: wide * wide }, (_, at) => {
    return parts[(bottom + Math.floor(at / wide)) * PARTS_ACROSS + left + (at % wide)] ?? 0;
  });
}

const AS_GROUNDS = new WeakMap<TypicalHeader, Pick<GroundOnBall, 'outside' | 'ground'>>();

/** The rules of a globe as whoever looks at a ground needs them. They stay the same from picture to picture. */
function asGround(ball: Outside, rules: TypicalHeader): Pick<GroundOnBall, 'outside' | 'ground'> {
  const known = AS_GROUNDS.get(rules);
  if (known) return known;
  const { life } = ball;
  const { radius, heights, covers, parts, built } = rules;
  const byName = (all: readonly PartOnPage[] = []) => {
    return Object.fromEntries(all.map(({ name, ...substance }) => [name, substance]));
  };
  const ground: GroundOutside = {
    name: NAME,
    across: 4 * radius,
    heading: 0,
    life,
    highest: heights.highest,
    heights,
    built: {
      walls: byName(built?.walls),
      roofs: byName(built?.roofs),
      parts: byName(parts),
      ...(built && { byColour: built.dyed }),
    },
  };
  const layers = covers.map(({ material, state }): LayerOutside => {
    return {
      name: NAME,
      look: '',
      change: 'jumps',
      shown: 'always',
      carriers: [],
      material,
      ...(state !== undefined && { states: [{ state }] }),
    };
  });
  const map = { name: NAME, detail: 1, life, plates: [], finest: 0, layers };
  const all = { outside: { ...ball, maps: [map] }, ground };
  AS_GROUNDS.set(rules, all);
  return all;
}

const NOTHING_THERE: Said = { missing: [] };

/** Says of a tile that nobody knows its page yet. No page of the directory will tell, so nobody asks for this one. */
const NOT_KNOWN: Said = { missing: [{ release: '', holds: 'root' }] };

/**
 * What the directory would say of the heights of a made ground, if there were one. A picture asks for the page that it
 * should have, and looks at the one that there is.
 */
export function directoryOfMade(known: Known, made: MadeGround): Directory {
  const { rules, dates, pageFor, before, shows } = made;
  const saidBy = (tile: Tile, page: PageName): Said => {
    const cuts = [{ from: dates.from, page, bytes: 0 }];
    const entry: TileEntry = { layer: HEIGHTS, tile, halved: 0, cuts, end: dates.to };
    return { of: { entries: [entry], isCut: true }, missing: [] };
  };
  const isTold = ({ level }: Tile) => level >= rules.heights.coarsest && level <= rules.heights.finest;
  return {
    tilesOf: () => ({
      ask(tile) {
        if (!isTold(tile)) return NOTHING_THERE;
        const page = pageFor('heights', tile);
        return page === undefined ? NOT_KNOWN : saidBy(tile, page);
      },
      look(tile) {
        if (!isTold(tile)) return NOTHING_THERE;
        const held = [pageFor('heights', tile), before('heights', tile)].find((page) => {
          return page !== undefined && known.heights(page) !== undefined;
        });
        if (held === undefined) return NOT_KNOWN;
        shows('heights', tile, held);
        return saidBy(tile, held);
      },
    }),
    asked: () => [],
  };
}

/** A page with what lies on a made ground or stands on it, and which of them it is. */
export interface StaysOnMade extends MayStandIn {
  readonly sort: Exclude<SortOfMade, 'heights'>;
}

/**
 * The pages with what lies and stands on a made ground, for the tiles that `tilesOf` finds of each level, where whatever is
 * `seenFrom` metres large begins to come out. Where a picture shows too many of them it finds none, and nobody asks for that
 * level. What stands in for that has to stay.
 *
 * All that covers the ground is told anew on every level, and a finer one hides the coarser ones under it. So beside those
 * that are still coming out a picture takes the finest that is out in full, and the next coarser one. That is there already
 * on the way out, and it lies under the finer one until all of that has come.
 */
export function pagesOfMade(
  known: Known,
  { rules, pageFor, isSettled, before, ...made }: MadeGround,
  seenFrom: number,
  tilesOf: (sort: SortOfMade, set: TypicalSet) => readonly Tile[] | undefined,
): readonly StaysOnMade[] {
  const { covers, crowds, houses } = rules.levels;
  const least = sizeOfStep(firstStepFrom(seenFrom));
  const out = covers.findLastIndex(({ largest }) => isOutFrom(largest, seenFrom));
  const all = [
    ...covers.slice(Math.max(0, out - 1)).map((set) => ({ sort: 'covers', ...set }) as const),
    ...crowds.map((set) => ({ sort: 'crowds', ...set }) as const),
    ...houses.map((set) => ({ sort: 'houses', ...set }) as const),
  ];
  const asked = all.flatMap(({ sort, ...set }) => {
    const tiles = set.largest < least ? undefined : tilesOf(sort, set);
    return tiles ? [{ sort, set, tiles }] : [];
  });
  const finest = asked.findLast(({ sort }) => sort === 'houses')?.set;
  return asked.flatMap(({ sort, set, tiles }) => {
    const stays = set === finest && set.for !== undefined;
    return tiles.flatMap((tile) => {
      if (sort === 'houses' && !isSettled(tile)) return [];
      // Until it is known what is there now, the picture shows what the one before it did.
      const page = pageFor(sort, tile) ?? heldOf(known, before(sort, tile));
      if (page === undefined) return [];
      return [{ ...staysOf(made, sort, set, tile, page), ...(stays && { hasToStay: true as const }) }];
    });
  });
}

/** Whether something so large is out in full, where whatever is `seenFrom` large begins to come out. It is told in steps. */
function isOutFrom(largest: number, seenFrom: number): boolean {
  return sizeOfStep(stepOfSize(largest)) >= 2 * seenFrom;
}

function heldOf(known: Known, page: PageName | undefined): PageName | undefined {
  return page !== undefined && known.stays(page) ? page : undefined;
}

function staysOf(
  { heights, dates }: Pick<MadeGround, 'heights' | 'dates'>,
  sort: StaysOnMade['sort'],
  { largest, reach, for: standsFor }: TypicalSet,
  tile: Tile,
  page: PageName,
): StaysOnMade {
  const own = { sort, page, bytes: 0, tile, heights, dates, largest, reach, models: [] };
  return standsFor === undefined ? own : { ...own, standsFor };
}

/** What is drawn on a made ground until a page of it has come out. */
export interface InPlaceOfMade {
  readonly page: StaysOnMade;
  /** A page of covers lies right beneath the others of its level, and any other one in the place of the page that comes. */
  readonly how: { readonly isBeneath: true } | { readonly instead: readonly PageName[] };
}

/**
 * What a picture draws in the place of a page of a made ground, or under it: what the picture before showed there. A crowd
 * gives way to the next one as soon as that is here, because most who stand in the one stand in the other as well. So do the
 * houses of a town. A page of
 * covers comes out over the one before, and that stays until then. Where there was none, the finest coarser one that is
 * here takes its place, and lies under it all the same.
 */
export function inPlaceOfMade(
  known: Known,
  { rules, pageFor, before, shows, ...made }: MadeGround,
  wanted: StaysOnMade,
  mayBorrow: boolean,
): InPlaceOfMade | undefined {
  const { sort, page, tile } = wanted;
  const set = rules.levels[sort].find(({ level }) => level === tile.level) as TypicalSet;
  const isHere = known.stays(page) !== undefined;
  if (!mayBorrow || (isHere && (sort !== 'covers' || !isStillComing(known, page)))) {
    if (isHere) shows(sort, tile, page);
    return undefined;
  }
  const other = heldOf(known, before(sort, tile));
  if (other !== undefined && other !== page) {
    shows(sort, tile, other);
    const how = sort === 'covers' ? ({ isBeneath: true } as const) : { instead: [page] };
    return { page: staysOf(made, sort, set, tile, other), how };
  }
  if (isHere) shows(sort, tile, page);
  if (sort !== 'covers') return undefined;
  for (const coarser of rules.levels.covers.toReversed()) {
    if (coarser.level >= tile.level) continue;
    const over = overAt(tile, coarser.level);
    const all = [pageFor(sort, over), before(sort, over)].flatMap((name) => heldOf(known, name) ?? []);
    const found = all.find((name) => !isStillComing(known, name));
    if (found === undefined) continue;
    shows(sort, over, found);
    return { page: staysOf(made, sort, coarser, over, found), how: { isBeneath: true } };
  }
  return undefined;
}

/** Whether a page has come so lately that what is on it is not out in full. */
function isStillComing(known: Known, page: PageName): boolean {
  return (known.late?.get(page) ?? Number.POSITIVE_INFINITY) < COMES_OUT;
}
