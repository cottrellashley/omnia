import type { PageName } from '../../../contract/pages.ts';
import { reachedBy } from '../../../contract/pictures.ts';
import { NO_PLATE } from '../../../contract/places.ts';
import { FACES } from '../../../contract/tiles.ts';
import { airRound, hillsOf, isLiving, numberOfLook, showsClimate } from '../../../kit/looks/looks.ts';
import { steeperAt } from '../../../kit/looks/relief.ts';
import { skyAt } from '../../../kit/looks/sky.ts';
import { warmthOf } from '../../../kit/looks/warmth.ts';
import { LAID } from '../../../kit/shaders/pieces.ts';
import { numbersOfDate } from '../../plan/dated.ts';
import { type Box, boxRound, type Sight } from '../../plan/eye.ts';
import { heldByCover, isCoverLate, showsThrough, tonedIn } from '../../plan/land.ts';
import { fillsPicture, isNear, type MiddleOn, middleOn, onTiles } from '../../plan/near.ts';
import type {
  AxesSeen,
  Ball,
  ClimateSeen,
  Globe,
  Grid,
  LayerSeen,
  LookSeen,
  Plan,
  Shown,
  Spot,
  ThingSeen,
  TiledLayer,
  TileSeen,
} from '../../plan/plan.ts';
import { pressedOf } from '../../plan/pressed.ts';
import { Rows } from '../../plan/rows.ts';
import { type Told, toldOf } from '../../plan/waiting.ts';
import type { GridsHeld } from './grids.ts';
import { putSettlements } from './settlements.ts';

/*
 * Turns the balls and the globes of a plan into the numbers that `balls.wgsl` draws from. Each is laid out here as that
 * shader reads it. All of it is written anew for every picture, into room that was made once.
 */

/** What stands in the place of a grid where there is none, as in the shader. */
const [NOTHING, WHOLE, FIRST_SLOT] = [0, 1, 2] as const;
/** What the share that a piece has gone over begins at where each spot goes by itself, and where only the shores do. */
const [BY_SPOT, SHORES_ALONE] = [1, 3] as const;

/** The words of 4 bytes that say of a tile how much of it may be drawn, and of how many parts there is room for each. */
const [PART, PARTS] = [4, 4] as const;

/** How much of the ground of a ball may be drawn, as the shader has it. */
const TOLD: Readonly<Record<Told, number>> = { all: 0, 'what its tiles tell': 1, nothing: 2 };

/** Beside the tiles that show an outline, its coarse look may still reach a little further: two of its pixels, in radians. */
const SOFT_EDGE = Math.PI / 64;
/** What a circle is made larger by, so that a rounding never cuts anything off. */
const SPARE = 1 / 1024;
/** Stands for a circle that holds the whole globe. No cosine is less than this. */
const EVERYWHERE = -2;

/** Where the grid of a tile stands in the pool of its sort, by its page. */
type SlotOf = (page: PageName) => number | undefined;

/** What the tiles of a sheet are read from. */
interface Grids {
  readonly slotOf: SlotOf;
  /** Whether the ball has coarse looks, so that they can count for what no tile tells. */
  readonly hasLooks: boolean;
}

/** So many balls are drawn at once. */
const BALLS = 256;

/** A ball in the picture, with its place among the things of the plan and the box round it. */
interface InPicture {
  readonly at: number;
  readonly seen: ThingSeen;
  readonly ball: Ball;
  readonly box: Box;
}

/** What carries sheets of a ball: its row, and where the middle of the picture lies on it, where the eye is near. */
interface Carrier {
  readonly at: number;
  readonly middle?: MiddleOn;
}

/** What all sheets of one ball have in common. */
interface Ground {
  readonly at: Spot;
  readonly radius: number;
  readonly isNear: boolean;
  /** How far the crossing has gone from its coarse looks to its tiles. */
  readonly tiled: number;
  readonly hasLooks: boolean;
  /** What carries something on it, by the name of the plate. */
  readonly carriers: Map<string, Carrier>;
}

/** One layer of a map, or what one plate carries in it: from its tiles, as a coarse look, or as both. */
interface Sheet {
  readonly seen: LayerSeen;
  readonly tiled?: TiledLayer;
  readonly coarse?: LookSeen;
}

