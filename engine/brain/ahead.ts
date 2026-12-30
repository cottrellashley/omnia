import type { Id } from '../../contract/names.ts';
import type { PageLink } from '../../contract/pages.ts';
import { directionIn, FACES, type Tile } from '../../contract/tiles.ts';
import { shortestAt } from '../../contract/tiles-by-date.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isStill } from '../../contract/time/pace.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { Need, Stop } from '../plan/plan.ts';
import { nearTo } from './circles.ts';
import { cutAt, linksAt } from './cuts.ts';
import { type Directory, directoryOf, type Said, type Says, saysOfPicture } from './entries.ts';
import { paceOf } from './flow.ts';
import type { BallSeen } from './globe.ts';
import { type Hand, turnBy } from './hand.ts';
import { nextLands } from './land-ahead.ts';
import { isPicture, type LayerShown, sheetsShown } from './layers.ts';
import { nextStays, type PictureAhead } from './lives-ahead.ts';
import { widened, zoomTo } from './moves.ts';
import { nextTiles, type Picture, STEP } from './order.ts';
import { atLevelInTime, type LayerSaid, levelsInTime } from './pace.ts';
import { placesAhead } from './places.ts';
import { outlookOf } from './plan.ts';
import { type Aim, zoomedAt } from './pointer.ts';
import { levelThatFits, searchOn } from './sharpness.ts';
import { areFew, tilesDownTo, tileUnder } from './tiles.ts';
import { runTo } from './time.ts';

/*
 * What to ask for next, first things first.
 *
 * `order.ts` puts the tiles of one map in order, by decision note D-0066. Here stands what it goes by: the pictures that
 * lie ahead of a view, and the pages that each of their tiles is read from. `land-ahead.ts` does the same for the heights of
 * the ground, and `lives-ahead.ts` for what stands on it.
 */

/** How a view goes on from now, if nobody does anything else. Its date runs at the pace of the view. */
export interface Going {
  /** By how many powers of ten it gets wider in a second. On the way in that is less than 0. */
  readonly zoom: number;
  /** How far the hand goes in a second. */
  readonly hand: Hand;
  /** What the zoom is for, where that is not the middle of the picture. */
  readonly aim?: Aim;
}

export const AT_REST: Going = { zoom: 0, hand: [0, 0] };

/** What is known of the pictures that lie ahead. */
export interface Ahead {
  readonly going: Going;
  /** How many ms it takes until a page that is asked for now can be drawn. */
  readonly wait: number;
  /** The view at which a flight ends that is under way. */
  readonly end?: View | undefined;
}

/**
 * The view so many ms from now. Where the whole grows meanwhile, a view that shows most of it goes along. A view that
 * stands still stays the same one, and so does one of which it is not known yet what it is about, because no move of it is
 * made before that.
 */
export function viewAfter(
  known: Known,
  view: View,
  window: Window,
  { zoom, hand, aim }: Going,
  ms: number,
): View {
  const run = { from: view.date, pictures: Math.round(ms), aSecond: 1000 };
  const ran = runTo(known, view, run)?.view ?? view;
  const later = ran === view ? view : (widened(known, ran, view.date)?.view ?? ran);
  const width = later.width * 10 ** ((zoom * ms) / 1000);
  const aimed = zoom !== 0 && aim ? zoomedAt(known, later, width, window, aim)?.view : undefined;
  const wide = aimed ?? ((zoom !== 0 && zoomTo(known, later, width)) || later);
  const [right, up] = [(hand[0] * ms) / 1000, (hand[1] * ms) / 1000];
  return right === 0 && up === 0 ? wide : turnBy(known, wide, window, [right, up]);
}

