import { directionOf } from '../../contract/directions.ts';
import { HEIGHTS, heightNear, SQUARES } from '../../contract/heights.ts';
import type { Heights } from '../../contract/lives.ts';
import type { GroundOutside, MapOutside, Outside } from '../../contract/outside.ts';
import type { PageLink } from '../../contract/pages.ts';
import { NO_PLATE, type Place } from '../../contract/places.ts';
import { levelFor, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Box } from '../plan/eye.ts';
import type { HeightsHeld, Known } from '../plan/known.ts';
import { boxOf, boxRoundAll, MOST_LANDS } from '../plan/land.ts';
import type { LandSeen, LandTile, Need, RestsOn, RimSeen } from '../plan/plan.ts';
import { shareNear } from './circles.ts';
import { linksAt } from './cuts.ts';
import { type Directory, directoryOf, overAt, quarterOf, type Said, type Says } from './entries.ts';
import type { BallSeen } from './globe.ts';
import { axesOfPlate } from './layers.ts';
import { nearest } from './lives.ts';
import { directoryOfMade, type MadeGround } from './made-ground.ts';
import { between, bothHeights } from './reach.ts';
import { aliveAt, type Here } from './round.ts';
import type { Rounds } from './rounds.ts';
import { halvesOf } from './shares.ts';
import { pixelOn } from './sharpness.ts';
import { CURVES_OVER, partsUnder, reachesShown, type ShownOfTile, shownOf } from './shown.ts';
import { isTileSeen, placeIn, type Sight, tilesUpTo, tileUnder } from './tiles.ts';
import { lengthOf, outOf, plain, plus, times, type Vector } from './vectors.ts';
import { coveredAt, risenAt, tonedAt } from './widths.ts';

/*
 * How the ground lies in a picture, where a piece of it is seen from close by.
 *
 * Such a piece is drawn as a net of even squares, and its heights raise the corners of that net. All of a picture has one
 * level, that at which a square is a few pixels across. Closer to the ground than its finest heights the net gets finer
 * still, and follows the curve that runs through them. So a picture has a few tiles, however near or far the eye is.
 *
 * While the heights of a tile are on their way, those of the finest tile over it that is held stand in for them.
 *
 * From far off there is no such net, and the ground is a part of its ball. On the way in it rises out of that by the width
 * alone, and all its heights with it.
 *
 * Past its rim there is the ball. So nobody sees where the one ends, the ground goes over into it there.
 */

/** A square of the net is no more than so many pixels across, and more than half as many. */
const PIXELS_A_SQUARE = 8;

/**
 * A ground goes over into its ball along this share of the width of the view, and along no more than that share of the way
 * from its rim to its middle. So from high up the change is soft, and close by the streets are whole almost to the last.
 */
const RIM = { ofWidth: 1 / 5, ofGround: 1 / 4 };

/** A piece of ground that is there at a date. */
export interface PieceOfGround {
  readonly outside: Outside;
  readonly ground: GroundOutside;
  readonly place: Extract<Place, { readonly ground: unknown }>;
  /** How much of it is there: more than 0, and up to 1. Where it begins or ends, it comes and goes while time runs. */
  readonly there: number;
  /** Said of ground that nobody has described. The visitor's machine makes it (`made-ground.ts`). */
  readonly made?: MadeGround;
}

/** A piece of ground that a view is close to, with the ball that it lies on. */
export interface GroundOnBall extends PieceOfGround {
  readonly ball: BallSeen;
}

/** The ground that something has, if it has one and that is there. */
export function pieceOf(outside: Outside, rounds: Rounds): PieceOfGround | undefined {
  const { ground, place } = outside;
  if (!ground || !place || !('ground' in place)) return undefined;
  const life = ground.life ?? outside.life;
  const there = isThere(rounds.date, life) ? aliveAt(life, rounds) : 0;
  return there > 0 ? { outside, ground, place, there } : undefined;
}

/** The pieces of ground on some balls that are there at a date. */
export function groundsOn(
  known: Known,
  things: readonly Here[],
  balls: readonly BallSeen[],
  rounds: Rounds,
): readonly GroundOnBall[] {
  return things.flatMap(({ outside }): GroundOnBall[] => {
    const piece = pieceOf(outside, rounds);
    const ball = piece && ballUnder(known, outside, balls);
    return piece && ball ? [{ ball, ...piece }] : [];
  });
}

