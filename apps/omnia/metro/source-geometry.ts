import { classifyRings, VectorTile, type VectorTileFeature } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import type { Layer } from './source.ts';

export type Feature = {
  kind: 'land' | 'park' | 'water' | 'road' | 'building';
  size: number;
  style: number;
  rings: number[][];
  id?: number;
};

type Properties = VectorTileFeature['properties'];
type Points = ReturnType<VectorTileFeature['loadGeometry']>[number];
const roads: Record<string, number> = {
  motorway: 11,
  trunk: 10,
  primary: 9.2,
  secondary: 8.2,
  tertiary: 7.5,
  residential: 6.1,
  living_street: 4.4,
  unclassified: 5.8,
  service: 3.5,
  pedestrian: 3.1,
  alley: 2.8,
  track: 2.8,
  footway: 1.9,
  path: 1.6,
  steps: 1.7,
  cycleway: 2.1,
};
const green = new Set([
  'park',
  'grass',
  'garden',
  'recreation_ground',
  'playground',
  'cemetery',
  'grave_yard',
  'nature_reserve',
  'allotments',
  'village_green',
  'golf_course',
  'meadow',
  'flowerbed',
]);
const woods = new Set(['forest', 'wood', 'scrub', 'heath', 'shrubbery']);
const landmark = new Set([
  'castle',
  'cathedral',
  'palace',
  'monument',
  'fort',
  'mosque',
  'temple',
  'pagoda',
  'stadium',
  'tower',
]);
const civic = new Set([
  'church',
  'chapel',
  'synagogue',
  'religious',
  'public',
  'civic',
  'museum',
  'train_station',
  'townhall',
  'library',
  'university',
]);
const works = new Set(['hangar', 'shed', 'industrial', 'warehouse', 'garages', 'factory']);
const small = new Set(['house', 'terrace', 'detached', 'semidetached_house', 'bungalow']);

/** One source id can appear in adjacent buffered tiles. Never seed from the current tile number alone. */
function identity(
  feature: VectorTileFeature,
  points: Points,
  z: number,
  x: number,
  y: number,
  scale: number,
) {
  let n = 2166136261;
  const name = feature.properties.id ?? feature.id;
  if (typeof name === 'string') {
    for (let i = 0; i < name.length; i++) n = Math.imul(n ^ name.charCodeAt(i), 16777619);
  } else if (typeof name === 'number') {
    n = Math.imul(n ^ name, 16777619);
  } else {
    // The lower levels omit ids. Use a world position and point count to keep repeated reads stable.
    for (const point of points) {
      n = Math.imul(n ^ Math.round((x * 4096 + point.x * scale) * 2 ** (14 - z)), 16777619);
      n = Math.imul(n ^ Math.round((y * 4096 + point.y * scale) * 2 ** (14 - z)), 16777619);
    }
  }
  return n >>> 0;
}
function building(p: Properties, id: number) {
  const c = String(p.class ?? '');
  const levels = Number(p.num_floors),
    high = Number(p.height);
  const home = small.has(c);
  const loose = home
    ? 5 + (id % 5)
    : works.has(c)
      ? 6 + (id % 5)
      : landmark.has(c)
        ? 20 + (id % 12)
        : 7 + (id % 9);
  const size =
    high > 0 && high < 1000 ? high : levels > 0 && levels < 220 ? levels * (levels > 10 ? 3.6 : 3.2) : loose;
  const style = landmark.has(c)
    ? 3
    : civic.has(c)
      ? 5
      : works.has(c)
        ? 4
        : size >= 45 || p.facade_material === 'glass'
          ? 2
          : p.roof_shape === 'gabled' || p.roof_shape === 'hipped' || (home && p.roof_shape !== 'flat')
            ? 1
            : 0;
  return { size, style };
}
function street(p: Properties) {
  if (p.subtype !== undefined && p.subtype !== 'road') return;
  const flags = String(p.road_flags ?? '');
  if (flags.includes('is_tunnel') || flags.includes('is_indoor')) return;
  const sub = p.subclass;
  if (sub === 'sidewalk' || sub === 'crosswalk' || sub === 'driveway' || sub === 'parking_aisle') return;
  const width = p.class === undefined ? 6 : roads[String(p.class)];
  if (typeof width !== 'number') return;
  const style = width >= 10 ? 3 : width >= 7 ? 2 : width >= 3.5 ? 1 : 0;
  return { size: width, style: style + (flags.includes('is_bridge') ? 4 : 0) };
}
function flattened(points: Points, scale: number, polygon = false) {
  const n = points.length,
    last = points[n - 1],
    first = points[0];
  const end = polygon && n > 2 && first?.x === last?.x && first?.y === last?.y ? n - 1 : n;
  const flat = new Array<number>(end * 2);
  for (let i = 0; i < end; i++) {
    const p = points[i];
    if (!p) continue;
    flat[2 * i] = p.x * scale;
    flat[2 * i + 1] = p.y * scale;
  }
  return flat;
}

/** Preserve buffered vertices for seamless joins. Polygons are exterior first
 * with reverse-wound holes, paths are open and coordinates increase south. */
export function geometry(data: ArrayBuffer, z: number, x: number, y: number, layer: Layer): Feature[] {
  const tile = new VectorTile(new PbfReader(data));
  const features: Feature[] = [];
  const names =
    layer === 'base' ? ['land', 'land_use', 'water'] : layer === 'buildings' ? ['building'] : ['segment'];
  for (const name of names) {
    const source = tile.layers[name];
    if (!source) continue;
    const scale = 4096 / source.extent;
    for (let i = 0; i < source.length; i++) {
      const feature = source.feature(i),
        p = feature.properties;
      if (name === 'segment' && feature.type === 2) {
        const road = street(p);
        if (!road) continue;
        for (const path of feature.loadGeometry()) {
          const flat = flattened(path, scale);
          if (flat.length >= 4)
            features.push({
              kind: 'road',
              ...road,
              rings: [flat],
              id: identity(feature, path, z, x, y, scale),
            });
        }
        continue;
      }
      if (feature.type !== 3) continue;
      let kind: Feature['kind'],
        style = 0;
      const c = String(p.class ?? '');
      if (name === 'building') {
        if (p.is_underground === true || c === 'roof' || c === 'ruins') continue;
        kind = 'building';
      } else if (name === 'water') {
        if (c === 'swimming_pool' || c === 'fountain') continue;
        kind = 'water';
        if (['basin', 'canal', 'reservoir', 'wastewater', 'dock', 'drain', 'reflecting_pool'].includes(c))
          style = 1;
        else if (c === 'pond' || c === 'water') style = 2;
      } else if (name === 'land' && (c === 'land' || c === 'island')) kind = 'land';
      else if (green.has(c) || woods.has(c) || c === 'pitch') {
        kind = 'park';
        style = woods.has(c) ? 1 : c === 'pitch' ? 2 : 0;
      } else continue;
      for (const polygon of classifyRings(feature.loadGeometry())) {
        const outer = polygon[0];
        if (!outer || outer.length < 4) continue;
        const rings = polygon.filter((r) => r.length >= 4).map((r) => flattened(r, scale, true));
        const id = identity(feature, outer, z, x, y, scale);
        const props = kind === 'building' ? building(p, id) : { size: 0, style };
        features.push({ kind, rings, id, ...props });
      }
    }
  }
  return features;
}
