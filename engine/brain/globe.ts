import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import { pixelAt, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { Globe, Need, RestsOn, Shown, TiledLayer, TileSeen } from '../plan/plan.ts';
import { nearTo } from './circles.ts';
import { NOTHING, pagesOf } from './cuts.ts';
import { type Directory, directoryOf, quarterOf, type Said, type Says } from './entries.ts';
import { paceOf } from './flow.ts';
import { heldIn, onlyGrid, shownIn } from './held.ts';
import { type GroundTurned, type LayerShown, layerSeen, layersShown } from './layers.ts';
import { type LayerSaid, levelsInTime } from './pace.ts';
import { levelThatFits, type Placed, pixelOn, searchOn } from './sharpness.ts';
import { tilesUpTo } from './tiles.ts';

/** A ball as the eye sees it, that a view is close to. */
export interface BallSeen extends GroundTurned, Placed {
  /** How long a metre is, in widths. */
  readonly metre: number;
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

/** Plans the globes of a picture from the tiles of the layers that a view shows on them. One without a map stays a ball. */
export function globesRead(known: Known, view: View, window: Window, balls: readonly BallSeen[]): GlobesRead {
  const mapped = balls
    .map((ball) => ({ ball, layers: layersShown(ball, view) }))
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
    const says = directories.get(map.name)?.tilesOf(layer.name, plate, nearTo(circle));
    if (!says) return [];
    // A map has no tiles that are finer than its data.
    const level = Math.min(finest, map.finest);
    const tiles = tilesOf(axes, level) ?? [];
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
  const { outside, gone, at, radius, axes } = ball;
  const drawn = layers.flatMap((found) => layerRead(picture, ball, found, halvedOf.get(found) ?? 0));
  return {
    globe: { of: outside.id, gone, at, radius, axes, layers: drawn },
    isWhole: drawn.every(({ tiles }) => tiles.every(({ shown }) => shown)),
    directories,
  };
}

/** Plans one layer of a globe. Where the picture shows nothing of it, there is none. */
function layerRead(
  { date, window, asked }: Picture,
  ball: BallSeen,
  { shown, says, level, tiles }: LayerFound,
  halved: number,
): readonly TiledLayer[] {
  const stretched = pixelAt(ball.radius, level) / pixelOn(ball, window);
  const counts = countsFor(level, stretched);
  const heldOf = heldIn({
    tiles: tiles.map(({ said }) => said),
    halved,
    date,
    grows: shown.layer.change === 'grows',
    isHeld: (page) => asked.isHeld(page),
    hold: (page) => asked.held.add(page),
  });
  /** What the picture asks for, or else what is held of the same tile. */
  const drawn = (said: Said, shown: Shown | undefined) => {
    return shown && asked.isReady(shown) ? shown : heldOf(said);
  };
  const seen = tiles.flatMap(({ tile, said }): TileSeen[] => {
    const parent = counts < 1 ? quarterOf(tile) : undefined;
    const behind = parent && says.ask(parent);
    const [own, over] = [asked.read(said, halved, date), behind && asked.read(behind, halved, date)];
    // The edge of an outline is softer in the tile over it, so it may reach over the side of this one.
    if (own === NOTHING && (over === undefined || over === NOTHING)) return [];
    const shown = drawn(said, own);
    if (!shown) return [{ tile, ...heldOver(tile, says, heldOf) }];
    const mixed = behind && drawn(behind, over);
    return [{ tile, shown, ...(mixed && { behind: mixed }) }];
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

/** What is held of the coarser tiles over a tile, the finest of them first. */
function heldOver(
  tile: Tile,
  says: Says,
  heldOf: (said: Said) => Shown | undefined,
): Pick<TileSeen, 'shown' | 'over'> {
  for (let over = quarterOf(tile); over; over = quarterOf(over)) {
    const shown = heldOf(says.look(over));
    if (!shown) continue;
    // What says that this is true may not go out while the picture stands, just as what is drawn.
    says.ask(over);
    return { shown, over };
  }
  return {};
}

/** The pages of tiles that a picture asks for: those that are held, and those that are not. */
class Asked {
  readonly held = new Set<PageName>();
  readonly #known: Known;
  readonly #needs = new Map<PageName, number>();

  constructor(known: Known) {
    this.#known = known;
  }

  isHeld(page: PageName): boolean {
    return this.#known.isHeld(page);
  }

  /** What a tile shows at a date. Every page that this is read from is asked for. */
  read(said: Said, halved: number, date: ExactDate): Shown | undefined {
    return shownIn(said, halved, date, (link) => {
      const { page, bytes } = link;
      if (this.isHeld(page)) this.held.add(page);
      else this.#needs.set(page, bytes);
      return onlyGrid(link);
    });
  }

  /** Whether all that something is read from is held. */
  isReady(shown: Shown): boolean {
    for (const page of pagesOf(shown)) if (!this.isHeld(page)) return false;
    return true;
  }

  needs(): Need[] {
    return Array.from(this.#needs, ([tile, bytes]) => ({ tile, bytes }));
  }
}