/** The numbers of the balls of one picture. Those that the eye is near to come last, and at the very end the covered ones. */
export class BallNumbers {
  readonly balls = new Rows(BALLS, 68);
  readonly layers = new Rows(4096, 2);
  readonly sheets = new Rows(2048, 80);
  readonly carriers = new Rows(1024, 20);
  readonly tiles = new Rows(4096, 1 + PARTS * PART);
  readonly table = new Rows(32_768, 1);
  /** How many of the balls the eye is near to, so that their places are counted from the middle of the picture. */
  near = 0;
  /** How many of those fill the whole picture and have ground close by on them, which hides them where it lies. */
  covered = 0;
  /** Whether one of them has a picture of its ground, or a coarse one. */
  isPictured = false;
  /** The rows of the balls that show through what covers their ground: while that rises or is late, and along its rim. */
  readonly through: number[] = [];
  /** The rows of the balls whose ground still has their colours. */
  readonly toning: number[] = [];
  /** Whether something was left out, because there was no room for it. */
  isCut = false;
  /** Whether there are clouds in the picture. */
  isCloudy = false;
  #held: GridsHeld = {
    tile: () => undefined,
    picture: () => undefined,
    look: () => undefined,
    climate: () => undefined,
  };

  /** Writes the balls of a plan in the place of those of the last one. Of all clouds only a share is shown, from 0 to 1. */
  take(plan: Plan, sight: Sight, held: GridsHeld, clouds: number, reliefUnder = false): void {
    this.#held = held;
    this.isCloudy = false;
    for (const rows of [this.balls, this.layers, this.sheets, this.carriers, this.tiles, this.table])
      rows.count = 0;
    this.through.length = 0;
    this.toning.length = 0;
    const inPicture = ballsIn(plan, sight);
    const drawn = inPicture.length > BALLS ? mostOf(inPicture, plan) : inPicture;
    this.isCut = drawn !== inPicture;
    const sky = skyAt(plan.date, plan.pace);
    const near = drawn.filter(({ seen }) => isNear(seen, sight));
    const covered = near.filter(({ seen }) => {
      return plan.lands.some((land) => land.on === seen.thing) && fillsPicture(seen, sight);
    });
    this.near = near.length;
    this.covered = covered.length;
    this.isPictured = false;
    const around = heldByCover(sight, LAID.reaches);
    const others = drawn.filter((one) => !near.includes(one));
    const rural: { row: number; area: NonNullable<Globe['countryside']> }[] = [];
    const places: { row: number; towns: NonNullable<Globe['settlements']> }[] = [];
    const inOrder = [...others, ...near.filter((one) => !covered.includes(one)), ...covered];
    for (const { at, seen, ball, box } of inOrder) {
      const { thing, at: middle, radius, strength } = seen;
      const globe = seen.drawn === 'globe' ? plan.globes.find(({ of }) => of === thing) : undefined;
      const count = this.balls.count;
      const row = this.balls.add() ?? 0;
      const { look, from, axes } = ball;
      const first = this.layers.count;
      const tiled = globe?.gone ?? 0;
      const told = toldOf(plan, seen);
      const ground = {
        at: middle,
        radius,
        isNear: isNear(seen, sight),
        tiled,
        hasLooks: told === 'all',
        carriers: new Map(),
      };
      const isUnderLate = (isCoverLate(plan) || reliefUnder) && plan.lands.some((land) => land.on === thing);
      if (ground.isNear && (isUnderLate || showsThrough(plan, around, thing))) this.through.push(count);
      if (ground.isNear && tonedIn(plan, thing) > 0) this.toning.push(count);
      let beneath = 0;
      for (const sheets of layersOn(ball, globe)) {
        this.#layer(sheets, ground);
        if (sheets[0]?.seen.isBeneath) beneath = this.layers.count - first;
      }
      const [right, up, nearer] = middle;
      this.balls.axes(row, axes);
      this.balls.broken(row + 12, right, up, nearer, radius);
      this.balls.broken(row + 16, right * right + up * up + (nearer - radius) * (nearer + radius));
      this.balls.whole(row + 17, at + 1, numberOfLook(look), numberOfLook(from?.look ?? look));
      this.balls.broken(row + 20, from?.gone ?? 1, tiled);
      this.balls.whole(row + 22, first, this.layers.count - first);
      this.balls.broken(row + 24, ...box);
      const cloudy = cloudsOver(ball, radius);
      if (cloudy > 0) this.isCloudy = true;
      const under = plan.lands.reduce(
        (most, land) => (land.on === thing ? Math.max(most, land.under) : most),
        0,
      );
      const coarse = this.#coarse(ball);
      const picture = this.#picture(ball, globe?.picture, ground);
      this.isPictured ||= picture > 0;
      this.balls.broken(row + 28, strength);
      this.balls.whole(row + 29, TOLD[told], picture);
      const steeper = steeperAt(plan.width, sight.drawn, hillsOf(look));
      const living = isLiving(look) ? 1 : 0;
      this.balls.broken(row + 31, steeper, under, living);
      this.balls.whole(row + 34, beneath);
      this.balls.broken(row + 35, (globe?.pictured ?? 1) * (globe?.picture?.come ?? 1));
      this.balls.broken(row + 36, ...sky.turned, ...sky.days, ...sky.strength, sky.mean, clouds * cloudy);
      this.balls.broken(row + 44, ...pressedOf(ball));
      this.balls.whole(row + 47, coarse);
      this.balls.broken(row + 48, ...numbersOfDate(globe?.dated));
      this.#climate(row + 60, ball.climate);
      this.balls.broken(row + 64, ball.light ? warmthOf(ball.light.kelvin) : 1);
      if (picture && globe?.countryside) rural.push({ row, area: globe.countryside });
      if (picture && globe?.settlements) places.push({ row, towns: globe.settlements });
    }
    // Use only spare table space after every map has its place.
    for (const { row, towns } of places) this.balls.whole(row + 65, putSettlements(this.table, towns));
    for (const { row, area } of rural) {
      const start = this.table.add(8 + area.cells.length);
      if (start === undefined) continue;
      this.balls.whole(row + 66, start + 1);
      this.table.broken(
        start,
        area.column,
        area.row,
        area.across,
        area.gone,
        area.strength,
        area.radius,
        Math.sqrt(area.cells.length / 2),
        0,
      );
      this.table.written.set(
        new Uint32Array(area.cells.buffer, area.cells.byteOffset, area.cells.length),
        start + 8,
      );
    }
  }

  /** The maps of the climate on a ball. While one of them does not stand on the chip, none is told. */
  #climate(row: number, seen: ClimateSeen | undefined): void {
    const [before, after] = [seen?.before, seen?.after].map((map) => {
      return map === undefined ? undefined : this.#held.climate(seen?.page as PageName, map);
    });
    const isHeld = before !== undefined && after !== undefined;
    this.balls.whole(row, before ?? 0, after ?? 0);
    this.balls.broken(row + 2, seen?.gone ?? 0, isHeld ? (seen?.come ?? 0) : 0);
  }

  /** All sheets of one layer. */
  #layer(sheets: readonly Sheet[], ground: Ground): void {
    const first = this.sheets.count;
    for (const sheet of sheets) this.#sheet(sheet, ground);
    if (this.sheets.count === first) return;
    const row = this.layers.add();
    if (row === undefined) this.isCut = true;
    else this.layers.whole(row, first, this.sheets.count - first);
  }

  /**
   * The slot of the coarse picture of a ball, counted from 1, and in the upper half of the word how far it has come in. Where
   * the ball has none this is 0.
   */
  #coarse({ coarse }: Ball): number {
    if (!coarse) return 0;
    const slot = this.#held.look(coarse.page, coarse.grid);
    return slot === undefined ? 0 : slot + 1 + Math.round(coarse.come * 0xffff) * 2 ** 16;
  }

  /**
   * The sheet with the picture of a ground, counted from 1, or 0 where there is none. It holds the tiles of that, and where
   * the land of its coarse picture lies. The ground itself carries it.
   */
  #picture({ axes, coarse }: Ball, tiled: TiledLayer | undefined, ground: Ground): number {
    if (!tiled && !coarse) return 0;
    const carrier = this.#carrier(tiled ?? { axes }, ground);
    const [at, row] = [this.sheets.count, this.sheets.add()];
    if (row === undefined || carrier === undefined) {
      this.isCut = true;
      return 0;
    }
    this.sheets.whole(row + 4, carrier.at, 0, tiled?.level ?? 0);
    const slotOf = (page: PageName) => this.#held.picture(page);
    for (const face of FACES.keys()) {
      if (tiled) this.#window(row, tiled, face, carrier, { slotOf, ...ground });
      if (coarse) this.sheets.whole(row + 32 + 4 * face, this.#look(coarse.land?.[face] ?? 'whole'));
    }
    return at + 1;
  }

  #sheet({ seen, tiled, coarse }: Sheet, ground: Ground): void {
    const carrier = this.#carrier(seen, ground);
    const row = this.sheets.add();
    if (row === undefined || carrier === undefined) {
      this.isCut = true;
      return;
    }
    this.sheets.whole(
      row + 4,
      carrier.at,
      numberOfLook(seen.look),
      tiled?.level ?? 0,
      Number(showsClimate(seen.look)),
    );
    const corners: Spot[] = [];
    // Without any tile in the picture, a coarse look may still be on its way out.
    const isCoarse = ground.tiled < 1 && !tiled?.tiles.length;
    const slotOf = (page: PageName) => this.#held.tile(page);
    for (const face of FACES.keys()) {
      if (tiled) corners.push(...this.#window(row, tiled, face, carrier, { slotOf, ...ground }));
      const shown = coarse?.faces[face];
      if (!shown || (shown.now === 'nothing' && !shown.next)) continue;
      if (isCoarse) corners.push(...cornersOf(face, 0, 0, 1, 1, 1));
      const { now, next } = shown;
      this.sheets.whole(row + 32 + 4 * face, this.#look(now), next ? this.#look(next.grid) : NOTHING);
      this.sheets.broken(row + 34 + 4 * face, next?.gone ?? 0);
    }
    // What shows nothing in this picture is not asked at any pixel.
    if (corners.length === 0) this.sheets.count -= 1;
    else
      this.sheets.broken(
        row,
        ...circleRound(corners, seen.axes, ground.tiled < 1 ? SOFT_EDGE + SPARE : SPARE),
      );
  }

  /** What carries a sheet: a plate, or the ground itself. */
  #carrier(
    { plate = NO_PLATE, axes }: Pick<LayerSeen, 'plate' | 'axes'>,
    ground: Ground,
  ): Carrier | undefined {
    const known = ground.carriers.get(plate);
    if (known) return known;
    const [at, row] = [this.carriers.count, this.carriers.add()];
    if (row === undefined) return undefined;
    this.carriers.axes(row, axes);
    const carrier = ground.isNear ? { at, middle: middleOn(axes, ground) } : { at };
    if (carrier.middle) {
      this.carriers.broken(row + 12, ...carrier.middle.way);
      this.carriers.broken(row + 16, ...carrier.middle.further);
    }
    ground.carriers.set(plate, carrier);
    return carrier;
  }

  /**
   * The tiles of one face of a sheet: a table with a place for each of them, from the first one to the last one both ways.
   * Gives the corners of all that the table holds.
   */
  #window(
    sheet: number,
    { level, counts, tiles }: TiledLayer,
    face: number,
    { middle }: Carrier,
    grids: Grids,
  ): readonly Spot[] {
    let [left, bottom, right, top] = [Infinity, Infinity, -1, -1];
    for (const { tile } of tiles) {
      if (tile.face !== face) continue;
      [left, bottom] = [Math.min(left, tile.x), Math.min(bottom, tile.y)];
      [right, top] = [Math.max(right, tile.x), Math.max(top, tile.y)];
    }
    if (right < 0) return [];
    const [across, up] = [right - left + 1, top - bottom + 1];
    const first = this.table.add(across * up);
    if (first === undefined) {
      this.isCut = true;
      return [];
    }
    this.sheets.whole(sheet + 8 + 4 * face, first, left, bottom, across + up * 2 ** 16);
    if (middle) {
      const { pixel, share } = onTiles(middle, { face, level, x: left, y: bottom });
      this.sheets.whole(sheet + 56 + 4 * face, ...pixel);
      this.sheets.broken(sheet + 58 + 4 * face, ...share);
    }
    for (const seen of tiles) {
      const { x, y } = seen.tile;
      if (seen.tile.face !== face) continue;
      const at = this.#tile(partsOf(seen, counts), grids);
      if (at !== undefined) this.table.whole(first + (y - bottom) * across + x - left, at + 1);
    }
    return cornersOf(face, left, bottom, right + 1, top + 1, 2 ** level);
  }

  /**
   * What one tile is drawn from. Gives its place in the list. A part whose grid does not stand on the chip leaves its share
   * to the others. What no part counts for is left to the coarse look, and without one it is not here yet.
   */
  #tile(parts: readonly Part[], { slotOf, hasLooks }: Grids): number | undefined {
    const at = this.tiles.count;
    const row = this.tiles.add();
    if (row === undefined) {
      this.isCut = true;
      return undefined;
    }
    const held = parts.flatMap(({ shown, coarser, counts }) => {
      const now = numberOfGrid(shown.now, slotOf);
      const next = shown.next ? numberOfGrid(shown.next.grid, slotOf) : NOTHING;
      // Half of a blend would show the ground of another date.
      if (now === undefined || next === undefined) return [];
      const { gone = 0, bySpot } = shown.next ?? {};
      return [
        {
          grids: now + next * 2 ** 16,
          gone: bySpot ? (bySpot.shoresAlone ? SHORES_ALONE : BY_SPOT) + reachedBy(gone) / 255 : gone,
          coarser: coarser + (bySpot?.coarser ?? 0) * 2 ** 16,
          counts,
        },
      ];
    });
    const [all, here] = [sumOf(parts), sumOf(held)];
    this.tiles.broken(row, hasLooks ? 1 : here > 0 ? all : 0);
    for (const [part, { grids, gone, coarser, counts }] of held.slice(0, PARTS).entries()) {
      const first = row + 1 + part * PART;
      this.tiles.whole(first, grids, coarser);
      this.tiles.broken(first + 2, gone, (counts / here) * (hasLooks ? all : 1));
    }
    return at;
  }

  #look(grid: Grid): number {
    if (typeof grid === 'string') return grid === 'whole' ? WHOLE : NOTHING;
    const slot = this.#held.look(grid.page, grid.grid);
    return slot === undefined ? NOTHING : FIRST_SLOT + slot;
  }
}

