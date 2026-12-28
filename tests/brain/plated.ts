import type { TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Circle, LayerOutside, MapOutside, Outside } from '../../contract/outside.ts';
import { tilesUnder } from '../../contract/pages.ts';
import type { Plate } from '../../contract/parts.ts';
import { NO_PLATE, type Pair } from '../../contract/places.ts';
import { type Direction, directionIn, type Tile } from '../../contract/tiles.ts';
import type { World } from '../../contract/world.ts';
import { circleRound } from '../../cook/globe/circle.ts';
import type { Known } from '../../engine/plan/known.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { chances } from './views.ts';

/*
 * A globe that is all plates, as the Earth is. Each has moved since what lies on it was drawn. On each lies something that
 * has a grid on every tile with any ground of that plate, and over them all something that lies on none and has a grid on
 * every tile. No map asks for more pages of the directory.
 */

export interface PlatedWorld {
  readonly world: World;
  /** With everything held. The circles of the plates can be left out, and then nobody knows where each of them ends. */
  known(hasCircles: boolean): Known;
}

const DEGREES = 180 / Math.PI;
const FINEST = 16;
const [ALL_OVER, ON_PLATES] = ['all over', 'on plates'];

/**
 * Tiny world one, whose planet has so many plates. The first two have the names of its own, for the towns on them. It can
 * have more maps than one, and then all are alike.
 */
export function platedWorld(plates: number, seed: bigint, count = 1): PlatedWorld {
  const { between } = chances(seed);
  const world = tinyWorld('one');
  const ground = world.parts.find((part) => part.kind === 'map on a globe');
  if (!ground) throw new Error('Tiny world one has no map.');
  const place = (): Pair => [between(-180, 180), Math.asin(between(-1, 1)) * DEGREES];
  const date = { date: world.release.present };
  const all = Array.from({ length: plates }, (_, at): Plate => {
    const name = ground.plates[at]?.name ?? `plate ${at + 1}`;
    return { name, pole: place(), turns: [{ date, by: between(-40, 40) } as Plate['turns'][number]] };
  });
  // Each plate holds what lies nearest to its seat. The seats are given as they lie today.
  const seats = all.map(() => wayTo(place()));
  const cells = all.map(({ pole, turns }) => {
    const then = seats.map((seat) => turnedRound(seat, wayTo(pole), -(turns[0]?.by ?? 0)));
    return (way: Direction, at: number) => {
      const own = dot(way, then[at] as Direction);
      return then.every((seat) => dot(way, seat) <= own + 1e-12);
    };
  });
  const circles = cells.map((isOn, at) => circleOf((way) => isOn(way, at)));
  /** For each plate, whether a tile has any ground of it, or lies less than 16 pixels beside some. */
  const cutOn = (tile: Tile): boolean[] => {
    const steps = Array.from({ length: 9 }, (_, step) => -1 / 16 + (step / 8) * (1 + 2 / 16));
    const ways = steps.flatMap((across) => steps.map((up) => directionIn(tile, across, up)));
    return cells.map((isOn, at) => {
      if (!isNearCircle(circles[at], tile)) return false;
      // The coarsest tiles are so large that a small plate could lie between two of the places that are looked at.
      return tile.level < 3 || ways.some((way) => isOn(way, at));
    });
  };
  const maps = (hasCircles: boolean): MapOutside[] => {
    const look = { look: 'land', shown: 'always', change: 'moves' } as const;
    const onPlates = all.map(({ name }, at) => {
      const circle = circles[at];
      return { plate: name, ...(hasCircles && circle && { circle }) };
    });
    const layers: LayerOutside[] = [
      { name: ALL_OVER as string, ...look, carriers: [{ plate: NO_PLATE }] },
      { name: ON_PLATES as string, ...look, carriers: onPlates },
    ];
    return Array.from({ length: count }, (_, at) => {
      const name = at === 0 ? ground.name : `${ground.name} ${at + 1}`;
      return { name, detail: ground.detail, plates: all, finest: FINEST, layers };
    });
  };
  const pages = new Map<string, readonly TileEntry[]>();
  const tilesIn = (over: Tile): readonly TileEntry[] => {
    return tilesUnder(over).flatMap((tile) => {
      const cut = cutOn(tile);
      return [
        entryOf(ALL_OVER as string, undefined, tile, 'page'),
        ...all.map(({ name }, at) => entryOf(ON_PLATES as string, name, tile, cut[at] ? 'page' : 'nothing')),
      ];
    });
  };
  const entryOf = (layer: string, plate: string | undefined, tile: Tile, shows: 'page' | 'nothing') => {
    const from = { day: -(10 ** 13), nanoseconds: 0 };
    const page = `${layer} ${plate} ${Object.values(tile).join(' ')}`;
    const shown = shows === 'page' ? { page, bytes: 24_000 } : ({ nothing: true } as const);
    const cuts = [{ from, ...shown }];
    return {
      layer,
      ...(plate !== undefined && { plate }),
      tile,
      halved: 0,
      cuts,
      end: { day: 1e9, nanoseconds: 0 },
    };
  };
  return {
    world,
    known(hasCircles) {
      const base = knownIn(blockOf(world));
      const plated = (outside: Outside): Outside => {
        return outside.id === ground.of ? { ...outside, maps: maps(hasCircles) } : outside;
      };
      const outsides = new Map<Id, Outside | undefined>();
      const outside = (id: Id) => {
        const held = base.outside(id);
        if (!outsides.has(id)) outsides.set(id, held && plated(held));
        return outsides.get(id);
      };
      return {
        ...base,
        outside,
        thing(id) {
          const entry = base.thing(id);
          if (entry === undefined || entry === 'none') return entry;
          return { ...entry, way: entry.way.map((one) => outside(one.id) as Outside) };
        },
        children: (inside) => {
          return base.children(inside)?.map((child) => ({ ...child, outside: plated(child.outside) }));
        },
        tiles(_, __, over) {
          const key = Object.values(over).join(' ');
          const known = pages.get(key) ?? tilesIn(over);
          pages.set(key, known);
          return known;
        },
        isHeld: () => true,
      };
    },
  };
}

