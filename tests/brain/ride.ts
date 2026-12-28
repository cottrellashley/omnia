import { tileOver } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { type Direction, directionIn, type Tile } from '../../contract/tiles.ts';
import { nextTiles, type Wanted } from '../../engine/brain/order.ts';
import { type Asked, Gauge } from '../../engine/load/gauge.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { HomeLine } from '../home-line.ts';
import { levelFor, tilesSeen } from '../oracles/tiles.ts';
import { above } from '../sights.ts';

/** The radius of a globe as large as the Earth, in metres, and the size of a picture of it. */
const RADIUS = 6.371e6;
const { widthPixels, heightPixels } = limits.time.chip;

/** From the whole globe to the finest tiles, in metres. */
export const [WIDEST, CLOSEST] = [1.4e7, 54];

/** What a picture shows that is so many metres high: its tiles, nearest to the middle first. */
export type Look = (width: number) => readonly Tile[];

/** Looks at one place, from straight above when it is far away and at the fixed tilt close in. */
export function lookAt(place: Pair): Look {
  const known = new Map<number, readonly Tile[]>();
  return (width) => {
    // A zoom of one power of ten a second goes this far from one picture to the next.
    const step = Math.round(60 * Math.log10(Math.min(WIDEST, Math.max(CLOSEST, width))));
    const tiles = known.get(step) ?? tilesIn(place, 10 ** (step / 60));
    known.set(step, tiles);
    return tiles;
  };
}

function tilesIn(place: Pair, width: number): Tile[] {
  // The eye turns between 2,000 km and 100 km, as the design has it for the Earth.
  const turned = Math.min(1, Math.max(0, Math.log(2e6 / width) / Math.log(20)));
  const lean = 45 * turned * turned * (3 - 2 * turned);
  const high = width / 2 / RADIUS;
  const sight = above(place, (high * widthPixels) / heightPixels, high, lean);
  const [right, up] = sight.eye;
  const middle = (sight.edges.top + sight.edges.bottom) / 2;
  const along = (way: Direction, point: Direction) => {
    return way[0] * point[0] + way[1] * point[1] + way[2] * point[2];
  };
  const fromMiddle = (tile: Tile) => {
    const point = directionIn(tile, 0.5, 0.5);
    return Math.hypot(along(right, point), along(up, point) - middle);
  };
  return tilesSeen(sight, levelFor(RADIUS, width / heightPixels))
    .map((tile) => ({ tile, far: fromMiddle(tile) }))
    .sort((one, other) => one.far - other.far)
    .map(({ tile }) => tile);
}

export interface Ride {
  readonly look: Look;
  /** The width at the start, in metres. */
  readonly from: number;
  /** For how many ms the width changes by how many powers of ten a second, one leg after another. */
  readonly legs: readonly { readonly ms: number; readonly speed: number }[];
  /** Whether the first picture is here at the start, with all the coarser tiles over it. If not, nothing is. */
  readonly settled: boolean;
  /** The bytes of a tile, all layers together. */
  readonly tileBytes: number;
  readonly line: HomeLine<string>;
}

/** The bytes of a page of the directory, which names 16 tiles with four layers each. */
const DIRECTORY_BYTES = 2_100;

/** From the last byte of a page to the first picture that can show it, in ms. */
const UNPACKING = limits.trials.unpacking.atMostMs;

/** After how many pictures the order is made anew. */
const ANEW = 3;

/**
 * Loads tiles over a line while the view moves, by the rules of D-0066 and D-0067. It gives for each picture, of 60 a
 * second, how many levels its worst place lies behind. A picture with none behind is sharp, and with up to two it is
 * still true.
 */
export function ride({ look, from, legs, settled, tileBytes, line }: Ride): number[] {
  const gauge = new Gauge();
  const underWay = new Map<string, Asked>();
  const asked = new Set<string>();
  const here = new Set<string>();
  let now = 0;
  if (settled) {
    const tiles = look(from).flatMap((tile) => {
      return Array.from({ length: tile.level + 1 }, (_, levels) => coarser(tile, levels));
    });
    for (const page of tiles.flatMap((tile) => [nameOf(tile), directoryOf(tile)])) {
      asked.add(page);
      here.add(page);
    }
  }
  const ask = (page: string, bytes: number) => {
    if (asked.has(page)) return;
    asked.add(page);
    underWay.set(page, gauge.ask(bytes, now));
    line.ask(page, bytes);
  };
  /** The pages that are whole after 1 ms more. The gauge learns from each. */
  const come = () => {
    const pages = line.step();
    for (const page of pages) {
      const known = underWay.get(page);
      if (known) gauge.came(known, now + 1);
      underWay.delete(page);
    }
    return pages;
  };
  /** A tile waits while its page of the directory is on its way, and is asked for when the order is made anew. */
  const isComing = (tile: Tile) => {
    const directory = directoryOf(tile);
    return asked.has(nameOf(tile)) || (asked.has(directory) && !here.has(directory));
  };
  const behind = (tile: Tile) => {
    let levels = 0;
    while (levels <= tile.level && !here.has(nameOf(coarser(tile, levels)))) levels += 1;
    return levels;
  };

  const perMs = 1000 * limits.line.travelling.perSecondMB;
  const unpacking: { page: string; at: number }[] = [];
  const pictures: number[] = [];
  let [width, allowed] = [from, 0];
  let order: Generator<Wanted<Tile>, void> | undefined;
  for (const { ms, speed } of legs) {
    order = undefined;
    for (const end = now + ms; now < end; now += 1) {
      for (const page of come()) unpacking.push({ page, at: now + UNPACKING });
      while (unpacking[0] && unpacking[0].at <= now) {
        const { page } = unpacking[0];
        unpacking.shift();
        here.add(page);
        if (page.startsWith('directory')) order = undefined;
      }
      if (now >= (1000 * pictures.length) / 60) {
        if (pictures.length % ANEW === 0) order = undefined;
        pictures.push(Math.max(...look(width).map(behind)));
      }
      const widthAfter = (by: number) => width * 10 ** ((speed * by) / 1000);
      const wait = gauge.wait + UNPACKING;
      order ??= nextTiles(
        { after: (by) => look(widthAfter(wait + by)), wider: (times) => look(width * times) },
        isComing,
      );
      // At rest the whole line is used. While the view moves, a share of it is, and no more than a tenth of a second is saved up.
      allowed = speed === 0 ? Number.POSITIVE_INFINITY : Math.min(100 * perMs, allowed + perMs);
      while (gauge.mayAsk && allowed > 0) {
        const { value } = order.next();
        if (!value) break;
        const before = line.underWay;
        ask(directoryOf(value.tile), DIRECTORY_BYTES);
        if (here.has(directoryOf(value.tile))) {
          ask(nameOf(value.tile), tileBytes);
          // With it comes the page that names its quarters.
          ask(directoryOf(coarser(value.tile, -1)), DIRECTORY_BYTES);
        }
        allowed -= line.underWay - before;
      }
      width = widthAfter(1);
    }
  }
  return pictures;
}

/** The tile so many levels coarser that a tile lies in, or else the coarsest. */
export function coarser({ face, level, x, y }: Tile, levels: number): Tile {
  const up = Math.min(levels, level);
  return { face, level: level - up, x: Math.floor(x / 2 ** up), y: Math.floor(y / 2 ** up) };
}

export function nameOf({ face, level, x, y }: Tile): string {
  return `tile ${face} ${level} ${x} ${y}`;
}

function directoryOf(tile: Tile): string {
  return `directory ${nameOf(tileOver(tile))}`;
}
