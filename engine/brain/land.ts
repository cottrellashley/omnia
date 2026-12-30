import { directionOf } from '../../contract/directions.ts';
import { HEIGHTS, heightNear, SQUARES } from '../../contract/heights.ts';
import type { Heights } from '../../contract/lives.ts';
import type { GroundOutside, MapOutside, Outside } from '../../contract/outside.ts';
import type { PageLink } from '../../contract/pages.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { levelFor, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { type ExactDate, inSeconds, spanBetween } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Box } from '../plan/eye.ts';
import type { HeightsHeld, Known } from '../plan/known.ts';
import { boxOf, boxRoundAll, MOST_LANDS } from '../plan/land.ts';
import type { LandSeen, LandTile, Need, RestsOn, RimSeen } from '../plan/plan.ts';
import { shareNear } from './circles.ts';
import { linksAt } from './cuts.ts';
import { type Directory, directoryOf, overAt, quarterOf, type Said, type Says } from './entries.ts';
import type { BallSeen } from './globe.ts';
import { type DatedSurvey, surveyAt } from './land-dates.ts';
import { axesOfPlate } from './layers.ts';
import { nearest } from './lives.ts';
import { directoryOfMade, type MadeGround } from './made-ground.ts';
import { between, bothHeights } from './reach.ts';
import { aliveAt, type Here } from './round.ts';
import type { Rounds } from './rounds.ts';
import { halvesOf } from './shares.ts';
import { pixelOn } from './sharpness.ts';
import { CURVES_OVER, partsUnder, reachesShown, shownOf } from './shown.ts';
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
export interface PieceOfGround extends DatedSurvey {
  /** How much of this ground is present. Successive measurements keep full coverage. */
  readonly there: number;
  /** Said of ground that nobody has described. The visitor's machine makes it (`made-ground.ts`). */
  readonly made?: MadeGround;
}

/** A piece of ground that a view is close to, with the ball that it lies on. */
export interface GroundOnBall extends PieceOfGround {
  readonly ball: BallSeen;
}

/** The ground that something has, if it has one and that is there. */
export function pieceOf(known: Known, outside: Outside, rounds: Rounds): PieceOfGround | undefined {
  const survey = surveyAt(known, outside, rounds.date);
  if (!survey) return;
  // A lone town rises into view. Successive observations measure ground
  // that was already there and must stay there at any playback speed.
  const there = survey.continuous ? 1 : aliveAt(survey.ground.life ?? outside.life, rounds);
  return there > 0 ? { ...survey, there } : undefined;
}

