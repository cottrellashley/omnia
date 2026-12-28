import { NO_PLATE } from '../../../contract/places.ts';
import { FACES } from '../../../contract/tiles.ts';
import { airRound, numberOfLook } from '../../../kit/looks/looks.ts';
import { boxRound, type Sight } from '../../plan/eye.ts';
import type {
  AxesSeen,
  Ball,
  Globe,
  Grid,
  LayerSeen,
  LookSeen,
  Plan,
  Shown,
  Spot,
  TiledLayer,
  TileSeen,
} from '../../plan/plan.ts';
import type { GridsHeld } from './grids.ts';

/*
 * Turns the balls and the globes of a plan into the numbers that `balls.wgsl` draws from. Each is laid out here as that
 * shader reads it. All of it is written anew for every picture, into room that was made once.
 */

/** Rows of numbers for the chip. So many fit in, each of so many words of 4 bytes. */
class Rows {
  /** How many are written. */
  count = 0;
  readonly bytes: number;
  readonly #most: number;
  readonly #each: number;
  readonly #whole: Uint32Array<ArrayBuffer>;
  readonly #broken: Float32Array<ArrayBuffer>;

  constructor(most: number, each: number) {
    this.#most = most;
    this.#each = each;
    this.#whole = new Uint32Array(most * each);
    this.#broken = new Float32Array(this.#whole.buffer);
    this.bytes = this.#whole.byteLength;
  }

  /** Makes room for some more rows, all of them 0. Gives the first word of them, or nothing when they do not fit. */
  add(more = 1): number | undefined {
    if (this.count + more > this.#most) return undefined;
    const at = this.count * this.#each;
    this.count += more;
    this.#whole.fill(0, at, this.count * this.#each);
    return at;
  }

  whole(at: number, ...numbers: readonly number[]): void {
    this.#whole.set(numbers, at);
  }

  broken(at: number, ...numbers: readonly number[]): void {
    this.#broken.set(numbers, at);
  }

  /** Three axes, each in the first three of four words, as a shader lays out a table of three columns. */
  axes(at: number, axes: AxesSeen): void {
    for (const [which, axis] of axes.entries()) this.#broken.set(axis, at + 4 * which);
  }

  /** All that is written. */
  get written(): Uint32Array<ArrayBuffer> {
    return this.#whole.subarray(0, this.count * this.#each);
  }
}

/** What stands in the place of a grid where there is none, as in the shader. */
const [NOTHING, WHOLE, NOT_HELD, FIRST_SLOT] = [0, 1, 2, 3] as const;

/** Beside the tiles that show an outline, its coarse look may still reach a little further: two of its pixels, in radians. */
const SOFT_EDGE = Math.PI / 64;
/** What a circle is made larger by, so that a rounding never cuts anything off. */
const SPARE = 1 / 1024;
/** Stands for a circle that holds the whole globe. No cosine is less than this. */
const EVERYWHERE = -2;

/** One layer of a map, or what one plate carries in it: from its tiles, as a coarse look, or as both. */
interface Sheet {
  /** Its layer, counted from the lowest. */
  readonly layer: number;
  readonly seen: LayerSeen;
  readonly tiled?: TiledLayer;
  readonly coarse?: LookSeen;
}

/** The numbers of the balls of one picture. */
export class BallNumbers {
  readonly balls = new Rows(256, 32);
  readonly carriers = new Rows(1024, 20);
  readonly sheets = new Rows(2048, 52);
  readonly tiles = new Rows(4096, 7);
  readonly table = new Rows(32_768, 1);
  /** Whether something was left out, because there was no room for it. */
  isCut = false;
  #held: GridsHeld = { tile: () => undefined, look: () => undefined };

  /** Writes the balls of a plan in the place of those of the last one. */
  take(plan: Plan, sight: Sight, held: GridsHeld): void {
    this.#held = held;
    this.isCut = false;
    for (const rows of [this.balls, this.carriers, this.sheets, this.tiles, this.table]) rows.count = 0;
    for (const [at, { thing, drawn, ball, at: middle, radius, strength }] of plan.things.entries()) {
      const box = ball && boxRound(middle, radius, sight);
      if (!box) continue;
      const globe = drawn === 'globe' ? plan.globes.find(({ of }) => of === thing) : undefined;
      const row = this.balls.add();
      if (row === undefined) {
        this.isCut = true;
        return;
      }
      const { look, from, axes } = ball;
      const [layers, sheets] = sheetsOn(ball, globe);
      const first = this.carriers.count;
      const tiled = globe?.gone ?? 0;
      for (const carried of sheets) this.#carrier(carried, tiled);
      const [right, up, nearer] = middle;
      this.balls.axes(row, axes);
      this.balls.broken(row + 12, right, up, nearer, radius);
      this.balls.broken(row + 16, right * right + up * up + (nearer - radius) * (nearer + radius));
      this.balls.whole(row + 17, at + 1, numberOfLook(look), numberOfLook(from?.look ?? look));
      this.balls.broken(row + 20, from?.gone ?? 1, tiled);
      this.balls.whole(row + 22, first, this.carriers.count - first);
      this.balls.broken(row + 24, ...box);
      this.balls.whole(row + 28, layers);
      this.balls.broken(row + 29, strength, cloudsOver(ball, radius));
    }
  }

  /** What one plate carries, or what lies on none. */
  #carrier(sheets: readonly Sheet[], tiled: number): void {
    const [row, first] = [this.carriers.add(), this.sheets.count];
    const axes = sheets[0]?.seen.axes;
    if (row === undefined || axes === undefined) {
      this.isCut = true;
      return;
    }
    const corners: Spot[] = [];
    for (const sheet of sheets) this.#sheet(sheet, tiled, corners);
    this.carriers.axes(row, axes);
    this.carriers.broken(row + 12, ...circleRound(corners, axes, tiled < 1 ? SOFT_EDGE + SPARE : SPARE));
    this.carriers.whole(row + 16, first, this.sheets.count - first);
  }