function numberOfGrid(grid: Grid, slotOf: SlotOf): number | undefined {
  if (typeof grid === 'string') return grid === 'whole' ? WHOLE : NOTHING;
  const slot = slotOf(grid.page);
  return slot === undefined ? undefined : FIRST_SLOT + slot;
}

/** One of the things that a tile is drawn from. Its grids are so many levels coarser than the tile. */
interface Part {
  readonly shown: Shown;
  readonly coarser: number;
  readonly counts: number;
}

/** What a tile is drawn from, side by side: for now, or for good. Each part counts for something. */
function partsOf({ tile, shown, over, behind, meanwhile }: TileSeen, counts: number): readonly Part[] {
  if (meanwhile) return meanwhile.map(({ of, ...part }) => ({ ...part, coarser: tile.level - of.level }));
  if (!shown) return [];
  const own = { shown, coarser: over ? tile.level - over.level : 0, counts: behind ? counts : 1 };
  return behind ? [own, { shown: behind, coarser: 1, counts: 1 - counts }].filter(countsAtAll) : [own];
}

function countsAtAll({ counts }: Part): boolean {
  return counts > 0;
}

function sumOf(parts: readonly { readonly counts: number }[]): number {
  return parts.reduce((sum, { counts }) => sum + counts, 0);
}