/** The pieces of ground on some balls that are there at a date. */
export function groundsOn(
  known: Known,
  things: readonly Here[],
  balls: readonly BallSeen[],
  rounds: Rounds,
): readonly GroundOnBall[] {
  return things.flatMap(({ outside }): GroundOnBall[] => {
    const piece = pieceOf(known, outside, rounds);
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
  const asked = landsAsked(known, view, window, grounds);
  const held = new Set<string>();
  const lands = asked.flatMap((land) => landSeen(known, land, held));
  const links = asked.flatMap(({ tiles }) => tiles.flatMap(({ links }) => links));
  const missing = links.filter(({ page }) => !known.heights(page));
  for (const { page } of links) if (known.heights(page)) held.add(page);
  return {
    lands,
    restsOn: {
      directory: asked.flatMap(({ asked }) => asked(true)),
      pages: [...held],
    },
    needs: [
      ...asked.flatMap(({ asked }) => asked(false).map((directory) => ({ directory }))),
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
  const asked = landsAsked(known, view, window, grounds);
  const links = asked.flatMap(({ tiles }) => tiles.flatMap(({ links }) => links));
  return [
    ...asked.flatMap(({ asked }) => {
      return [...asked(true), ...asked(false)].map((directory) => ({ directory }));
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
  grounds?: readonly GroundOnBall[],
): HeightsDrawn | undefined {
  const asked = askedFor(known, view, window, on, grounds);
  const [first] = asked?.tiles ?? [];
  if (!asked || !first) return undefined;
  const owns = new Map(asked.tiles.map(({ tile }) => [wordOf(tile), tile]));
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
      const pages = [...met.values()].flatMap(pagesHeld);
      return { directory: asked.asked(true), pages: [...new Set(pages)] };
    },
  };
}

/**
 * Between which heights over its ball the land lies that a picture shows, in metres, as far as they are held. While nothing
 * is known of them it is drawn as high as the middle of the picture lies, and so it is here.
 */
export function heightsShown(
  known: Known,
  view: View,
  window: Window,
  on: GroundOnBall,
  grounds?: readonly GroundOnBall[],
): Heights {
  const asked = askedFor(known, view, window, on, grounds);
  const [first, ...others] = (asked?.tiles ?? []).flatMap(({ tile }): Heights[] => {
    const raised = asked && heldUnder(known, asked, tile);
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
function highIn({ sight, metre }: Asked, { heights, over, beside }: Raised, tile: Tile) {
  const parts = partsUnder(heights, over, tile);
  const other = beside && partsUnder(beside.heights, beside.over, tile);
  const at = (i: number) =>
    beside && other
      ? (parts[i] as number) * (1 - beside.share) + (other[i] as number) * beside.share
      : (parts[i] as number);
  return (part: number): readonly [number, number] => {
    const [lowest, highest] = [at(2 * part), at(2 * part + 1)];
    return [sight.radius + lowest * metre, sight.radius + highest * metre];
  };
}

export function heightsUnder(known: Known, on: PieceOfGround, date: ExactDate): HeightsUnder {
  const { ground } = on;
  const { finest } = ground.heights ?? FLAT;
  const sources = sourcesUnder(known, on, date);
  const met = new Map<string, Raised | undefined>();
  const missing: PageLink[] = [];
  const raisedIn = (own: Tile): Raised | undefined => {
    const word = wordOf(own);
    if (met.has(word)) return met.get(word);
    for (const link of askFor(sources, own).links) if (!known.heights(link.page)) missing.push(link);
    const raised = heldUnder(known, sources, own);
    met.set(word, raised);
    return raised;
  };
  return {
    over(place) {
      return ground.heights ? highAt(raisedIn(tileUnder(finest, place)), place) : 0;
    },
    read() {
      const pages = [...met.values()].flatMap(pagesHeld);
      return {
        restsOn: { directory: sources.asked(true), pages: [...new Set(pages)] },
        needs: [
          ...sources.asked(false).map((directory) => ({ directory })),
          ...eachOnce(missing).map(({ page, bytes }) => ({ heights: page, bytes })),
        ],
      };
    },
  };
}

/** Each survey may have its own resolution, pages and date directory, even on an identical footprint. */
interface Source {
  readonly date: ExactDate;
  readonly finest: number;
  readonly says: Says;
}
interface Sources {
  readonly current?: Source;
  readonly beside?: Source & { readonly share: number };
  readonly asked: Directory['asked'];
}

function sourcesUnder(known: Known, on: PieceOfGround, date: ExactDate): Sources {
  const directories: Directory[] = [];
  const source = ({ outside, ground, place }: DatedSurvey, when: ExactDate): Source | undefined => {
    const levels = (outside.ground ?? ground).heights;
    if (!levels) return undefined;
    const directory = on.made
      ? directoryOfMade(known, on.made)
      : directoryOf(known, outside.id, mapOf(outside, ground), when);
    directories.push(directory);
    return {
      date: when,
      finest: levels.finest,
      says: directory.tilesOf(HEIGHTS, plateIn(place.plate ?? NO_PLATE)),
    };
  };
  const current = source(on, date);
  const beside = on.beside && source(on.beside, on.beside.date);
  return {
    ...(current && { current }),
    ...(beside && on.beside && { beside: { ...beside, share: on.beside.share } }),
    asked: (held) => directories.flatMap((directory) => directory.asked(held)),
  };
}

/** Ask both directories even while one page is missing. Either survey can carry the ground while the other arrives. */
function askFor({ current, beside }: Sources, tile: Tile) {
  const links: PageLink[] = [];
  let missing = false;
  for (const source of [current, beside]) {
    if (!source) continue;
    const said = source.says.ask(overAt(tile, Math.min(tile.level, source.finest)));
    const link = linkIn(said, source.date);
    if (link) links.push(link);
    if (said.missing.length > 0) missing = true;
  }
  return { links, missing };
}

/** What tells the tiles of one level apart. */
function wordOf({ face, x, y }: Tile): string {
  return `${face} ${x} ${y}`;
}

/** How high the land lies at a place by the heights of a tile, as far as the place is on that. */
function highAt(raised: Raised | undefined, place: Vector): number | undefined {
  if (!raised) return undefined;
  const sample = ({ over, heights }: Sample) => {
    const at = placeIn(over, place);
    return at && heightNear({ ...heights.header, numbers: heights.numbers }, ...at);
  };
  const one = sample(raised);
  const { beside } = raised;
  if (!beside) return one;
  const other = sample(beside);
  if (one === undefined || other === undefined) return one ?? other;
  return one * (1 - beside.share) + other * beside.share;
}

/** The map that lists the heights of a ground with the tiles of its cover. It has the name of the ground. */
function mapOf({ maps }: Pick<Outside, 'maps'>, ground: GroundOutside): MapOutside | GroundOutside {
  return maps.find(({ name }) => name === ground.name) ?? ground;
}

/** One page can serve many tiles of the net. */
function eachOnce(links: readonly PageLink[]): readonly PageLink[] {
  return [...new Map(links.map((link) => [link.page, link])).values()];
}

// The camera and the standing objects must use the level chosen for the
// shared buffer even on a display large enough to exhaust that buffer.
function askedFor(
  known: Known,
  view: View,
  window: Window,
  on: GroundOnBall,
  grounds?: readonly GroundOnBall[],
) {
  if (!grounds || grounds.length < 2) return landAsked(known, view, window, on);
  return landsAsked(known, view, window, grounds).find((piece) => piece.on === on);
}

// A local survey and its surroundings share one mesh buffer. Keep the original
// resolution wherever it fits. If the combined list overflows, coarsen whole
// nets together instead of letting the draw truncate the last strip of land.
function landsAsked(known: Known, view: View, window: Window, grounds: readonly GroundOnBall[]) {
  const asked = grounds.flatMap((ground) => landAsked(known, view, window, ground) ?? []);
  if (asked.length < 2 || asked.reduce((sum, a) => sum + a.tiles.length, 0) <= MOST_LANDS) return asked;
  const most = Math.max(1, Math.floor(MOST_LANDS / asked.length));
  return asked.flatMap((a) =>
    a.tiles.length <= most ? a : (landAsked(known, view, window, a.on, most) ?? []),
  );
}

/** What a picture asks for of one piece of ground. */
interface Asked extends Sources {
  readonly on: GroundOnBall;
  /** How its tiles lie in the picture, at the height of the ball. */
  readonly sight: Sight;
  /** How far the ground has risen out of the picture from above, and how long a metre of its heights is so far. */
  readonly risen: number;
  readonly metre: number;
  /** How much what covers it counts over the look of the ball, and how far it still has the colours of that. */
  readonly covered: number;
  readonly toned: number;
  readonly tiles: readonly TileAsked[];
}

/** A tile of the net. */
interface TileAsked {
  readonly tile: Tile;
  readonly links: readonly PageLink[];
}

/** Finds the tiles of the net, and the pages that raise it. Where the picture shows none of the ground, there is nothing. */
function landAsked(
  known: Known,
  view: View,
  window: Window,
  on: GroundOnBall,
  most = MOST_LANDS,
): Asked | undefined {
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
  const { lowest, highest, coarsest } = ground.heights ?? FLAT;
  const all = between(sight, [lowest, highest], metre);
  const degrees = (ground.across * ball.metre * 90) / (Math.PI * ball.radius);
  const among = { shareOf: shareNear({ middle: place.ground, degrees }), most };
  let level = levelFor(ball.radius, ((PIXELS_A_SQUARE * SQUARES) / TILE_PIXELS) * pixel);
  let found = tilesUpTo(all, level, among);
  while (!found && level > 0) {
    level -= 1;
    found = tilesUpTo(all, level, among);
  }
  if (!found || found.length === 0) return undefined;
  // At a coarser level than that no height would show.
  const sources: Sources = level < coarsest ? { asked: () => [] } : sourcesUnder(known, on, date);
  const tiles = found.flatMap((tile): TileAsked[] => {
    if (!sources.current) return [{ tile, links: [] }];
    const { links, missing } = askFor(sources, tile);
    // The ground comes to every tile that has a page, and to no other.
    return links.length > 0 || missing ? [{ tile, links }] : [];
  });
  return { on, sight, risen, metre, covered, toned, ...sources, tiles };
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

/**
 * A cover that lasts as long as its survey is part of the terrain even when a frame spans several surveys. Only
 * constrain the time filter on the visible footprint of the same plate. Brief objects still follow the ordinary filter.
 */
export function surveyLasts(on: GroundOnBall, sight: Sight): number {
  const { start, end } = on.ground.life ?? on.outside.life;
  if (!end) return Number.POSITIVE_INFINITY;
  const { middle, ends } = rimOf(on, sight);
  if (lengthOf(middle) > ends + Math.SQRT2 * Math.hypot(...sight.halves)) return Number.POSITIVE_INFINITY;
  return Math.fround(inSeconds(spanBetween(start.date, end.date)));
}

/** A tile of the net, and what the picture shows of it. */
interface TileOut {
  readonly seen: LandTile;
  /** Where that lies on level ground, as `LandSeen.shown` tells it. Of a tile whose corners alone look in, it is nothing. */
  readonly shown: Box | undefined;
}

function tileSeen(known: Known, asked: Asked, { tile }: TileAsked, held: Set<string>): TileOut | undefined {
  const { sight, metre } = asked;
  const raised = heldUnder(known, asked, tile);
  if (!raised) {
    const radius = flatAt(asked);
    const near = nearest(tile, { ...sight, radius }, radius, SQUARES);
    return { seen: { tile, radius, near }, shown: shownOf(sight, tile, () => [radius, radius]) };
  }
  const { beside } = raised;
  for (const page of pagesHeld(raised)) held.add(page);
  const scale = ({ over, page, heights }: Sample, weight: number) => ({
    page,
    ...(over.level !== tile.level && { over }),
    step: heights.header.step * metre * weight,
  });
  const base = ({ heights }: Sample) => heights.header.lowest * heights.header.step;
  const top = ({ heights }: Sample) => (heights.header.lowest + heights.most) * heights.header.step;
  const mixed = (take: (sample: Sample) => number) =>
    beside ? take(raised) * (1 - beside.share) + take(beside) * beside.share : take(raised);
  const [low, high] = [mixed(base), mixed(top)];
  const more = CURVES_OVER * (high - low);
  if (!isTileSeen(between(sight, [low - more, high + more], metre), tile)) return undefined;
  const radius = sight.radius + low * metre;
  const seen = {
    tile,
    heights: {
      ...scale(raised, 1 - (beside?.share ?? 0)),
      ...(beside && { beside: scale(beside, beside.share) }),
    },
    radius,
    near: nearest(tile, { ...sight, radius }, radius, SQUARES),
  };
  return { seen, shown: shownOf(sight, tile, highIn(asked, raised, tile)) };
}

/** The heights that stand for a tile, and the tile that they are of. */
interface Sample {
  readonly over: Tile;
  readonly page: string;
  readonly heights: HeightsHeld;
}

interface Raised extends Sample {
  readonly beside?: Sample & { readonly share: number };
}

function pagesHeld(raised?: Raised): string[] {
  if (!raised) return [];
  return raised.beside ? [raised.page, raised.beside.page] : [raised.page];
}

function heldUnder(known: Known, { current, beside }: Sources, tile: Tile): Raised | undefined {
  const one = current && sampleHeld(known, current, tile);
  const other = beside && sampleHeld(known, beside, tile);
  if (!one || !other || !beside || one.page === other.page) return one ?? other;
  return { ...one, beside: { ...other, share: beside.share } };
}

/** The heights of a tile, or else those of the finest tile over it that are held. */
function sampleHeld(known: Known, { says, date, finest }: Source, tile: Tile): Sample | undefined {
  const own = overAt(tile, Math.min(tile.level, finest));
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