/** The ball on which something lies, where the view is close to that. */
function ballUnder(known: Known, { parent }: Outside, balls: readonly BallSeen[]): BallSeen | undefined {
  for (let id = parent; id !== undefined; id = known.outside(id)?.parent) {
    const ball = balls.find(({ outside }) => outside.id === id);
    if (ball) return ball;
  }
  return undefined;
}

/** How the ground lies in a picture, with what it is read from. */
export interface LandsRead {
  readonly lands: readonly LandSeen[];
  readonly restsOn: RestsOn;
  /** What is not held of all that the picture asks for. */
  readonly needs: readonly Need[];
}

export function landsRead(
  known: Known,
  view: View,
  window: Window,
  grounds: readonly GroundOnBall[],
): LandsRead {
  const asked = grounds.flatMap((ground) => landAsked(known, view, window, ground) ?? []);
  const held = new Set<string>();
  const lands = asked.flatMap((land) => landSeen(known, land, held));
  const links = asked.flatMap(({ tiles }) => tiles.flatMap(({ link }) => link ?? []));
  const missing = links.filter(({ page }) => !known.heights(page));
  for (const { page } of links) if (known.heights(page)) held.add(page);
  return {
    lands,
    restsOn: {
      directory: asked.flatMap(({ directory }) => directory.asked(true)),
      pages: [...held],
    },
    needs: [
      ...asked.flatMap(({ directory }) => directory.asked(false).map((directory) => ({ directory }))),
      ...eachOnce(missing).map(({ page, bytes }) => ({ heights: page, bytes })),
    ],
  };
}

/** Every page that a picture asks for because of how the ground lies, whether it is held or not. */
export function pagesOfLand(
  known: Known,
  view: View,
  window: Window,
  grounds: readonly GroundOnBall[],
): readonly Need[] {
  const asked = grounds.flatMap((ground) => landAsked(known, view, window, ground) ?? []);
  const links = asked.flatMap(({ tiles }) => tiles.flatMap(({ link }) => link ?? []));
  return [
    ...asked.flatMap(({ directory }) => {
      return [...directory.asked(true), ...directory.asked(false)].map((directory) => ({ directory }));
    }),
    ...eachOnce(links).map(({ page, bytes }) => ({ heights: page, bytes })),
  ];
}

/** How high a piece of ground lies, for whoever asks about single places on it. */
export interface HeightsUnder {
  /**
   * How far over its ball the ground lies at a place, in metres, by the finest heights that are held. It gives nothing
   * where none are.
   */
  over(place: Vector): number | undefined;
  /** What all the answers so far were read from, and what is missing for better ones. */
  read(): Pick<LandsRead, 'restsOn' | 'needs'>;
}

/** The same by the heights that a picture is drawn with, which may be coarser. The picture asks for those by itself. */
export type HeightsDrawn = Pick<HeightsUnder, 'over'> & { read(): RestsOn };

/** How high the land lies in a picture. Where the picture shows none of a piece of ground, there is nothing. */
export function heightsDrawn(
  known: Known,
  view: View,
  window: Window,
  on: GroundOnBall,
): HeightsDrawn | undefined {
  const asked = landAsked(known, view, window, on);
  const [first] = asked?.tiles ?? [];
  if (!asked || !first) return undefined;
  const owns = new Map(asked.tiles.map(({ tile, own }) => [wordOf(tile), own]));
  const met = new Map<string, Raised | undefined>();
  return {
    over(place) {
      if (!on.ground.heights) return 0;
      const word = wordOf(tileUnder(first.tile.level, place));
      const own = owns.get(word);
      if (own && !met.has(word)) met.set(word, heldUnder(known, asked, own));
      return highAt(met.get(word), place);
    },
    read() {
      const pages = [...met.values()].flatMap((raised) => raised?.page ?? []);
      return { directory: asked.directory.asked(true), pages: [...new Set(pages)] };
    },
  };
}

/**
 * Between which heights over its ball the land lies that a picture shows, in metres, as far as they are held. While nothing
 * is known of them it is drawn as high as the middle of the picture lies, and so it is here.
 */
