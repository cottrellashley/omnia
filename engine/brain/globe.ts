import { goesOver } from '../../contract/change.ts';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import { pixelAt, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { Globe, Need, PictureSeen, RestsOn, Shown, TiledLayer, TileSeen } from '../plan/plan.ts';
import { nearTo } from './circles.ts';
import { bothOf, cameOut, heldFor, type Source } from './coming.ts';
import { NOTHING, pagesOf } from './cuts.ts';
import { type Directory, directoryOf, quarterOf, type Said, type Says, saysOfPicture } from './entries.ts';
import { paceOf } from './flow.ts';
import { type HeldOf, heldIn, type LayerInTime, onlyGrid, shownIn } from './held.ts';
import { comeIn, type GroundTurned, isPicture, type LayerShown, layerSeen, sheetsShown } from './layers.ts';
import { type LayerSaid, levelsInTime } from './pace.ts';
import { levelThatFits, type Placed, pixelOn, searchOn } from './sharpness.ts';
import { tilesUpTo } from './tiles.ts';

/** A ball as the eye sees it, that a view is close to. */
export interface BallSeen extends GroundTurned, Placed {
  /** How long a metre is, in widths. */
  readonly metre: number;
  /** How far the crossing into it has gone, and how far the picture of its ground has come out. */
  readonly gone: number;
  readonly pictured: number;
}

/** A globe that is drawn from tiles. */
export interface GlobeRead {
  readonly globe: Globe;
  /** Whether something true at the date is held for every tile of its layers. */
  readonly isWhole: boolean;
  /** What the directory says of its maps. */
  readonly directories: readonly Directory[];
}

/** The globes of a picture, each by the body that it is of, with what they are read from. */
export interface GlobesRead {
  readonly globes: ReadonlyMap<Id, GlobeRead>;
  readonly restsOn: RestsOn;
  /** What is not held of all that the globes ask for. */
  readonly needs: readonly Need[];
  /** Whether a tile that came late is still coming out. */
  readonly isComingOut: boolean;
}

/** What goes for every globe of a picture. */
interface Picture {
  readonly known: Known;
  readonly date: ExactDate;
  readonly window: Window;
  readonly asked: Asked;
}

/** A globe with the tiles that the picture shows of it, before it is known at which level in time they are read. */
interface GlobeFound {
  readonly ball: BallSeen;
  readonly layers: readonly LayerFound[];
  readonly directories: readonly Directory[];
}

/** The tiles of a layer that a picture shows, with what the directory says of each. */
interface LayerFound {
  readonly shown: LayerShown;
  readonly says: Says;
  readonly level: number;
  readonly tiles: readonly { readonly tile: Tile; readonly said: Said }[];
}

/** Plans the globes of a picture from the tiles that a view shows on them. One without a map stays a ball. */
export function globesRead(known: Known, view: View, window: Window, balls: readonly BallSeen[]): GlobesRead {
  const mapped = balls
    .map((ball) => ({ ball, layers: sheetsShown(ball, view) }))
    .filter(({ layers }) => layers.length > 0);
  const asked = new Asked(known);
  const picture: Picture = { known, date: view.date, window, asked };
  const found = mapped.map(({ ball, layers }) => globeFound(picture, ball, layers));
  const all = found.flatMap(({ layers }) => layers);
  const levels = levelsInTime(all.map(saidOfLayer), view.date, paceOf(known, view), window.quality.pictures);
  const halvedOf = new Map(all.map((layer, at) => [layer, levels[at] ?? 0]));
  const read = found.map((globe) => globeRead(picture, globe, halvedOf));
  const directories = read.flatMap((globe) => globe.directories);
  return {
    globes: new Map(read.map((one) => [one.globe.of, one])),
    restsOn: { directory: directories.flatMap((page) => page.asked(true)), pages: [...asked.held] },
    needs: [
      ...directories.flatMap((page) => page.asked(false)).map((directory) => ({ directory })),
      ...asked.needs(),
    ],
    isComingOut: asked.isComingOut,
  };
}

function globeFound(
  { known, date, window }: Picture,
  ball: BallSeen,
  layers: readonly LayerShown[],
): GlobeFound {
  const { id, maps } = ball.outside;
  const directories = new Map(maps.map((map) => [map.name, directoryOf(known, id, map, date)]));
  const tilesOf = searchOn(ball, layers, window, tilesUpTo);
  const finest = levelThatFits(ball, layers, window, tilesOf);
  const found = layers.flatMap((shown): LayerFound[] => {
    const { map, layer, plate, circle, axes } = shown;
    // A map has no tiles that are finer than its data.
    const level = Math.min(finest, map.finest);
    const tiles = tilesOf(axes, level) ?? [];
    // Most of what many plates carry lies beyond the horizon.
    if (tiles.length === 0) return [];
    const said = directories.get(map.name)?.tilesOf(layer.name, plate, nearTo(circle));
    if (!said) return [];
    const says = isPicture(shown) ? saysOfPicture(said, date) : said;
    return [{ shown, says, level, tiles: tiles.map((tile) => ({ tile, said: says.ask(tile) })) }];
  });
  return { ball, layers: found, directories: [...directories.values()] };
}

/** What the directory says of the tiles of a layer, as far as it is held. */
function saidOfLayer({ shown, tiles }: LayerFound): LayerSaid {
  return {
    tiles: tiles.flatMap(({ said: { missing, of } }) => (missing.length === 0 && of ? [of.entries] : [])),
    isCutByDate: shown.map.pieces !== undefined,
  };
}

/** Plans a globe, with each of its layers read at its level in time. */
function globeRead(
  picture: Picture,
  { ball, layers, directories }: GlobeFound,
  halvedOf: ReadonlyMap<LayerFound, number>,
): GlobeRead {
  const { outside, gone, pictured, at, radius, axes } = ball;
  const read = (found: LayerFound) => layerRead(picture, ball, found, halvedOf.get(found) ?? 0);
  const fromAbove = layers
    .filter(({ shown }) => isPicture(shown))
    .flatMap((found): PictureSeen[] => {
      const come = comeIn(found.shown, outside, picture.date);
      return come > 0 ? read(found).map((seen) => ({ ...seen, ...(come < 1 && { come }) })) : [];
    });
  const [seen] = fromAbove;
  const drawn = layers.filter(({ shown }) => !isPicture(shown)).flatMap(read);
  return {
    globe: {
      of: outside.id,
      gone,
      at,
      radius,
      axes,
      ...(seen && { picture: seen, pictured }),
      layers: drawn,
    },
    isWhole: drawn.every(({ tiles }) => tiles.every(isCovered)),
    directories,
  };
}

/** Whether nothing of the coarse look shows in the place of a tile any more. */
function isCovered({ shown, meanwhile }: TileSeen): boolean {
  const counts = meanwhile?.reduce((sum, { counts }) => sum + counts, 0) ?? 1;
  return shown !== undefined && counts > 1 - 1e-9;
}

const NONE_LATE: ReadonlyMap<PageName, number> = new Map();

/** Plans one layer of a globe. Where the picture shows nothing of it, there is none. */
function layerRead(
  { known, date, window, asked }: Picture,
  ball: BallSeen,
  { shown, says, level, tiles }: LayerFound,
  halved: number,
): readonly TiledLayer[] {
  const stretched = pixelAt(ball.radius, level) / pixelOn(ball, window);
  const counts = countsFor(level, stretched);
  const late = known.late ?? NONE_LATE;
  const inTime: LayerInTime = {
    tiles: tiles.map(({ said }) => said),
    halved,
    date,
    goesOver: goesOver(shown.layer),
    isPicture: isPicture(shown),
    isHeld: (page) => asked.isHeld(page),
    hold: (page) => asked.held.add(page),
  };
  const heldOf = heldIn(inTime);
  const sort = isPicture(shown) ? 'picture' : 'tile';
  /** What the picture asks for, or else what is held of the same tile. */
  const drawn = (said: Said, shown: Shown | undefined) => {
    // At a fast pace the dates on which a tile of a picture shows can be left out. Then what is over it shows.
    const isThere = shown && !(sort === 'picture' && shown === NOTHING);
    return isThere && asked.isReady(shown) ? shown : heldOf(said);
  };
  /** What more is read to know what was drawn before something came. It counts only until that is out. */
  const besides = new Set<PageName>();
  const sourcesOf = sourcesIn({ ...inTime, hold: (page) => besides.add(page) }, says, late);
  /** What is drawn in the place of a tile right now, and whether that will do for good. */
  const outOf = (tile: Tile) => {
    const sources = sourcesOf(tile);
    const parts = cameOut(sources);
    return { parts, isOut: parts[0]?.shown === sources[0]?.shown && (parts[0]?.counts ?? 1) === 1 };
  };
  /** The same of the tiles over those of the picture. Each lies over four of them. */
  const parents = new Map<number, ReturnType<typeof outOf>>();
  const outOfParent = (tile: Tile) => {
    const name = (tile.face * 2 ** 24 + tile.x) * 2 ** 24 + tile.y;
    const known = parents.get(name) ?? outOf(tile);
    parents.set(name, known);
    return known;
  };
  const seen = tiles.flatMap(({ tile, said }): TileSeen[] => {
    // Where a coarser tile stands for this one, it stands for the one over it as well.
    const parent = counts < 1 && !said.from ? quarterOf(tile) : undefined;
    const behind = parent && says.ask(parent);
    const read = (said: Said) => asked.read(sort, said, halved, date);
    const [own, over] = [read(said), behind && read(behind)];
    // The edge of an outline is softer in the tile over it, so it may reach over the side of this one.
    if (own === NOTHING && (over === undefined || over === NOTHING) && sort === 'tile') return [];
    const shown = drawn(said, own);
    const mixed = shown && behind && drawn(behind, over);
    const seen = shown
      ? { tile, shown, ...(said.from && { over: said.from }), ...(mixed && { behind: mixed }) }
      : { tile, ...heldOver(said.from ?? tile, says, heldOf) };
    const isLate = [seen.shown, mixed].some((shown) => shown && heldFor(shown, late) < Infinity);
    // Without the tile over it, a level that has only just come in would show in full at once.
    const isAlone = shown !== undefined && parent !== undefined && !mixed;
    if (!isLate && !isAlone) return [seen];
    const [now, rest] = [outOf(tile), parent && outOfParent(parent)];
    if (!now.isOut || rest?.isOut === false) asked.isComingOut = true;
    else if (!isAlone) return [seen];
    const meanwhile = rest ? bothOf(now.parts, counts, rest.parts, sort === 'picture') : now.parts;
    // What says that this is true may not go out while the picture stands, just as what is drawn.
    for (const { of } of meanwhile) says.ask(of);
    return [{ ...seen, meanwhile }];
  });
  if (seen.some(({ meanwhile }) => meanwhile)) for (const page of besides) asked.held.add(page);
  if (seen.length === 0) return [];
  return [{ ...layerSeen(shown), level, halved, stretched, counts, tiles: seen }];
}

/**
 * How much a level counts beside the one over it. It comes in with pixels that are half as large as those of the picture,
 * and counts for nothing there. So nothing in the picture changes at once. Decision note D-0080 gives the rule.
 */
function countsFor(level: number, stretched: number): number {
  return level === 0 ? 1 : Math.min(1, 1 + Math.log2(stretched));
}

/**
 * Finds what can be drawn in the place of a tile: the tile itself or a coarser one over it, as it is at the date. The best
 * comes first, and the list ends with what was there all along.
 */
function sourcesIn(
  layer: LayerInTime,
  says: Says,
  late: ReadonlyMap<PageName, number>,
): (tile: Tile) => readonly Source[] {
  const heldOf = heldIn(layer);
  return (tile) => {
    const sources: Source[] = [];
    for (let next: Tile | undefined = tile; next; ) {
      const said = says.look(next);
      const of: Tile = said.from ?? next;
      for (let shown = heldOf(said); shown; ) {
        const held = heldFor(shown, late);
        sources.push({ shown, of, held });
        if (held === Infinity) return sources;
        // What stood there before that came.
        shown = heldOf(said, (page) => layer.isHeld(page) && (late.get(page) ?? Infinity) > held);
      }
      next = quarterOf(of);
    }
    return sources;
  };
}

/** What is held of the coarser tiles over a tile, the finest of them first. */
function heldOver(tile: Tile, says: Says, heldOf: HeldOf): Pick<TileSeen, 'shown' | 'over'> {
  for (let over = quarterOf(tile); over; over = quarterOf(over)) {
    const said = says.look(over);
    const shown = heldOf(said);
    if (!shown) continue;
    // What says that this is true may not go out while the picture stands, just as what is drawn.
    says.ask(over);
    return { shown, over: said.from ?? over };
  }
  return {};
}

/** The pages of tiles that a picture asks for: those that are held, and those that are not. */
class Asked {
  readonly held = new Set<PageName>();
  /** Whether any of them came late and is still coming out. */
  isComingOut = false;
  readonly #known: Known;
  readonly #needs = new Map<PageName, Need>();

  constructor(known: Known) {
    this.#known = known;
  }

  isHeld(page: PageName): boolean {
    return this.#known.isHeld(page);
  }

  /** What a tile shows at a date, of a layer or of a picture. Every page that this is read from is asked for. */
  read(sort: 'tile' | 'picture', said: Said, halved: number, date: ExactDate): Shown | undefined {
    return shownIn(said, halved, date, (link) => {
      const { page, bytes } = link;
      if (this.isHeld(page)) this.held.add(page);
      else this.#needs.set(page, sort === 'tile' ? { tile: page, bytes } : { picture: page, bytes });
      return onlyGrid(link);
    });
  }

  /** Whether all that something is read from is held. */
  isReady(shown: Shown): boolean {
    for (const page of pagesOf(shown)) if (!this.isHeld(page)) return false;
    return true;
  }

  needs(): Need[] {
    return [...this.#needs.values()];
  }
}