  #sheet({ layer, seen, tiled, coarse }: Sheet, gone: number, corners: Spot[]): void {
    const row = this.sheets.add();
    if (row === undefined) {
      this.isCut = true;
      return;
    }
    this.sheets.whole(row, layer, numberOfLook(seen.look), tiled?.level ?? 0);
    this.sheets.broken(row + 3, tiled?.counts ?? 1);
    for (const face of FACES.keys()) {
      if (tiled) this.#window(row + 4 + 4 * face, tiled, face, corners);
      const shown = coarse?.faces[face];
      if (!shown || (shown.now === 'nothing' && !shown.next)) continue;
      if (gone < 1 && !tiled) corners.push(...cornersOf(face, 0, 0, 1, 1, 1));
      const { now, next } = shown;
      this.sheets.whole(row + 28 + 4 * face, this.#look(now), next ? this.#look(next.grid) : NOTHING);
      this.sheets.broken(row + 30 + 4 * face, next?.gone ?? 0);
    }
  }

  /** The tiles of one face: a table with a place for each of them, from the first one to the last one both ways. */
  #window(row: number, { level, tiles }: TiledLayer, face: number, corners: Spot[]): void {
    let [left, bottom, right, top] = [Infinity, Infinity, -1, -1];
    for (const { tile } of tiles) {
      if (tile.face !== face) continue;
      [left, bottom] = [Math.min(left, tile.x), Math.min(bottom, tile.y)];
      [right, top] = [Math.max(right, tile.x), Math.max(top, tile.y)];
    }
    if (right < 0) return;
    const [across, up] = [right - left + 1, top - bottom + 1];
    const first = this.table.add(across * up);
    if (first === undefined) {
      this.isCut = true;
      return;
    }
    this.sheets.whole(row, first, left, bottom, across + up * 2 ** 16);
    corners.push(...cornersOf(face, left, bottom, right + 1, top + 1, 2 ** level));
    for (const seen of tiles) {
      const { x, y } = seen.tile;
      if (seen.tile.face !== face) continue;
      const at = this.#tile(seen);
      if (at !== undefined) this.table.whole(first + (y - bottom) * across + x - left, at + 1);
    }
  }

  /** What one tile shows. Gives its place in the list. */
  #tile({ tile, shown, over, behind }: TileSeen): number | undefined {
    const at = this.tiles.count;
    const row = this.tiles.add();
    if (row === undefined) {
      this.isCut = true;
      return undefined;
    }
    this.#shown(row, shown);
    this.tiles.whole(row + 3, over ? tile.level - over.level : 0);
    this.#shown(row + 4, behind);
    return at;
  }

  #shown(row: number, shown: Shown | undefined): void {
    const [now, next] = [
      shown ? this.#grid(shown.now) : NOT_HELD,
      shown?.next ? this.#grid(shown.next.grid) : NOTHING,
    ];
    // Half of a blend would show the ground of another date.
    const isHeld = now !== NOT_HELD && next !== NOT_HELD;
    this.tiles.whole(row, isHeld ? now : NOT_HELD, isHeld ? next : NOTHING);
    this.tiles.broken(row + 2, isHeld ? (shown?.next?.gone ?? 0) : 0);
  }

  #grid(grid: Grid): number {
    if (typeof grid === 'string') return grid === 'whole' ? WHOLE : NOTHING;
    const slot = this.#held.tile(grid.page);
    return slot === undefined ? NOT_HELD : FIRST_SLOT + slot;
  }

  #look(grid: Grid): number {
    if (typeof grid === 'string') return grid === 'whole' ? WHOLE : NOTHING;
    const slot = this.#held.look(grid.page, grid.grid);
    return slot === undefined ? NOTHING : FIRST_SLOT + slot;
  }
}

/** Clouds clear away while the view goes nearer, because the ground is what it goes to: between these widths, in radii. */
const [CLEAR, CLOUDY] = [0.35, 1.4] as const;

/** How cloudy the sky over a ball is in a picture. */
function cloudsOver({ look, from }: Ball, radius: number): number {
  const air = airRound(look, from);
  const far = Math.min(1, Math.max(0, (1 / radius - CLEAR) / (CLOUDY - CLEAR)));
  return (air?.clouds ?? 0) * far * far * (3 - 2 * far);
}

/** How many layers lie on a ball, and all their sheets by what carries them. */
function sheetsOn(ball: Ball, globe: Globe | undefined): [layers: number, carried: Iterable<Sheet[]>] {
  const tiled = globe?.layers ?? [];
  const layers = inOneOrder(ball.layers.map(layerOf), tiled.map(layerOf));
  const sheets = new Map<string, Sheet>();
  for (const seen of tiled)
    sheets.set(sheetOf(seen), { layer: layers.indexOf(layerOf(seen)), seen, tiled: seen });
  for (const seen of ball.layers) {
    const [name, layer] = [sheetOf(seen), layers.indexOf(layerOf(seen))];
    sheets.set(name, { layer, seen, ...sheets.get(name), coarse: seen });
  }
  const carried = new Map<string, Sheet[]>();
  for (const sheet of sheets.values()) {
    const { plate = NO_PLATE } = sheet.seen;
    const others = carried.get(plate);
    if (others) others.push(sheet);
    else carried.set(plate, [sheet]);
  }
  return [layers.length, carried.values()];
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