/**
 * The pages to ask for next. Whoever loads takes as many as the line has room for, and starts anew as the view moves on
 * or as a page of the directory comes. At a `pause` or a `breath` it may stop, and go on from there after the next picture.
 *
 * `isComing` says whether a page is here or on its way. It is asked about every page that is wanted, in the order in which
 * they matter. So whoever answers can count a page that is here as used, and can stop once the pages asked about fill the
 * room.
 *
 * Where a flight ends is known from its first picture on. So the pages of that view, and of the wider ones over which the
 * eye comes in, are asked for in turn with those of the pictures on the way.
 */
export function* nextPages(
  known: Known,
  view: View,
  window: Window,
  { going, wait, end }: Ahead,
  isComing: (page: Need) => boolean,
): Generator<Need | Stop, void> {
  const onTheWay = pagesAhead(known, view, window, { going, wait }, isComing);
  if (!end) return yield* onTheWay;
  yield* inTurn([pagesAhead(known, end, window, { going: AT_REST, wait: 0 }, isComing), onTheWay]);
}

function* pagesAhead(
  known: Known,
  view: View,
  window: Window,
  { going, wait }: Ahead,
  isComing: (page: Need) => boolean,
): Generator<Need | Stop, void> {
  const outlook = outlooksOn(known, window);
  const first = viewAfter(known, view, window, going, wait);
  const after = keptBy((ms: number) => {
    return outlook(ms === 0 ? first : viewAfter(known, view, window, going, wait + ms));
  });
  const wider = keptBy((times: number) => outlook(zoomTo(known, first, view.width * times) ?? first));

  const soon: Outlook[] = [];
  for (const ms of [0, STEP, 2 * STEP]) {
    soon.push(after(ms));
    yield 'breath';
  }
  // Until it is known what is there, nobody can say which tiles are wanted.
  yield* missingOf(
    soon.flatMap(({ needs }) => needs),
    isComing,
  );
  const maps = new Set(soon.flatMap(({ sheets }) => sheets.map(({ layer }) => layer.map)));
  const orders = Array.from(maps, (map) => nextOn(map, { after, wider }, isComing));
  if (soon.some(({ grounds }) => grounds.length > 0)) {
    orders.push(nextLands(known, window, { after, wider }, isComing));
  }
  const hasStays = soon.some(({ balls, grounds }) => {
    return balls.some(({ outside }) => outside.lives?.length) || grounds.some(({ made }) => made);
  });
  if (hasStays) orders.push(nextStays(known, window, { after, wider }, isComing));
  const places = placesAhead(known, first).missing.map((page) => ({ outsides: page }));
  orders.push(missingOf([...soon.flatMap(({ besides }) => besides), ...places], isComing));
  yield* inTurn(orders);
}

/** Of some pages, those that are neither here nor on their way. */
function* missingOf(pages: readonly Need[], isComing: (page: Need) => boolean): Generator<Need | Stop, void> {
  for (const page of pages) if (!isComing(page)) yield page;
}

/** A picture that lies ahead, as far as the order of loading has to know it. */
interface Outlook extends PictureAhead {
  /** The pages that say what is there, as far as they are not held. */
  readonly needs: readonly Need[];
  /** Pages with coarse looks that are good to have besides, held or not. They come in turn with the tiles. */
  readonly besides: readonly Need[];
  readonly sheets: readonly Sheet[];
}

/** One layer of a map in a picture that lies ahead, or what one plate carries in it. */
interface Sheet {
  readonly layer: LayerRead;
  /** What the directory says of its tiles at the date of the picture. */
  readonly says: Says;
  /** The level of its map that the picture is drawn at. */
  readonly level: number;
  /** The tiles of a level that the picture shows and that have pages to load, or may have, from its middle outward. */
  tilesAt(level: number): readonly Tile[];
  readonly date: ExactDate;
  /** Which level in time it is read at. */
  halved(): number;
}

/** A layer of a map, or what one plate carries in it, as all the pictures read it. */
interface LayerRead {
  readonly map: MapRead;
  /** The level in time that the first picture found for it. */
  halved?: number;
}