/** Clouds clear away while the view goes nearer, because the ground is what it goes to: between these widths, in radii. */
const [CLEAR, CLOUDY] = [0.35, 1.4] as const;

/** How cloudy the sky over a ball is in a picture. */
function cloudsOver({ look, from }: Ball, radius: number): number {
  const air = airRound(look, from);
  const far = Math.min(1, Math.max(0, (1 / radius - CLEAR) / (CLOUDY - CLEAR)));
  return (air?.clouds ?? 0) * far * far * (3 - 2 * far);
}

/** The balls that lie in the picture, in the order of the plan. */
function ballsIn({ things }: Plan, sight: Sight): readonly InPicture[] {
  return things.flatMap((seen, at) => {
    const box = seen.ball && boxRound(seen.at, seen.radius, sight);
    return seen.ball && box ? [{ at, seen, ball: seen.ball, box }] : [];
  });
}

/** What is drawn where there is no room for every ball: what the picture is about, and then the largest. */
function mostOf(balls: readonly InPicture[], { chosen }: Plan): readonly InPicture[] {
  const about = chosen.about ?? chosen.thing;
  const size = ({ seen }: InPicture) => (seen.thing === about ? Infinity : seen.radius);
  const smallest = [...balls].sort((one, other) => size(one) - size(other)).slice(0, balls.length - BALLS);
  const isLeftOut = new Set(smallest);
  return balls.filter((one) => !isLeftOut.has(one));
}

