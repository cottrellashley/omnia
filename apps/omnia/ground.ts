import type { BuildingFace, BuildingForm } from '../../contract/building-form.ts';
import { cross, dot } from '../../contract/directions.ts';
import { STAY_BYTES, STEPS_A_METRE, STEPS_ACROSS, STEPS_KEPT, STEPS_ROUND } from '../../contract/lives.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt, offsetOf } from '../../contract/plane.ts';
import { type Direction, directionIn, FACES, FINEST } from '../../contract/tiles.ts';
import type { CalendarOfRelease } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { StayEvent, StaysInView } from '../../engine/act/engine.ts';
import type { Planet } from './atlas.ts';
import type { Harbour } from './harbour.ts';

export interface Survey {
  file: string;
  west: number;
  south: number;
  east: number;
  north: number;
  span: number;
  credit: string;
}
export interface Journey {
  aerial?: {
    riverSpan?: number;
    harbour?: Harbour;
    /** Half-width east and half-height north in metres reserved for the packed plans. */
    cut?: Pair;
    pages: string[];
    span: number;
    roofSpan: number;
    first: number;
    last: number;
    offset: number;
    credit: string;
  };
  avenues?: { span: number; credit: string };
  land?: { span: number; credit: string };
  revision?: string;
  clouds?: { credit: string; source: string };
  streets?: { span: number; credit: string };
  planet?: Planet;
  earliest?: ExactDate;
  body: string;
  name: string;
  radius: number;
  center: [number, number];
  calendar: CalendarOfRelease;
  first: ExactDate;
  present: ExactDate;
  surfaces: Record<string, string>;
  levels: Survey[];
  across: number;
  sources: { title: string; credit: string }[];
}
type Admission = Extract<StayEvent, { page: string }>;
export type Point = readonly [number, number, number];
export interface Building {
  form: BuildingForm;
  /** A named thing, or a single dated stay. Survives repacking the page. */
  key: string;
  /** Only this copy of the mesh lives here. Older links used this address. */
  slot: string;
  position: Point;
  north: [number, number];
  size: number;
  start: number;
  end: number;
  began: ExactDate;
}
export interface Target {
  key: string;
  slot: string;
  at: Point;
  surface: string;
  seed: number;
  height: number;
  began: ExactDate;
}
export interface Camera {
  width: number;
  aspect: number;
  at: Point;
  tilt: number;
}
export function ease(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export function appears(
  b: Pick<Building, 'start' | 'end' | 'size'>,
  plan: Pick<StaysInView, 'reached' | 'least'>,
) {
  return b.start <= plan.reached && plan.reached < b.end && b.size >= plan.least;
}
/** Read each packed origin and orientation in the same ground frame as the survey. */
export function placements({ header, stays }: Omit<Admission, 'forms'>, route: Journey) {
  if (header.of !== route.body) throw new Error('This page belongs to a different body.');
  const compass = compassAt(route.center);
  const face = FACES[header.tile.face];
  if (!face) throw new Error('The page names a face outside the globe.');
  const bytes = new DataView(stays.table.buffer, stays.table.byteOffset, stays.table.byteLength);
  // The cook can store the same origin under several levels. Count in steps on
  // the whole cube face as chanceIn does, without projecting or rounding again.
  const steps = STEPS_KEPT * 2 ** (FINEST - header.tile.level);
  return (row: number) => {
    const byte = row * STAY_BYTES;
    const three = (i: number) => bytes.getUint32(byte + i, true) & 0xffffff;
    const across = three(4) / STEPS_ACROSS,
      upTile = three(8) / STEPS_ACROSS;
    const way = directionIn(header.tile, across, upTile);
    const [x, y] = offsetOf(compass, way, route.radius);
    const z = header.base + three(24) / STEPS_A_METRE;
    const right = cross(face.up, way);
    const up = cross(way, right);
    const a = (bytes.getUint16(byte + 20, true) * 2 * Math.PI) / STEPS_ROUND;
    const s = Math.sin(a),
      c = Math.cos(a);
    const heading: Direction = [up[0] * c + right[0] * s, up[1] * c + right[1] * s, up[2] * c + right[2] * s];
    const angle = Math.atan2(dot(compass.east, heading), dot(compass.north, heading));
    const start = bytes.getUint16(byte, true);
    const began = stays.dates[start];
    if (!began) throw new Error('The building has no start date in this page.');
    return {
      site: [(header.tile.x + across) * steps, (header.tile.y + upTile) * steps],
      position: [x, y, z] as Point,
      north: [Math.sin(angle), Math.cos(angle)] as [number, number],
      size: bytes.getUint8(byte + 22),
      start,
      end: bytes.getUint16(byte + 2, true),
      began,
    };
  };
}

export function placeBuildings(batch: Admission, route: Journey): Building[] {
  if (batch.header.of !== route.body) return [];
  const location = placements(batch, route);
  const { of, plate, tile, things } = batch.header;
  const ids = new Map(things?.map(({ row, id }) => [row, id]));
  return batch.forms.map((form) => {
    const { site, ...placed } = location(form.row);
    const { day, nanoseconds } = placed.began;
    // Successive houses can occupy one plot. Parts built together can share
    // an origin too, as with a tower and its base.
    const key =
      ids.get(form.row) ??
      ['stay', of, plate, tile.face, ...site, placed.position[2], day, nanoseconds, form.height].join('|');
    return { ...placed, form, key, slot: `${batch.page}.${form.row}` };
  });
}

function placed(b: Building, [e, n, h]: Point): Point {
  const [s, c] = b.north;
  return [b.position[0] + c * e + s * n, b.position[1] + c * n - s * e, b.position[2] + h];
}
export function project([x, y, z]: Point, camera: Camera): Point {
  const c = Math.cos(camera.tilt),
    s = Math.sin(camera.tilt);
  return [
    x - camera.at[0],
    (y - camera.at[1]) * c + (z - camera.at[2]) * s,
    (z - camera.at[2]) * c - (y - camera.at[1]) * s,
  ];
}

/** Displacement on the ground per metre of height, as used by the shadow shader. */
export const SHADOW = [0.79, 0.45] as const;
interface Bounds {
  west: number;
  east: number;
  south: number;
  north: number;
  low: number;
  high: number;
}
function emptyBounds(): Bounds {
  return {
    west: Infinity,
    east: -Infinity,
    south: Infinity,
    north: -Infinity,
    low: Infinity,
    high: -Infinity,
  };
}
function include(box: Bounds, x: number, y: number, z: number) {
  box.west = Math.min(box.west, x);
  box.east = Math.max(box.east, x);
  box.south = Math.min(box.south, y);
  box.north = Math.max(box.north, y);
  box.low = Math.min(box.low, z);
  box.high = Math.max(box.high, z);
}

// The building lasts as long as its page. Reuse the rotated bounds through every pan and zoom.
const boxes = new WeakMap<Building, { solid: Bounds; shade: Bounds; magnitude: number }>();
function boundsOf(b: Building) {
  const held = boxes.get(b);
  if (held) return held;
  const solid = emptyBounds(),
    shade = emptyBounds();
  let magnitude = 1;
  for (const face of b.form.faces)
    for (const point of face.corners) {
      const [x, y, z] = placed(b, point);
      include(solid, x, y, z);
      include(shade, x + z * SHADOW[0], y + z * SHADOW[1], 0);
      magnitude = Math.max(magnitude, Math.abs(x), Math.abs(y), Math.abs(z));
    }
  const bounds = { solid, shade, magnitude };
  boxes.set(b, bounds);
  return bounds;
}

/** A building can cast a shadow into the picture even when no part of the building itself is in view. */
export function inFrame(building: Building, camera: Camera, shadow: boolean): boolean {
  const bounds = boundsOf(building);
  const box = shadow ? bounds.shade : bounds.solid;
  const [x, y, z] = camera.at;
  // Round outwards for the chip's single-precision vertex positions and view arithmetic.
  const margin =
    8 * 2 ** -23 * Math.max(bounds.magnitude, Math.abs(x), Math.abs(y), Math.abs(z), camera.width);
  const halfWidth = (camera.width * Math.max(1, camera.aspect)) / 2 + margin;
  if (box.west > x + halfWidth || box.east < x - halfWidth) return false;
  const halfHeight = (camera.width * Math.max(1, 1 / camera.aspect)) / 2 + margin;
  // At every permitted tilt (0 to 45 degrees) both coefficients are nonnegative.
  const c = Math.cos(camera.tilt),
    s = Math.sin(camera.tilt);
  return (
    (box.south - y) * c + (box.low - z) * s <= halfHeight &&
    (box.north - y) * c + (box.high - z) * s >= -halfHeight
  );
}

function surface(b: Building, face: BuildingFace) {
  return face.sort === 'wall' || face.sort === 'bare wall'
    ? `wall/${b.form.walls}`
    : `roof/${b.form.roofing}`;
}
function target(b: Building, at: Point, face: BuildingFace): Target {
  return {
    key: b.key,
    slot: b.slot,
    at,
    surface: surface(b, face),
    seed: b.form.seed,
    height: b.form.height,
    began: b.began,
  };
}
/** Ray pick in the parallel view. Overlapping faces compete by depth, never by order in the release. */
export function pick(
  buildings: readonly Building[],
  camera: Camera,
  x: number,
  y: number,
): Target | undefined {
  let front = -Infinity,
    found: Target | undefined;
  for (const b of buildings) {
    for (const face of b.form.faces) {
      const points = face.corners.map((p) => placed(b, p));
      const first = points[0];
      if (!first) continue;
      const [u, v, d] = project(first, camera);
      for (let i = 2; i < points.length; i++) {
        const second = points[i - 1],
          third = points[i];
        if (!second || !third) continue;
        const [a, b1, c] = project(second, camera),
          [p, q, r] = project(third, camera);
        const determinant = (a - u) * (q - v) - (b1 - v) * (p - u);
        if (Math.abs(determinant) < 1e-10) continue;
        const wa = ((x - u) * (q - v) - (y - v) * (p - u)) / determinant;
        const wb = ((y - v) * (a - u) - (x - u) * (b1 - v)) / determinant;
        const wc = 1 - wa - wb;
        if (wa < 0 || wb < 0 || wc < 0) continue;
        const depth = wc * d + wa * c + wb * r;
        if (depth < front || (depth === front && found && b.key >= found.key)) continue;
        front = depth;
        const value = (axis: 0 | 1 | 2) => first[axis] * wc + second[axis] * wa + third[axis] * wb;
        found = target(b, [value(0), value(1), value(2)], face);
      }
    }
  }
  return found;
}
/** Centre a zoom over a street on the closest visible surface at the fixed tilt. */
export function nearCentre(buildings: readonly Building[], camera: Camera): Target | undefined {
  const hit = pick(buildings, camera, 0, 0);
  if (hit) return hit;
  let nearest = Infinity,
    x = 0,
    y = 0,
    key = '';
  for (const b of buildings) {
    for (const face of b.form.faces) {
      if (face.sort !== 'deck' && face.sort !== 'slope') continue;
      const projected = face.corners.map((p) => project(placed(b, p), camera));
      const px = projected.reduce((n, p) => n + p[0], 0) / projected.length;
      const py = projected.reduce((n, p) => n + p[1], 0) / projected.length;
      const dist = px * px + py * py;
      if (dist < nearest || (dist === nearest && b.key < key)) {
        nearest = dist;
        x = px;
        y = py;
        key = b.key;
      }
    }
  }
  return Number.isFinite(nearest) ? pick(buildings, camera, x, y) : undefined;
}
export const STRIDE = 14;
// The shader reserves 0 for roofing and 4 for rooftop equipment.
const facadeKinds = new Map([
  ['plain', 2],
  ['glass', 3],
  ['piers', 5],
  ['ribbon', 6],
  ['slab', 7],
  ['fins', 8],
]);
/** Build the GPU mesh when this building or its shadow first comes into view. */
export function meshOf(b: Building): Float32Array {
  const values: number[] = [];
  const form = b.form;
  for (const face of form.faces) {
    const points = face.corners.map((p) => placed(b, p));
    const [a, c, d, e] = points;
    if (!a || !c || !d) continue;
    const subtract = (p: Point): Direction => [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const normal = cross(subtract(c), subtract(d));
    const length = Math.hypot(...normal);
    if (!length) continue;
    const wall = face.sort === 'wall' || face.sort === 'bare wall';
    const tint = wall ? form.wallColour : form.roofColour;
    const kind = wall
      ? face.sort === 'bare wall'
        ? 2
        : (facadeKinds.get(form.walls) ?? 1)
      : face.sort === 'deck' || face.sort === 'slope'
        ? 0
        : 4;
    const span = Math.hypot(...subtract(c));
    const bays = Math.max(1, Math.round(span / Math.max(1, form.bay)));
    const push = (p: Point, i: number) => {
      const u = wall ? (i === 1 || i === 2 ? bays : 0) : p[0],
        v = wall ? p[2] / Math.max(1, form.floor) : p[1];
      values.push(
        ...p,
        normal[0] / length,
        normal[1] / length,
        normal[2] / length,
        tint[0] / 255,
        tint[1] / 255,
        tint[2] / 255,
        u,
        v,
        kind,
        form.seed,
        form.height,
      );
    };
    push(a, 0);
    push(c, 1);
    push(d, 2);
    if (e) {
      push(a, 0);
      push(d, 2);
      push(e, 3);
    }
  }
  return new Float32Array(values);
}