interface MapRead {
  /** Whether its pages are the tiles of layers, or those of a picture. */
  readonly sort: 'tile' | 'picture';
  readonly finest: number;
  readonly isCutByDate: boolean;
  readonly layers: Map<string, LayerRead>;
}

/**
 * Looks at the pictures that lie ahead, each of them once. All that are read from the same pages of the directory share
 * what those say. Where a map is cut by date, a picture beyond the end of a piece asks for the pages of the next one.
 *
 * All of them read a layer at one level in time: that of the first picture that asks for it, which is the next one. So
 * nobody has to look at every tile of the others to find theirs. Within half a second, and as far as the view gets 16
 * times as wide, it is the same in 97 of 100 cases.
 */
function outlooksOn(known: Known, window: Window): (view: View) => Outlook {
  const { pictures } = window.quality;
  const maps = new Map<string, MapRead>();

  const directories = new Map<string, Directory>();
  const saysOf = new Map<string, Says>();

  function layerRead(of: Id, shown: LayerShown): LayerRead {
    const {
      map: { name, finest, pieces },
      layer,
      plate,
    } = shown;
    // The picture of a map goes down to a level of its own, so it is loaded as a map of its own.
    const sort = isPicture(shown) ? 'picture' : 'tile';
    const map = kept(maps, `${of}\n${name}\n${sort}`, () => {
      return { sort, finest, isCutByDate: pieces !== undefined, layers: new Map() };
    });
    return kept(map.layers, `${layer.name}\n${plate}`, () => ({ map }));
  }

  function saidAt(date: ExactDate, of: Id, shown: LayerShown): Says {
    const { map, layer, plate, circle } = shown;
    const pages = `${of}\n${map.name}\n${shortestAt(map, date)}`;
    const directory = kept(directories, pages, () => directoryOf(known, of, map, date));
    return kept(saysOf, `${pages}\n${layer.name}\n${plate}`, () => {
      const says = directory.tilesOf(layer.name, plate, nearTo(circle));
      return isPicture(shown) ? saysOfPicture(says, date) : says;
    });
  }

  /** What the tiles need to know of a picture, and nobody else. It takes the longest. */
  function sheetsOf(view: View, balls: readonly BallSeen[]): readonly Sheet[] {
    const { date } = view;
    const pace = paceOf(known, view);
    const grounds = balls.map((ball) => ({ ball, shown: sheetsShown(ball, view) }));
    const read = grounds.flatMap(({ ball, shown }) => {
      if (shown.length === 0) return [];
      const { id } = ball.outside;
      const layers = shown.map((one) => {
        return { one, layer: layerRead(id, one), says: saidAt(date, id, one) };
      });
      const closest = levelThatFits(ball, shown, window, searchOn(ball, shown, window, areFew));
      const search = searchOn(ball, shown, window, (sight, _, among) => {
        const speaking = layers.filter(({ one }) => one.axes === sight.axes).map(({ says }) => says);
        const mayHavePages = (tile: Tile) => speaking.some((says) => mayBeCut(says.look(tile)));
        return levelsFrom((level) => tilesDownTo(sight, level, among, mayHavePages));
      });
      return layers.map(({ one: { axes, map }, layer, says }) => {
        const level = Math.min(closest, map.finest);
        return { layer, says, level, tilesAt: search(axes, level) };
      });
    });
    /** The levels in time of all layers of this picture. A layer that has its level already keeps that. */
    let levels: readonly number[] | undefined;
    const findLevels = () => {
      const said = read.map(({ layer: { map }, says, level, tilesAt }): LayerSaid => {
        return { tiles: entriesOf(says, tilesAt(level)), isCutByDate: map.isCutByDate };
      });
      const found = levelsInTime(said, date, pace, pictures);
      for (const [place, { layer }] of read.entries()) {
        // A picture that shows nothing of a layer cannot say how it is read in the others.
        if (said[place]?.tiles.length) layer.halved ??= found[place] ?? 0;
      }
      return found;
    };
    return read.map(({ layer, says, level, tilesAt }, place): Sheet => {
      const halved = () => {
        if (isStill(pace)) return 0;
        if (layer.halved === undefined) levels ??= findLevels();
        return layer.halved ?? levels?.[place] ?? 0;
      };
      return { layer, says, level, tilesAt, date, halved };
    });
  }

  return keptBy((view: View): Outlook => {
    const { balls, grounds, needs, besides } = outlookOf(known, view, window);
    let sheets: readonly Sheet[] | undefined;
    return {
      view,
      balls,
      grounds,
      needs,
      besides,
      get sheets() {
        sheets ??= sheetsOf(view, balls);
        return sheets;
      },
    };
  });
}

