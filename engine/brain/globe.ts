import type { Id } from '../../contract/names.ts';
import type { PageLink, PageName } from '../../contract/pages.ts';
import { levelFor, pixelAt, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Pace } from '../../contract/time/pace.ts';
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
import { NOTHING, pagesOf, shownAt } from './cuts.ts';
import { type Directory, directoryOf, quarterOf, type Said, type Says } from './entries.ts';
import { type GroundTurned, type LayerShown, layerSeen, layersShown } from './layers.ts';
import { atLevelInTime, LINE, levelInTime } from './pace.ts';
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
  readonly pace: Pace;
  /** How many pictures are shown in a second. */
  readonly pictures: number;
  readonly halves: Halves;
  /** How large a pixel is at which colour is worked, in widths. */
  readonly pixel: number;
  /** How many bytes the line brings in a second for one layer. All the layers in the picture share it. */
  readonly line: number;
  readonly asked: Asked;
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
    pace: view.pace,
    pictures: quality.pictures,
    halves: halvesOf(window),
    pixel: 1 / Math.min(quality.across, quality.down),
    line: LINE / mapped.reduce((count, { layers }) => count + layers.length, 0),
    asked,
  };
  const read = mapped.map(({ ball, layers }) => globeRead(picture, ball, layers));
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

function globeRead(picture: Picture, ball: BallSeen, layers: readonly LayerShown[]): GlobeRead {
  const { outside, gone, at, radius, axes } = ball;
  const directories = new Map(
    outside.maps.map(({ name }) => [name, directoryOf(picture.known, outside.id, name)]),
  );
  const tilesOf = searchOn(ball, picture.halves);
  const drawn = layers.flatMap((shown) => {
    const { map, layer, plate } = shown;
    const says = directories.get(map.name)?.tilesOf(layer.name, plate);
    return says ? layerRead(picture, radius, shown, says, tilesOf) : [];
  });
  return {
    globe: { of: outside.id, gone, at, radius, axes, layers: drawn },
    isWhole: drawn.every(({ tiles }) => tiles.every(({ shown }) => shown)),
    directories: [...directories.values()],
  };
}

/** The tiles of a level that a picture shows of a globe, by the axes that they are cut along. */
type Search = (axes: AxesSeen, level: number) => readonly Tile[];

/** Layers that are cut along the same axes share the search. */
function searchOn({ at, radius }: BallSeen, halves: Halves): Search {
  const found: { readonly axes: AxesSeen; readonly level: number; readonly tiles: readonly Tile[] }[] = [];
  return (axes, level) => {
    const known = found.find((one) => one.axes === axes && one.level === level);
    if (known) return known.tiles;
    const tiles = tilesIn({ axes, at, radius, halves }, level);
    found.push({ axes, level, tiles });
    return tiles;
  };
}

/** Plans one layer of a globe. Where the picture shows nothing of it, there is none. */
function layerRead(
  { date, pace, pictures, pixel, line, asked }: Picture,
  radius: number,
  shown: LayerShown,
  says: Says,
  tilesOf: Search,
): readonly TiledLayer[] {
  // A map has no tiles that are finer than its data.
  const level = Math.min(levelFor(radius, pixel), shown.map.finest);
  const stretched = pixelAt(radius, level) / pixel;
  const counts = countsFor(level, stretched);
  const tiles = tilesOf(shown.axes, level).map((tile) => ({ tile, said: says.ask(tile) }));
  const speaking = tiles.flatMap(({ said: { missing, of } }) => {
    return missing.length === 0 && of ? [of.entries] : [];
  });
  const halved = levelInTime(speaking, date, pace, pictures, line);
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