/** The sheets of each layer on a ball, from the lowest up. */
function layersOn(ball: Ball, globe: Globe | undefined): readonly Sheet[][] {
  const tiled = globe?.layers ?? [];
  const sheets = new Map<string, Sheet>();
  for (const seen of tiled) sheets.set(sheetOf(seen), { seen, tiled: seen });
  for (const seen of ball.layers) {
    const name = sheetOf(seen);
    sheets.set(name, { seen, ...sheets.get(name), coarse: seen });
  }
  const names = inOneOrder(ball.layers.map(layerOf), tiled.map(layerOf));
  const layers = new Map(names.map((name): [string, Sheet[]] => [name, []]));
  for (const sheet of sheets.values()) layers.get(layerOf(sheet.seen))?.push(sheet);
  return [...layers.values()];
}

/** The name of the layer that a sheet belongs to, and that of the sheet itself. No name holds a line break. */
function layerOf({ map, layer }: LayerSeen): string {
  return `${map}\n${layer}`;
}

function sheetOf(seen: LayerSeen): string {
  return `${layerOf(seen)}\n${seen.plate ?? NO_PLATE}`;
}

/** Two lists that keep to one order, as one list. Either may lack some of what the other has. */
function inOneOrder(one: readonly string[], other: readonly string[]): string[] {
  const all = [...new Set(one)];
  let last = -1;
  for (const name of new Set(other)) {
    const at = all.indexOf(name);
    if (at < 0) all.splice(last + 1, 0, name);
    last = at < 0 ? last + 1 : at;
  }
  return all;
}

