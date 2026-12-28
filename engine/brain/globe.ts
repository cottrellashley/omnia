import type { Id } from '../../contract/names.ts';
import type { PageLink, PageName } from '../../contract/pages.ts';
import { levelFor, pixelAt, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type {
  AxesSeen,
  Globe,
  Grid,
  Need,
  RestsOn,
  Shown,
  Spot,
  TiledLayer,
  TileSeen,
} from '../plan/plan.ts';
import { nearTo, showsAnyOf } from './circles.ts';
import { NOTHING, pagesOf, shownAt } from './cuts.ts';
import { type Directory, directoryOf, quarterOf, type Said, type Says } from './entries.ts';
import { type GroundTurned, type LayerShown, layerSeen, layersShown } from './layers.ts';
import { atLevelInTime, type LayerSaid, levelsInTime } from './pace.ts';
import { type Halves, halvesOf } from './shares.ts';
import { tilesIn } from './tiles.ts';

/** A ball as the eye sees it, that a view is close to. */
export interface BallSeen extends GroundTurned {
  readonly at: Spot;
  readonly radius: number;
  /** How far the crossing into it has gone. */
  readonly gone: number;
}

/** A globe that is drawn from tiles. */
export interface GlobeRead {
  readonly globe: Globe;
  /** Whether something true at the date is held for every tile of it. */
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
}

/** What goes for every globe of a picture. */
interface Picture {
  readonly known: Known;
  readonly date: ExactDate;
  readonly halves: Halves;
  /** How large a pixel is at which colour is worked, in widths. */
  readonly pixel: number;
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

/** Plans the globes of a picture from the tiles of the layers that a view shows on them. One without a map stays a ball. */
export function globesRead(known: Known, view: View, window: Window, balls: readonly BallSeen[]): GlobesRead {
  const { quality } = window;
  const mapped = balls
    .map((ball) => ({ ball, layers: layersShown(ball, view) }))
    .filter(({ layers }) => layers.length > 0);
  const asked = new Asked(known);
  const picture: Picture = {
    known,
    date: view.date,
    halves: halvesOf(window),
    pixel: 1 / Math.min(quality.across, quality.down),
    asked,
  };
  const found = mapped.map(({ ball, layers }) => globeFound(picture, ball, layers));
  const all = found.flatMap(({ layers }) => layers);
  const levels = levelsInTime(all.map(saidOfLayer), view.date, view.pace, quality.pictures);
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
  };
}

function globeFound(picture: Picture, ball: BallSeen, layers: readonly LayerShown[]): GlobeFound {
  const { outside, at, radius } = ball;
  const directories = new Map(
    outside.maps.map(({ name }) => [name, directoryOf(picture.known, outside.id, name)]),
  );
  const closest = levelFor(radius, picture.pixel);
  const inPicture = layers.flatMap((shown) => {
    const { map, circle, axes } = shown;
    // A map has no tiles that are finer than its data.
    const level = Math.min(closest, map.finest);
    const isIn = showsAnyOf(circle, axes, { at, radius, level }, picture.halves);
    return isIn ? [{ shown, level, axes, isNear: nearTo(circle) }] : [];
  });
  const tilesOf = searchOn(ball, picture.halves, inPicture);
  const found = inPicture.flatMap(({ shown, level, axes, isNear }): LayerFound[] => {
    const says = directories.get(shown.map.name)?.tilesOf(shown.layer.name, shown.plate, isNear);
    if (!says) return [];
    const tiles = tilesOf(axes, level).map((tile) => ({ tile, said: says.ask(tile) }));
    return [{ shown, says, level, tiles }];
  });
  return { ball, layers: found, directories: [...directories.values()] };
}

/** What the directory says of the tiles of a layer, as far as it is held. */
function saidOfLayer({ tiles }: LayerFound): LayerSaid {
  return tiles.flatMap(({ said: { missing, of } }) => (missing.length === 0 && of ? [of.entries] : []));
}

/** Plans a globe, with each of its layers read at its level in time. */
function globeRead(
  picture: Picture,
  { ball, layers, directories }: GlobeFound,
  halvedOf: ReadonlyMap<LayerFound, number>,
): GlobeRead {
  const { outside, gone, at, radius, axes } = ball;
  const drawn = layers.flatMap((found) => layerRead(picture, radius, found, halvedOf.get(found) ?? 0));
  return {
    globe: { of: outside.id, gone, at, radius, axes, layers: drawn },
    isWhole: drawn.every(({ tiles }) => tiles.every(({ shown }) => shown)),
    directories,
  };
}

/** The tiles of a level that a picture shows of a globe, by the axes that they are cut along. */
type Search = (axes: AxesSeen, level: number) => readonly Tile[];

/**
 * Layers that are cut along the same axes share the search. It leaves out what is near nothing in any of them. The edge of
 * an outline is softer in the tile over it, so each quarter of a tile that is near counts too.
 */
function searchOn(
  { at, radius }: BallSeen,
  halves: Halves,
  layers: readonly { readonly axes: AxesSeen; readonly isNear: (tile: Tile) => boolean }[],
): Search {
  const found: { readonly axes: AxesSeen; readonly level: number; readonly tiles: readonly Tile[] }[] = [];
  return (axes, level) => {
    const known = found.find((one) => one.axes === axes && one.level === level);
    if (known) return known.tiles;
    const near = layers.filter((one) => one.axes === axes).map(({ isNear }) => isNear);
    const tiles = tilesIn({ axes, at, radius, halves }, level, (tile) => {
      const over = quarterOf(tile);
      return !over || near.some((isNear) => isNear(over));
    });
    found.push({ axes, level, tiles });
    return tiles;
  };
}

/** Plans one layer of a globe. Where the picture shows nothing of it, there is none. */
function layerRead(
  { date, pixel, asked }: Picture,
  radius: number,
  { shown, says, level, tiles }: LayerFound,
  halved: number,
): readonly TiledLayer[] {
  const stretched = pixelAt(radius, level) / pixel;
  const counts = countsFor(level, stretched);
  const seen = tiles.flatMap(({ tile, said }) => {
    const parent = counts < 1 ? quarterOf(tile) : undefined;
    const behind = parent && asked.read(says.ask(parent), halved, date);
    return tileSeen(tile, said, behind, says, halved, date, asked) ?? [];
  });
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

/** What is drawn of a tile. Nothing is `undefined`, so a tile that the layer does not touch is left out. */
function tileSeen(
  tile: Tile,
  said: Said,
  over: Shown | undefined,
  says: Says,
  halved: number,
  date: ExactDate,
  asked: Asked,
): TileSeen | undefined {
  const own = asked.read(said, halved, date);
  // The edge of an outline is softer in the tile over it, so it may reach over the side of this one.
  if (own === NOTHING && (over === undefined || over === NOTHING)) return undefined;
  if (own && asked.isReady(own))
    return { tile, shown: own, ...(over && asked.isReady(over) && { behind: over }) };
  for (let over = quarterOf(tile); over; over = quarterOf(over)) {
    const shown = shownIn(says.look(over), halved, date, gridOf);
    if (!shown || !asked.isReady(shown)) continue;
    // What is drawn may not go out while the picture stands, and neither may what says that it is true.
    says.ask(over);
    for (const page of pagesOf(shown)) asked.held.add(page);
    return { tile, shown, over };
  }
  return { tile };
}

/** What a tile shows at a date, or nothing where the page that says so is not held. */
function shownIn(
  { missing, of }: Said,
  halved: number,
  date: ExactDate,
  gridOf: (link: PageLink) => Grid,
): Shown | undefined {
  if (missing.length > 0) return undefined;
  const entry = of && atLevelInTime(of.entries, halved);
  return entry ? shownAt(entry, date, gridOf) : NOTHING;
}

/** The page of a tile holds one grid. */
function gridOf({ page }: PageLink): Grid {
  return { page, grid: 0 };
}

/** The pages of tiles that a picture asks for: those that are held, and those that are not. */
class Asked {
  readonly held = new Set<PageName>();
  readonly #known: Known;
  readonly #needs = new Map<PageName, number>();

  constructor(known: Known) {
    this.#known = known;
  }

  /** What a tile shows at a date. Every page that this is read from is asked for. */
  read(said: Said, halved: number, date: ExactDate): Shown | undefined {
    return shownIn(said, halved, date, (link) => {
      const { page, bytes } = link;
      if (this.#known.isHeld(page)) this.held.add(page);
      else this.#needs.set(page, bytes);
      return gridOf(link);
    });
  }

  isReady({ now, next }: Shown): boolean {
    return this.#isHere(now) && (next === undefined || this.#isHere(next.grid));
  }

  #isHere(grid: Grid): boolean {
    return typeof grid === 'string' || this.#known.isHeld(grid.page);
  }

  needs(): Need[] {
    return Array.from(this.#needs, ([tile, bytes]) => ({ tile, bytes }));
  }
}
