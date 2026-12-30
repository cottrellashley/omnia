import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf, dot } from '../../contract/directions.ts';
import type { MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { TypicalGround } from '../../contract/typical.ts';
import { circleRound } from '../globe/circle.ts';

/**
 * Authoring boundaries need not be tile boundaries. Coalesce adjacent physical layers only when they share
 * their entire clock and drawing rule. The normal sorted order of maps is the compositing order. Never move
 * one past another, combine selectable layers, resample keys, or use this for a picture or a plate definition.
 * The original world still holds each author's evidence and each uncombined outline.
 */
export function batched(maps: readonly MapOnGlobe[]): MapOnGlobe[] {
  const batches: MapOnGlobe[][] = [];
  let last: string | undefined;
  const nearby = new Map<number, Cap[]>();
  for (const map of maps) {
    const key = compatible(map);
    const group = batches.at(-1);
    const cap = key !== undefined && capOf(map);
    if (group && cap && key === last && separate(cap, nearby)) group.push(map);
    else {
      batches.push([map]);
      nearby.clear();
    }
    if (cap)
      for (const cell of cap.cells) {
        const here = nearby.get(cell);
        if (here) here.push(cap);
        else nearby.set(cell, [cap]);
      }
    last = cap ? key : undefined;
  }
  return batches.map(combine);
}

interface Cap {
  readonly middle: Direction;
  readonly degrees: number;
  readonly cells: number[];
}

/**
 * circleRound encloses the swept outline at all intermediate dates. Broad fronts stay in their
 * own layers. Index small ones in Cartesian cells on the unit sphere so the date line and poles
 * need no special cases. Cell size and the cutoff affect packing only.
 */
function capOf(map: MapOnGlobe): Cap | undefined {
  const circle = circleRound(
    map.layers.flatMap((layer) => layer.keys.flatMap((key) => key.shapes.map((shape) => shape.outline))),
  );
  if (!circle || circle.degrees > 3) return undefined;
  const middle = directionOf(circle.middle);
  // Angular distance in radians bounds straight-line distance from above.
  const reach = circle.degrees / 57 + 1e-9;
  const indices = (value: number) => {
    const start = Math.floor((value - reach) * 32);
    const end = Math.floor((value + reach) * 32);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  };
  const [xs, ys, zs] = [indices(middle[0]), indices(middle[1]), indices(middle[2])];
  const cells = xs.flatMap((x) => ys.flatMap((y) => zs.map((z) => x * 128 * 128 + y * 128 + z)));
  return { middle, degrees: circle.degrees, cells };
}

function separate(cap: Cap, nearby: ReadonlyMap<number, readonly Cap[]>): boolean {
  for (const cell of cap.cells) {
    for (const other of nearby.get(cell) ?? []) {
      const [, cosine] = sineAndCosine(cap.degrees + other.degrees);
      if (dot(cap.middle, other.middle) >= cosine - 1e-12) return false;
    }
  }
  return true;
}

function compatible(map: MapOnGlobe): string | undefined {
  const [layer] = map.layers;
  if (
    !layer?.surface ||
    map.layers.length !== 1 ||
    map.picture ||
    map.plates.length ||
    layer.shown !== 'always' ||
    layer.change !== 'grows'
  )
    return undefined;
  const { of, life, detail, fastLook, account } = map;
  const { look, material, state, surface, keys } = layer;
  const carrier = keys[0]?.shapes[0]?.plate;
  if (keys.some(({ shapes }) => shapes.length !== 1 || shapes[0]?.plate !== carrier)) return undefined;
  return JSON.stringify([
    of,
    life,
    detail,
    fastLook,
    account,
    look,
    material,
    state,
    surface,
    carrier,
    keys.map(({ date, state }) => [date, state]),
  ]);
}

function combine(group: readonly MapOnGlobe[]): MapOnGlobe {
  const first = group[0] as MapOnGlobe;
  if (group.length === 1) return first;
  const layer = first.layers[0] as MapLayer;
  const keys = layer.keys.map((key, at) => ({
    ...key,
    shapes: group.flatMap((map) => map.layers[0]?.keys[at]?.shapes ?? []),
  }));
  return { ...first, layers: [{ ...layer, keys }], evidence: group.flatMap((map) => map.evidence) };
}

/** Take the same layers down to the ground. A shoreline cannot be only a colour on the distant globe. */
export function withSurfaces(ground: TypicalGround, maps: readonly MapOnGlobe[]): TypicalGround {
  const extra = maps.flatMap(({ layers }) =>
    layers.flatMap(({ surface, name }) => (surface ? [{ is: surface, layers: [name] }] : [])),
  );
  return extra.length ? { ...ground, under: [...ground.under, ...extra] } : ground;
}