export function heightsShown(known: Known, view: View, window: Window, on: GroundOnBall): Heights {
  const asked = landAsked(known, view, window, on);
  const [first, ...others] = (asked?.tiles ?? []).flatMap(({ tile, own }): Heights[] => {
    const raised = asked && heldUnder(known, asked, own);
    const reaches = raised && reachesShown(asked.sight, tile, highIn(asked, raised, tile));
    if (!reaches) return [];
    const [low, high] = reaches.map((far) => (far - asked.sight.radius) / asked.metre) as [number, number];
    return [[low, high]];
  });
  if (first) return others.reduce(bothHeights, first);
  const middle = (Math.hypot(...on.ball.at) - on.ball.radius) / on.ball.metre;
  return [middle, middle];
}

/** How far the parts of a tile lie from the middle of the ball, in the words of `shown.ts`. */
function highIn({ sight, metre }: Asked, { heights, over }: Raised, tile: Tile) {
  const parts = partsUnder(heights, over, tile);
  return (part: number): readonly [number, number] => {
    const [lowest, highest] = [parts[2 * part] as number, parts[2 * part + 1] as number];
    return [sight.radius + lowest * metre, sight.radius + highest * metre];
  };
}

export function heightsUnder(known: Known, on: PieceOfGround, date: ExactDate): HeightsUnder {
  const { ground, place } = on;
  const { finest } = ground.heights ?? FLAT;
  const directory = directoryUnder(known, on, date);
  const says = ground.heights && directory.tilesOf(HEIGHTS, plateIn(place.plate ?? NO_PLATE));
  const met = new Map<string, Raised | undefined>();
  const missing: PageLink[] = [];
  const raisedIn = (own: Tile): Raised | undefined => {
    const word = wordOf(own);
    if (met.has(word)) return met.get(word);
    const link = says && linkIn(says.ask(own), date);
    if (link && !known.heights(link.page)) missing.push(link);
    const raised = heldUnder(known, { says, date }, own);
    met.set(word, raised);
    return raised;
  };
  return {
    over(place) {
      return ground.heights ? highAt(raisedIn(tileUnder(finest, place)), place) : 0;
    },
    read() {
      const pages = [...met.values()].flatMap((raised) => raised?.page ?? []);
      return {
        restsOn: { directory: directory.asked(true), pages: [...new Set(pages)] },
        needs: [
          ...directory.asked(false).map((directory) => ({ directory })),
          ...eachOnce(missing).map(({ page, bytes }) => ({ heights: page, bytes })),
        ],
      };
    },
  };
}

/** What says where the heights of a ground are found. */
function directoryUnder(known: Known, { outside, ground, made }: PieceOfGround, date: ExactDate): Directory {
  return made ? directoryOfMade(known, made) : directoryOf(known, outside.id, mapOf(outside, ground), date);
}

/** What tells the tiles of one level apart. */
function wordOf({ face, x, y }: Tile): string {
  return `${face} ${x} ${y}`;
}

/** How high the land lies at a place by the heights of a tile, as far as the place is on that. */
function highAt(raised: Raised | undefined, place: Vector): number | undefined {
  const at = raised && placeIn(raised.over, place);
  return raised && at && heightNear({ ...raised.heights.header, numbers: raised.heights.numbers }, ...at);
}

/** The map that lists the heights of a ground with the tiles of its cover. It has the name of the ground. */
function mapOf({ maps }: Pick<Outside, 'maps'>, ground: GroundOutside): MapOutside | GroundOutside {
  return maps.find(({ name }) => name === ground.name) ?? ground;
}

/** One page can serve many tiles of the net. */
function eachOnce(links: readonly PageLink[]): readonly PageLink[] {
  return [...new Map(links.map((link) => [link.page, link])).values()];
}

/** What a picture asks for of one piece of ground. */
interface Asked {
  readonly on: GroundOnBall;
  /** How its tiles lie in the picture, at the height of the ball. */
  readonly sight: Sight;
  /** How far the ground has risen out of the picture from above, and how long a metre of its heights is so far. */
  readonly risen: number;
  readonly metre: number;
  /** How much what covers it counts over the look of the ball, and how far it still has the colours of that. */
  readonly covered: number;
  readonly toned: number;
  readonly date: ExactDate;
  readonly directory: Directory;
  /** What the directory says of its heights. Where none would show, nobody asks. */
  readonly says?: Says;
  readonly tiles: readonly TileAsked[];
}

