import { type PageAddress, tileOver } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { type Direction, directionIn, type Tile } from '../../contract/tiles.ts';
import { TILT, tiltingOf } from '../../contract/tilt.ts';
import { type Ahead, nextTiles, type Picture } from '../../engine/brain/order.ts';
import { keyOf, type Told, type Wanted } from '../../engine/load/fetching.ts';
import { Loader } from '../../engine/load/loader.ts';
import type { Stop } from '../../engine/plan/plan.ts';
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
  // The eye leans back between the two widths that follow from the radius, as decision note D-0101 has it.
  const { from, to } = tiltingOf(RADIUS);
  const turned = Math.min(1, Math.max(0, Math.log(from / width) / Math.log(from / to)));
  const lean = TILT * turned * turned * (3 - 2 * turned);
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

/** The pictures that lie ahead, each as the tiles that it shows at its own level, nearest to its middle first. */
export interface Shows<T extends Tile> {
  after(ms: number): readonly T[];
  wider(times: number): readonly T[];
}

/** The same, as the order of loading asks for them. */
export function aheadFrom<T extends Tile>({ after, wider }: Shows<T>): Ahead<T> {
  const pictureOf = (tiles: readonly T[]): Picture<T> => {
    const level = tiles[0]?.level ?? 0;
    return {
      level,
      at(coarse) {
        const over = tiles.map((tile) => ({ ...tile, ...coarser(tile, level - coarse) }));
        return [...new Map(over.map((tile) => [JSON.stringify(tile), tile])).values()];
      },
    };
  };
  return { after: (ms) => pictureOf(after(ms)), wider: (times) => pictureOf(wider(times)) };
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
  readonly line: HomeLine<number>;
  /** Which tiles count, of the picture that is so wide. As a rule all that it shows do. */
  readonly counted?: Look;
}

/** The bytes of a page of the directory, which names 16 tiles with four layers each. */
const DIRECTORY_BYTES = 2_100;

/** From the last byte of a page until it is unpacked, in ms. */
const UNPACKING = limits.trials.unpacking.atMostMs;

/** The bytes of a tile once it is unpacked: 256 x 256 pixels of 4 bytes. */
const UNPACKED = 2 ** 18;

/**
 * Loads tiles over a line while the view moves, with the loader of the engine and the order of the brain. It gives for
 * each picture, of 60 a second, how many levels its worst place lies behind. A picture with none behind is sharp, and
 * with up to two it is still true.
 */
export function ride({ look, from, legs, settled, tileBytes, line, counted = look }: Ride): number[] {
  const here = new Set<string>();
  if (settled) {
    for (const tile of look(from)) {
      for (let levels = 0; levels <= tile.level; levels += 1) {
        const over = coarser(tile, levels);
        here.add(nameOf(over)).add(keyOf(directoryOf(over)));
      }
    }
  }
  let [now, width, speed] = [0, from, 0];
  const loader: Loader<undefined> = new Loader({
    now: () => now,
    fetchers: {
      send: ({ errand, get }) => line.ask(errand, 'page' in get ? tileBytes : DIRECTORY_BYTES),
      callBack: () => {},
    },
    room: {
      has: (key) => here.has(key),
      hasPlaceFor: () => true,
      letIn(key, wanted) {
        here.add(key);
        return 'page' in wanted ? UNPACKED : 0;
      },
      nothingAt: () => true,
    },
    order: () => pagesInOrder(),
  });

  /** The pages of the tiles that come next. A tile whose page of the directory is not here cannot be asked for yet. */
  function* pagesInOrder(): Generator<Wanted | Stop, void> {
    const wait = loader.wait + UNPACKING;
    const ahead = aheadFrom<Tile>({
      after: (ms) => look(width * 10 ** ((speed * (wait + ms)) / 1000)),
      wider: (times) => look(width * times),
    });
    const pageOf = (tile: Tile): Wanted => {
      return here.has(keyOf(directoryOf(tile)))
        ? { page: nameOf(tile), bytes: tileBytes }
        : directoryOf(tile);
    };
    for (const next of nextTiles(ahead, (tile) => loader.isComing(pageOf(tile)))) {
      if (typeof next === 'string') {
        yield next;
        continue;
      }
      const page = pageOf(next.tile);
      yield page;
      // With a tile comes the page that names its quarters.
      if ('page' in page) yield directoryOf(coarser(next.tile, -1));
    }
  }

  const behind = (tile: Tile) => {
    let levels = 0;
    while (levels <= tile.level && !here.has(nameOf(coarser(tile, levels)))) levels += 1;
    return levels;
  };
  const unpacking: { readonly errand: number; readonly until: number }[] = [];
  const pictures: number[] = [];
  let hasJumped = true;
  for (const leg of legs) {
    speed = leg.speed;
    for (const end = now + leg.ms; now < end; ) {
      if (now >= (1000 * pictures.length) / 60) {
        loader.takeIn();
        pictures.push(Math.max(...counted(width).map(behind)));
        loader.moved(speed !== 0, hasJumped);
        hasJumped = false;
      }
      now += 1;
      width *= 10 ** (speed / 1000);
      const news: Told<undefined>[] = [];
      for (const errand of line.step()) {
        news.push({ errand, here: now, cameOverLine: true });
        unpacking.push({ errand, until: now + UNPACKING });
      }
      while (unpacking[0] && unpacking[0].until <= now) {
        news.push({ errand: unpacking[0].errand, unpacked: undefined, bytes: UNPACKED });
        unpacking.shift();
      }
      if (news.length > 0) loader.told(news);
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

function directoryOf(tile: Tile): { readonly address: PageAddress } {
  return { address: { release: 'pretend', holds: 'tiles', tile: tileOver(tile) } };
}