/** Whether a tile, or any that lies in it, may be read from pages. The rest looks alike all over, and has none. */
function mayBeCut({ missing, of }: Said): boolean {
  return missing.length > 0 || of?.isCut === true;
}

/** What the directory says of some tiles, as far as it is held. */
function entriesOf(says: Says, tiles: readonly Tile[]): LayerSaid['tiles'] {
  return tiles.flatMap((tile) => {
    const { missing, of } = says.look(tile);
    return missing.length === 0 && of ? [of.entries] : [];
  });
}

/** The tiles of any level, out of searches that find those of all coarser levels as well. */
function levelsFrom(search: (level: number) => readonly (readonly Tile[])[]): Sheet['tilesAt'] {
  let found: readonly (readonly Tile[])[] = [];
  return (level) => {
    if (level >= found.length) found = search(level);
    return found[level] ?? [];
  };
}

/** The pictures that lie ahead: after so many ms, and with a view that is so many times as wide. */
interface Outlooks {
  after(ms: number): Outlook;
  wider(times: number): Outlook;
}

/** A tile of one layer, as a picture that lies ahead wants it. */
interface Piece {
  readonly tile: Tile;
  readonly sheet: Sheet;
}

/** The pages of one map to ask for next. */
function* nextOn(
  map: MapRead,
  { after, wider }: Outlooks,
  isComing: (page: Need) => boolean,
): Generator<Need | Stop, void> {
  const pictureOf = keptBy(({ sheets }: Outlook) => {
    return pictureOn(sheets.filter(({ layer }) => layer.map === map));
  });
  const ahead = {
    after: (ms: number) => pictureOf(after(ms)),
    wider: (times: number) => pictureOf(wider(times)),
  };
  function* refinement(): Generator<Need | Stop, void> {
    for (const wanted of nextTiles(ahead, (piece) => pagesOf(piece).every(isComing))) {
      if (typeof wanted === 'string') yield wanted;
      else for (const page of pagesOf(wanted.tile)) if (!isComing(page)) yield page;
    }
  }
  if (map.sort !== 'picture') return yield* refinement();
  yield* inTurn([backing(ahead.after(0), isComing), refinement()]);
}

/** At the finest level, even sixteen times the view can fit inside the same few tiles.
 * Reserve wider footprints in tile coordinates. The same bands serve several zoom levels,
 * so reversing does not discard useful work. Alternate with visible detail from the start.
 * isComing also keeps resident pages in use. The normal pool limits apply. */
function* backing(picture: Picture<Piece>, isComing: (page: Need) => boolean): Generator<Need | Stop, void> {
  const stride = 3;
  const first = 1 + stride * Math.floor((picture.level - 1 - stride) / stride);
  if (first < 1) return;
  for (let level = first; level > 1 && level > first - 2 * stride; level -= stride) {
    yield 'breath';
    const [middle] = picture.at(level);
    if (!middle) continue;
    const { tile, sheet } = middle;
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ] as const) {
      const x = tile.x + dx,
        y = tile.y + dy;
      const near =
        x >= 0 && x < 2 ** level && y >= 0 && y < 2 ** level
          ? { ...tile, x, y }
          : tileUnder(level, directionIn(tile, dx + 0.5, dy + 0.5));
      for (const page of pagesOf({ tile: near, sheet }, false)) if (!isComing(page)) yield page;
    }
  }
  // The whole visible hemisphere can change on the way out. A face is one page at level zero.
  const [root] = picture.at(0);
  if (root)
    for (const face of FACES.keys()) {
      const piece = { sheet: root.sheet, tile: { face, level: 0, x: 0, y: 0 } };
      for (const page of pagesOf(piece, false)) if (!isComing(page)) yield page;
    }
}