/** The corners of a piece of a face, along the axes that its tiles are cut along. A whole face is `of` steps across. */
function cornersOf(
  face: number,
  left: number,
  bottom: number,
  right: number,
  top: number,
  of: number,
): Spot[] {
  const { middle, right: aside, up } = FACES[face] as (typeof FACES)[number];
  const onFace = (step: number) => Math.tan((step / of - 0.5) * (Math.PI / 2));
  return [left, right].flatMap((x) => {
    return [bottom, top].map((y): Spot => {
      const [u, v] = [onFace(x), onFace(y)];
      const length = Math.hypot(1, u, v);
      const along = (axis: 0 | 1 | 2) => (middle[axis] + u * aside[axis] + v * up[axis]) / length;
      return [along(0), along(1), along(2)];
    });
  });
}

/** A circle that holds some corners, and so all that lies between them: the way to its middle, and the cosine of its reach. */
function circleRound(corners: readonly Spot[], axes: AxesSeen, spare: number): [...Spot, number] {
  const sum = [0, 1, 2].map((axis) => corners.reduce((sum, corner) => sum + (corner[axis] ?? 0), 0));
  const [x = 0, y = 0, z = 0] = sum;
  const length = Math.hypot(x, y, z);
  const least = Math.min(
    ...corners.map((corner) => (corner[0] * x + corner[1] * y + corner[2] * z) / length),
  );
  const reach = Math.acos(Math.min(1, least)) + spare;
  // A circle that reaches round half of the globe no longer holds what lies between its corners.
  if (!(reach < 1.5)) return [0, 0, 0, EVERYWHERE];
  const along = (seen: 0 | 1 | 2) => (axes[0][seen] * x + axes[1][seen] * y + axes[2][seen] * z) / length;
  return [along(0), along(1), along(2), Math.cos(reach)];
}