/** Places that lie evenly over the globe, on a long line round and round it. No place is further than 2 degrees from one. */
const PLACES = Array.from({ length: 20_000 }, (_, at): Pair => {
  return [((at * 137.507_764) % 360) - 180, Math.asin((2 * at + 1) / 20_000 - 1) * DEGREES];
});

/** The circle that the cook would give what a plate holds, and a little wider, because only many of its places are known. */
function circleOf(isOn: (way: Direction) => boolean): Circle | undefined {
  const held = PLACES.filter((place) => isOn(wayTo(place)));
  const circle = held.length > 0 ? circleRound([held]) : undefined;
  return circle && circle.degrees < 88 ? { ...circle, degrees: circle.degrees + 2 } : undefined;
}

/** Whether any place of a tile lies in a circle, or less than 16 pixels beside it. Some tiles further off count as well. */
function isNearCircle(circle: Circle | undefined, tile: Tile): boolean {
  if (!circle) return true;
  const far = Math.acos(Math.min(1, dot(directionIn(tile, 0.5, 0.5), wayTo(circle.middle)))) * DEGREES;
  return far <= circle.degrees + 70 / 2 ** tile.level;
}

export function wayTo([longitude, latitude]: Pair): Direction {
  const [round, up] = [longitude / DEGREES, latitude / DEGREES];
  return [Math.cos(up) * Math.cos(round), Math.cos(up) * Math.sin(round), Math.sin(up)];
}

export function dot(a: Direction, b: Direction): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** A way that is turned about a pole, eastward. */
function turnedRound(way: Direction, pole: Direction, degrees: number): Direction {
  const [sine, cosine] = [Math.sin(degrees / DEGREES), Math.cos(degrees / DEGREES)];
  const along = dot(way, pole) * (1 - cosine);
  const aside: Direction = [
    pole[1] * way[2] - pole[2] * way[1],
    pole[2] * way[0] - pole[0] * way[2],
    pole[0] * way[1] - pole[1] * way[0],
  ];
  return [0, 1, 2].map((axis) => {
    const at = axis as 0 | 1 | 2;
    return way[at] * cosine + aside[at] * sine + pole[at] * along;
  }) as unknown as Direction;
}