/** One map in a picture. The tiles of all its layers at one place come together. */
function pictureOn(sheets: readonly Sheet[]): Picture<Piece> {
  return {
    level: sheets[0]?.level ?? 0,
    at(level) {
      const tiles = sheets.map((sheet) => sheet.tilesAt(level));
      const most = Math.max(0, ...tiles.map(({ length }) => length));
      const pieces: Piece[] = [];
      for (let place = 0; place < most; place += 1) {
        for (const [number, sheet] of sheets.entries()) {
          const tile = tiles[number]?.[place];
          if (tile) pieces.push({ tile, sheet });
        }
      }
      return pieces;
    },
  };
}

/**
 * The pages that a tile is read from at a date. With them comes the page of the directory that says what its quarters
 * show, so that nobody waits for that on the way in. Until the directory says what the tile shows, it is the pages that
 * will say so.
 */
function pagesOf({ tile, sheet }: Piece, withChildren = true): readonly Need[] {
  const { face, level, x, y } = tile;
  const { date, layer, says } = sheet;
  const { map } = layer;
  const { of, missing, from } = says.look(tile);
  if (missing.length > 0) return missing.map((directory) => ({ directory }));
  const entry = of && atLevelInTime(of.entries, sheet.halved());
  const needOf = ({ page, bytes }: PageLink): Need => {
    return map.sort === 'tile' ? { tile: page, bytes } : { picture: page, bytes };
  };
  const pages: Need[] = entry ? linksAt(entry, date).map(needOf) : [];
  // Rewinding into a spot-by-spot transition needs both grids at once. Keep the shared
  // earlier grid with its present-day parent, never substitute either at the wrong date.
  if (!withChildren && entry) {
    const previous = entry.cuts[cutAt(entry, date) - 1];
    if (previous?.bySpot && 'page' in previous) pages.push(needOf(previous));
    return pages;
  }
  if (!of?.isCut || from || level === map.finest) return pages;
  const quarter = says.look({ face, level: level + 1, x: 2 * x, y: 2 * y });
  return [...pages, ...quarter.missing.map((directory) => ({ directory }))];
}

/** Takes one from each of them in turn, until none has any more. Where one of them pauses, it waits for all the others. */
function* inTurn<One>(all: readonly Iterator<One | Stop, void>[]): Generator<One | Stop, void> {
  const paused = new Set<Iterator<One | Stop, void>>();
  let left = all;
  while (left.length > 0) {
    const still: Iterator<One | Stop, void>[] = [];
    for (const one of left) {
      let next = one.next();
      // Whoever takes a breath does not lose its turn.
      while (next.value === 'breath') {
        yield next.value;
        next = one.next();
      }
      if (next.done) continue;
      if (next.value === 'pause') paused.add(one);
      else {
        yield next.value;
        still.push(one);
      }
    }
    left = still;
    if (left.length > 0 || paused.size === 0) continue;
    yield 'pause';
    left = all.filter((one) => paused.has(one));
    paused.clear();
  }
}

/** A function that works out each answer once. */
function keptBy<Of, Answer>(work: (of: Of) => Answer): (of: Of) => Answer {
  const answers = new Map<Of, Answer>();
  return (of) => kept(answers, of, () => work(of));
}

/** What a map holds under a key. It is worked out the first time. */
function kept<Of, Value>(map: Map<Of, Value>, key: Of, work: () => Value): Value {
  const value = map.get(key) ?? work();
  map.set(key, value);
  return value;
}