/** A tile of the net. */
interface TileAsked {
  readonly tile: Tile;
  /** The tile that its heights are asked of: itself, or the one over it that has the finest there are. */
  readonly own: Tile;
  /** The page with those heights, once it is known. */
  readonly link?: PageLink;
}

/** Finds the tiles of the net, and the pages that raise it. Where the picture shows none of the ground, there is nothing. */
function landAsked(known: Known, view: View, window: Window, on: GroundOnBall): Asked | undefined {
  const { ball, ground, place, there } = on;
  // The net is made for the one tilt. Where the picture still has depth, the ground is only a mark on the ball.
  if (ball.perspective > 0) return undefined;
  const wide = ball.wide / ball.metre;
  const [risen, covered] = [there * risenAt(wide), there * coveredAt(wide)];
  if (risen === 0) return undefined;
  const toned = on.made ? tonedAt(wide) : 0;
  const { date } = view;
  const metre = ball.metre * risen;
  const [pixel, plate] = [pixelOn(ball, window), place.plate ?? NO_PLATE];
  // A ground that is no larger than two squares of the net is a speck on the ball.
  if (ground.across * ball.metre < 2 * PIXELS_A_SQUARE * pixel) return undefined;
  const sight: Sight = {
    axes: axesOfPlate(plate, ball.outside, ball.axes, date),
    at: ball.at,
    radius: ball.radius,
    halves: halvesOf(window),
    perspective: 0,
  };
  const { lowest, highest, coarsest, finest } = ground.heights ?? FLAT;
  const all = between(sight, [lowest, highest], metre);
  const degrees = (ground.across * ball.metre * 90) / (Math.PI * ball.radius);
  const among = { shareOf: shareNear({ middle: place.ground, degrees }), most: MOST_LANDS };
  let level = levelFor(ball.radius, ((PIXELS_A_SQUARE * SQUARES) / TILE_PIXELS) * pixel);
  let found = tilesUpTo(all, level, among);
  while (!found && level > 0) {
    level -= 1;
    found = tilesUpTo(all, level, among);
  }
  if (!found || found.length === 0) return undefined;
  const directory = directoryUnder(known, on, date);
  // At a coarser level than that no height would show.
  const says = level < coarsest ? undefined : directory.tilesOf(HEIGHTS, plateIn(plate));
  const tiles = found.flatMap((tile): TileAsked[] => {
    if (!says) return [{ tile, own: tile }];
    const own = overAt(tile, Math.min(level, finest));
    const said = says.ask(own);
    const link = linkIn(said, date);
    if (link) return [{ tile, own, link }];
    // The ground comes to every tile that has a page, and to no other.
    return said.missing.length > 0 ? [{ tile, own }] : [];
  });
  return { on, sight, risen, metre, covered, toned, date, directory, ...(says && { says }), tiles };
}

/** A ground without heights is drawn flat at every level. */
const FLAT = { lowest: 0, highest: 0, coarsest: Number.POSITIVE_INFINITY, finest: 0 };

function plateIn(plate: string): string | undefined {
  return plate === NO_PLATE ? undefined : plate;
}

/** The page with the heights of a tile, as far as the directory is held. A ground has the same heights on every date. */
function linkIn({ of, missing }: Said, date: ExactDate): PageLink | undefined {
  const [entry] = of?.entries ?? [];
  return entry && missing.length === 0 ? linksAt(entry, date)[0] : undefined;
}

/** A piece of ground as the picture shows it. The pages that it is drawn from are noted as held. */
function landSeen(known: Known, asked: Asked, held: Set<string>): readonly LandSeen[] {
  const { on, sight, risen, metre, covered, toned } = asked;
  const { lowest, highest } = on.ground.heights ?? FLAT;
  const more = CURVES_OVER * (highest - lowest);
  const tiles = asked.tiles.flatMap((one) => tileSeen(known, asked, one, held) ?? []);
  if (tiles.length === 0) return [];
  const shown = tiles.flatMap(({ shown }) => (shown ? [shown] : []));
  const snow = on.made?.snow();
  return [
    {
      of: on.outside.id,
      on: on.ball.outside.id,
      axes: sight.axes,
      risen,
      covered,
      ...(toned > 0 && { toned }),
      under: Math.max(0, -lowest) * metre,
      between: [(lowest - more) * metre, (highest + more) * metre],
      shown: shown.length > 0 ? boxRoundAll(shown) : boxOf(sight.halves),
      rim: rimOf(on, sight),
      ...(snow !== undefined && { snow }),
      tiles: tiles.map(({ seen }) => seen),
    },
  ];
}

/** Where a piece of ground ends in the picture. */
function rimOf({ ball, ground, place }: GroundOnBall, { axes, at }: Sight): RimSeen {
  const far = lengthOf(at);
  const middle = plus(at, times(far, outOf(axes, directionOf(place.ground))));
  /** The way straight to a place that lies so many metres from the middle, on the sheet that a ground is told on. */
  const straight = (metres: number) => {
    const out = (metres * ball.metre) / ball.radius;
    const over = 1 / Math.sqrt(1 + out * out);
    return far * out * over * Math.sqrt(2 / (1 + over));
  };
  const edge = ground.across / 2;
  const soft = Math.min((RIM.ofWidth * ball.wide) / ball.metre, RIM.ofGround * edge);
  return { middle: plain(middle), begins: straight(edge - soft), ends: straight(edge) };
}

/** A tile of the net, and what the picture shows of it. */
interface TileOut {
  readonly seen: LandTile;
  /** Where that lies on level ground, as `LandSeen.shown` tells it. Of a tile whose corners alone look in, it is nothing. */
  readonly shown: Box | undefined;
}

function tileSeen(
  known: Known,
  asked: Asked,
  { tile, own }: TileAsked,
  held: Set<string>,
): TileOut | undefined {
  const { sight, metre } = asked;
  const raised = heldUnder(known, asked, own);
  if (!raised) {
    const radius = flatAt(asked);
    const near = nearest(tile, { ...sight, radius }, radius, SQUARES);
    return tileOut(
      { tile, radius, near },
      shownOf(sight, tile, () => [radius, radius]),
    );
  }
  const { over, page, heights } = raised;
  const { step, lowest } = heights.header;
  held.add(page);
  const [low, high] = [lowest * step, (lowest + heights.most) * step];
  const more = CURVES_OVER * (high - low);
  if (!isTileSeen(between(sight, [low - more, high + more], metre), tile)) return undefined;
  const radius = sight.radius + low * metre;
  const isOwn = over.level === tile.level;
  const seen = {
    tile,
    heights: { page, ...(!isOwn && { over }), step: step * metre },
    radius,
    near: nearest(tile, { ...sight, radius }, radius, SQUARES),
  };
  return tileOut(seen, shownOf(sight, tile, highIn(asked, raised, tile)));
}

function tileOut(seen: LandTile, { box, squares }: Partial<ShownOfTile> = {}): TileOut {
  return { seen: { ...seen, ...(squares && { squares }) }, shown: box };
}

/** The heights that stand for a tile, and the tile that they are of. */
interface Raised {
  readonly over: Tile;
  readonly page: string;
  readonly heights: HeightsHeld;
}

/** The heights of a tile, or else those of the finest tile over it that are held. */
function heldUnder(
  known: Known,
  { says, date }: { readonly says?: Says | undefined; readonly date: ExactDate },
  own: Tile,
): Raised | undefined {
  if (!says) return undefined;
  for (let over: Tile | undefined = own; over; over = quarterOf(over)) {
    const page = linkIn(says.look(over), date)?.page;
    const heights = page === undefined ? undefined : known.heights(page);
    if (page === undefined || !heights) continue;
    // What says that this is the page may not go out while the picture stands, just as the page itself.
    says.ask(over);
    return { over, page, heights };
  }
  return undefined;
}

/**
 * How far from the middle of the ball a ground is drawn while nothing is known of its heights: as high as the middle of
 * the picture lies, so that it is right there at least.
 */
function flatAt({ on, sight, metre }: Asked): number {
  const [lowest, highest]: Heights = on.ground.heights
    ? [on.ground.heights.lowest, on.ground.heights.highest]
    : [0, 0];
  const middle = Math.hypot(...sight.at) - sight.radius;
  return sight.radius + Math.min(highest * metre, Math.max(lowest * metre, middle));
}
