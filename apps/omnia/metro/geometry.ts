import earcut from 'earcut';
import { landmarks } from './landmarks.ts';
import { circumference } from './region.ts';
import type { Feature } from './source.ts';

const extent = 4096;

const detail = 14;
const stride = 8;

// Keep the working set in typed chunks, not boxed vertices or a separate mesh per building.
// The final two tightly packed outputs can be transferred directly out of the tile worker.
class Stream {
  private readonly chunks: Float32Array[] = [];
  private active = new Float32Array(0);
  private used = 0;
  length = 0;

  put(x: number, y: number, h: number, kind: number, style: number, seed: number, u: number, v: number) {
    if (this.used === this.active.length) {
      this.active = new Float32Array(32768);
      this.chunks.push(this.active);
      this.used = 0;
    }
    const a = this.active;
    let i = this.used;
    a[i++] = x;
    a[i++] = y;
    a[i++] = h;
    a[i++] = kind;
    a[i++] = style;
    a[i++] = seed;
    a[i++] = u;
    a[i++] = v;
    this.used = i;
    this.length += stride;
  }

  write(array: Float32Array, offset: number) {
    for (const page of this.chunks) {
      const n = page === this.active ? this.used : page.length;
      array.set(page.subarray(0, n), offset);
      offset += n;
    }
    this.chunks.length = 0;
    this.active = new Float32Array(0);
  }
}

function width(z: number, y: number) {
  const tiles = 2 ** z;
  return circumference / tiles / Math.cosh(Math.PI * (1 - (2 * (y + 0.5)) / tiles));
}

function mix(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}
function hash(x: number, y: number) {
  return mix(Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77));
}
function unit(n: number) {
  return (n >>> 8) / 16777216;
}

interface Tile {
  x: number;
  y: number;
  z: number;
  metre: number;
  crowns: Set<number> | undefined;
  traffic: Array<Car | undefined>;
}

function identity(id: number | undefined, tile: Tile, x: number, y: number) {
  if (id !== undefined) return unit(mix(id));
  // Global web-Mercator coordinates on the same lattice across source zooms.
  const scale = 2 ** (detail - tile.z);
  return unit(hash(Math.round((tile.x * extent + x) * scale), Math.round((tile.y * extent + y) * scale)));
}

// Signed double area, in tile coordinates. MVT has one outer ring followed by
// its opposite-winding holes, repeated for every member of a multipolygon.
function area(ring: number[]) {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    sum += (ring[j] as number) * (ring[i + 1] as number) - (ring[i] as number) * (ring[j + 1] as number);
  }
  return sum;
}

// An entire buffered outline belongs to one tile. For a building wider than
// the source buffer, adjacent tiles can see *different* centroids. Clip just
// these large footprints to their shared border. Never add a wall on that cut.
function cuts(ring: number[]) {
  let west = Infinity,
    east = -Infinity,
    north = Infinity,
    south = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i] as number,
      y = ring[i + 1] as number;
    west = Math.min(west, x);
    east = Math.max(east, x);
    north = Math.min(north, y);
    south = Math.max(south, y);
  }
  const buffer = 64;
  if (east - west <= buffer && south - north <= buffer) return 0;
  return (
    Number(west < 0) | (Number(east > extent) << 1) | (Number(north < 0) << 2) | (Number(south > extent) << 3)
  );
}

function clipped(input: number[], sides: number) {
  let line = input;
  for (let side = 0; side < 4 && line.length; side++) {
    if (!(sides & (1 << side))) continue;
    const axis = side >> 1,
      other = 1 - axis,
      high = side % 2;
    const bound = high ? extent : 0;
    const next: number[] = [];
    for (let i = 0, j = line.length - 2; i < line.length; j = i, i += 2) {
      const a = line[j + axis] as number,
        b = line[i + axis] as number;
      const keep = high ? b <= bound : b >= bound;
      if (keep !== (high ? a <= bound : a >= bound) && a !== bound && b !== bound) {
        const left = line[j + other] as number;
        const cut = left + (((line[i + other] as number) - left) * (bound - a)) / (b - a);
        if (axis === 0) next.push(bound, cut);
        else next.push(cut, bound);
      }
      if (keep) next.push(line[i] as number, line[i + 1] as number);
    }
    line = next;
  }
  return line;
}

function polygon(feature: Feature, first: number, last: number, tile: Tile, stream: Stream, trees: Stream) {
  const { rings, kind, style } = feature;
  const house = kind === 'building';
  const tall = house && tile.z >= detail;
  const sides = house ? cuts(rings[first] as number[]) : 0;
  const h = tall ? Math.max(0, feature.size) : 0;
  const tag = house ? 6 : kind === 'land' ? 1 : kind === 'park' ? 2 : 3;
  const points: number[] = [],
    holes: number[] = [];
  let cx = 0,
    cy = 0,
    total = 0;
  let long = 0,
    along = 1,
    down = 0;
  for (let k = first; k < last; k++) {
    const path = rings[k] as number[];
    if (path.length < 6 || path.length % 2) continue;
    const ring = sides ? clipped(path, sides) : path;
    if (sides && !area(ring)) {
      if (k === first) return;
      continue;
    }
    const end = ring[0] === ring.at(-2) && ring[1] === ring.at(-1) ? ring.length - 2 : ring.length;
    if (end < 6) continue;
    if (k > first) holes.push(points.length / 2);
    for (let i = 0, j = end - 2; i < end; j = i, i += 2) {
      const x = ring[i] as number,
        y = ring[i + 1] as number;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const px = ring[j] as number,
        py = ring[j + 1] as number;
      const weight = px * y - x * py;
      cx += (px + x) * weight;
      cy += (py + y) * weight;
      total += weight;
      points.push(x, y);
      if (house && k === first) {
        const dx = x - px,
          dy = y - py,
          length = dx * dx + dy * dy;
        if (length > long) {
          long = length;
          along = dx;
          down = dy;
        }
      }
    }
  }
  if (!total) return;
  cx /= 3 * total;
  cy /= 3 * total;
  // A neighbouring tile contains the same buffered building. Assign it once,
  // but retain every vertex outside the owner's square for projection.
  if (house && (cx < 0 || cy < 0 || cx >= extent || cy >= extent)) return;
  const seed = identity(feature.id, tile, cx, cy);
  const triangles = earcut(points, holes);
  if (!triangles.length) return;
  const m = tile.metre;
  if (tall && h > 0) {
    const orientation = Math.sign(total);
    for (let k = 0; k <= holes.length; k++) {
      const firstVertex = k === 0 ? 0 : (holes[k - 1] as number) * 2;
      const end = k === holes.length ? points.length : (holes[k] as number) * 2;
      for (let i = firstVertex, j = end - 2; i < end; j = i, i += 2) {
        if (
          sides &&
          ((points[i] === points[j] &&
            ((points[i] === 0 && sides & 1) || (points[i] === extent && sides & 2))) ||
            (points[i + 1] === points[j + 1] &&
              ((points[i + 1] === 0 && sides & 4) || (points[i + 1] === extent && sides & 8))))
        )
          continue;
        const ax = (points[j] as number) * m,
          ay = (points[j + 1] as number) * m;
        const bx = (points[i] as number) * m,
          by = (points[i + 1] as number) * m;
        const dx = bx - ax,
          dy = by - ay;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (!len) continue;
        const shade = 0.5 + (0.5 * orientation * (0.8 * dx - 0.6 * dy)) / len;
        stream.put(ax, ay, 0, 5, style, seed, 0, shade);
        stream.put(bx, by, 0, 5, style, seed, len, shade);
        stream.put(bx, by, h, 5, style, seed, len, shade);
        stream.put(ax, ay, 0, 5, style, seed, 0, shade);
        stream.put(bx, by, h, 5, style, seed, len, shade);
        stream.put(ax, ay, h, 5, style, seed, 0, shade);
      }
    }
  }
  // Local metre coordinates aligned with the longest edge let the shader
  // continue a roof pattern across all the triangles, including courtyards.
  const scale = m / Math.sqrt(long || 1);
  const a = along * scale,
    b = down * scale;
  for (const index of triangles) {
    const x = points[index * 2] as number,
      y = points[index * 2 + 1] as number;
    stream.put(x * m, y * m, h, tag, style, seed, (x - cx) * a + (y - cy) * b, (y - cy) * a - (x - cx) * b);
  }
  if (tile.crowns && (kind === 'park' || kind === 'water'))
    canopy(points, holes, kind === 'water' ? 2 : style, tile, trees);
}

function polygons(feature: Feature, tile: Tile, output: Stream, trees: Stream) {
  const { rings } = feature;
  let first = -1,
    sign = 0;
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i] as number[];
    if (ring.length < 6 || ring.length % 2) continue;
    const side = Math.sign(area(ring));
    if (!side) continue;
    if (!sign) sign = side;
    if (sign !== side) continue;
    if (first >= 0) polygon(feature, first, i, tile, output, trees);
    first = i;
  }
  if (first >= 0) polygon(feature, first, rings.length, tile, output, trees);
}

interface Car {
  bits: number;
  east: number;
  south: number;
  dx: number;
  dy: number;
  travel: number;
}

// Each lane segment gets illustrative traffic. A fixed number of competing
// slots bounds traffic memory without giving the first roads in a tile priority.
const maxCars = 384;
function traffic(
  tile: Tile,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  length: number,
  size: number,
  rank: number,
) {
  if (length < 17 || rank === 0 || size < 4.3) return;
  const tx = (bx - ax) / length,
    ty = (by - ay) / length;
  const width = extent * tile.metre;
  const count = Math.max(1, Math.floor(length / (rank >= 2 ? 46 : 76)));
  const slot = length / count;
  const lanes = size >= 5.1 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const middle = (i + 0.5) * slot;
    const x = ax + tx * middle,
      y = ay + ty * middle;
    if (x < 0 || x >= width || y < 0 || y >= width) continue;
    const key = hash(
      tile.x * extent + Math.round(x / tile.metre),
      tile.y * extent + Math.round(y / tile.metre),
    );
    for (let lane = 0; lane < lanes; lane++) {
      const bits = mix(key ^ lane);
      if (unit(bits) > slot / (rank >= 2 ? 72 : 160)) continue;
      const index = bits % maxCars;
      if ((tile.traffic[index]?.bits ?? Infinity) <= bits) continue;
      const sign = lane ? -1 : 1;
      const dx = tx * sign,
        dy = ty * sign;
      const across = lanes === 2 ? size / 4 : 0;
      tile.traffic[index] = { bits, east: x - dy * across, south: y + dx * across, dx, dy, travel: slot - 8 };
    }
  }
}

function car(out: Stream, { east, south, dx, dy, travel, bits }: Car) {
  const seed = unit(mix(bits ^ 29));
  const h = 1.38 + 0.36 * seed;
  const put = (a: number, b: number, z: number, style: number) => {
    const along = a * (1.9 + 0.45 * seed),
      across = b * 0.89;
    out.put(
      east + along * dx - across * dy,
      south + along * dy + across * dx,
      z,
      9,
      style,
      seed,
      dx * travel,
      dy * travel,
    );
  };
  const face = (a: number, b: number, c: number, d: number, style: number) => {
    put(a, b, 0, style);
    put(c, d, 0, style);
    put(c, d, h, style);
    put(a, b, 0, style);
    put(c, d, h, style);
    put(a, b, h, style);
  };
  face(-1, -1, 1, -1, 0);
  face(1, -1, 1, 1, 2);
  face(1, 1, -1, 1, 0);
  face(-1, 1, -1, -1, 3);
  put(-1, -1, h, 1);
  put(1, -1, h, 1);
  put(1, 1, h, 1);
  put(-1, -1, h, 1);
  put(1, 1, h, 1);
  put(-1, 1, h, 1);
}

// A joined ribbon. A bounded miter avoids long spikes at acute junctions.
function road(feature: Feature, tile: Tile, output: Stream) {
  const { style, size } = feature;
  if (!(size > 0)) return;
  const half = size / 2,
    m = tile.metre;
  for (const path of feature.rings) {
    if (path.length < 4 || path.length % 2) continue;
    const seed = identity(feature.id, tile, path[0] as number, path[1] as number);
    const loop = path[0] === path.at(-2) && path[1] === path.at(-1);
    let u = 0,
      px = 0,
      py = 0,
      ox = 0,
      oy = 0,
      nx = 0,
      ny = 0;
    for (let i = 0; i < path.length; i += 2) {
      const x = (path[i] as number) * m,
        y = (path[i + 1] as number) * m;
      if (!Number.isFinite(x) || !Number.isFinite(y)) break;
      if (i > 0 && x === px && y === py) continue;
      if (i === 0 && loop) {
        const dx = x - (path.at(-4) as number) * m,
          dy = y - (path.at(-3) as number) * m;
        const inv = 1 / (Math.hypot(dx, dy) || 1);
        nx = -dy * inv;
        ny = dx * inv;
      }
      let next = i + 2;
      while (next < path.length && path[next] === path[i] && path[next + 1] === path[i + 1]) next += 2;
      if (next === path.length && loop) next = 2;
      let rx = nx,
        ry = ny;
      if (next < path.length) {
        const dx = (path[next] as number) * m - x,
          dy = (path[next + 1] as number) * m - y;
        const inv = 1 / (Math.hypot(dx, dy) || 1);
        rx = -dy * inv;
        ry = dx * inv;
      }
      const projection = 1 + nx * rx + ny * ry;
      const gain = half / Math.max(projection, 0.4);
      const ex = projection < 0.05 ? rx * half : (nx + rx) * gain;
      const ey = projection < 0.05 ? ry * half : (ny + ry) * gain;
      if (i > 0) {
        const v = u + Math.hypot(x - px, y - py);
        if (tile.z >= detail) traffic(tile, px, py, x, y, v - u, size, style & 3);
        // Historical scenes may supply the street and vegetation together.
        // Reserve the exact mitered road quad before the planting pass.
        if (tile.crowns)
          canopy(
            [
              (px - ox) / m,
              (py - oy) / m,
              (x - ex) / m,
              (y - ey) / m,
              (x + ex) / m,
              (y + ey) / m,
              (px + ox) / m,
              (py + oy) / m,
            ],
            [],
            2,
            tile,
            output,
          );
        output.put(px - ox, py - oy, 0, 4, style, seed, u, -1);
        output.put(x - ex, y - ey, 0, 4, style, seed, v, -1);
        output.put(x + ex, y + ey, 0, 4, style, seed, v, 1);
        output.put(px - ox, py - oy, 0, 4, style, seed, u, -1);
        output.put(x + ex, y + ey, 0, 4, style, seed, v, 1);
        output.put(px + ox, py + oy, 0, 4, style, seed, u, 1);
        u = v;
      }
      px = x;
      py = y;
      ox = ex;
      oy = ey;
      nx = rx;
      ny = ry;
    }
  }
}

// Candidate centres live in a global lattice anchored at the first detailed
// zoom. Finer tiles visit a subset of precisely those centres. Clip to the
// footprint by even-odd crossing, including all holes. A pitch stays open.
function canopy(points: number[], holes: number[], style: number, tile: Tile, out: Stream) {
  const crowns = tile.crowns;
  if (!crowns) return;
  const span = 2 ** (tile.z - (detail - 1));
  const cells = Math.min(224, Math.round(width(detail - 1, Math.floor(tile.y / span)) / 11)) / span;
  if (!cells) return;
  const left = cells * tile.x,
    top = cells * tile.y;
  const step = extent / cells;
  let minX = extent,
    maxX = 0,
    minY = extent,
    maxY = 0;
  const end = holes.length ? (holes[0] as number) * 2 : points.length;
  for (let i = 0; i < end; i += 2) {
    const x = points[i] as number,
      y = points[i + 1] as number;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const edge: number[] = [];
  for (let row = Math.floor(top + minY / step); row <= top + maxY / step; row++) {
    const base = (row - top) * step;
    edge.length = 0;
    for (let k = 0; k <= holes.length; k++) {
      const start = k === 0 ? 0 : (holes[k - 1] as number) * 2;
      const stop = k === holes.length ? points.length : (holes[k] as number) * 2;
      for (let i = start, j = stop - 2; i < stop; j = i, i += 2) {
        const y = points[i + 1] as number,
          v = points[j + 1] as number;
        if (Math.max(y, v) <= base || Math.min(y, v) >= base + step || y === v) continue;
        const x = points[i] as number;
        edge.push(x, y, v, ((points[j] as number) - x) / (v - y));
      }
    }
    for (let col = Math.floor(left + minX / step); col <= left + maxX / step; col++) {
      const bits = hash(col, row);
      if (unit(bits) > (style === 0 ? 0.29 : 0.89) || crowns.has(bits)) continue;
      const x = (col - left + 0.12 + 0.76 * unit(mix(bits ^ 17))) * step;
      const y = base + (0.12 + 0.76 * unit(mix(bits ^ 29))) * step;
      if (x < 0 || x >= extent || y < 0 || y >= extent) continue;
      let inside = false;
      for (let i = 0; i < edge.length; i += 4) {
        const a = edge[i + 1] as number,
          b = edge[i + 2] as number;
        if (a > y !== b > y && x < (edge[i] as number) + (y - a) * (edge[i + 3] as number)) inside = !inside;
      }
      if (!inside) continue;
      crowns.add(bits);
      if (style === 2) continue;
      const seed = unit(mix(bits ^ 47)),
        h = (style === 1 ? 7 : 4) + seed * 8;
      const east = x * tile.metre,
        south = y * tile.metre;
      out.put(east, south, h, 8, style, seed, -1, 0);
      out.put(east, south, h, 8, style, seed, 1, 0);
      out.put(east, south, h, 8, style, seed, 1, 1);
      out.put(east, south, h, 8, style, seed, -1, 0);
      out.put(east, south, h, 8, style, seed, 1, 1);
      out.put(east, south, h, 8, style, seed, -1, 1);
    }
  }
}

export function mesh(
  features: Feature[],
  z: number,
  x: number,
  y: number,
): { flat: Float32Array; houses: Float32Array } {
  const greenery = z >= detail - 1 && features.some((f) => f.kind === 'park' && f.style !== 2);
  const tile: Tile = {
    z,
    x,
    y,
    metre: width(z, y) / extent,
    crowns: greenery ? new Set<number>() : undefined,
    traffic: [],
  };
  const base = new Stream(),
    solids = new Stream(),
    details = new Stream();
  // Reserve tree candidates under separate water and pitch polygons before
  // visiting enclosing parks. Paint the reserved areas after the parks.
  const protectedGround = new Stream();
  for (const f of features)
    if (f.kind === 'park' && f.style === 2) polygons(f, tile, protectedGround, details);
  for (const f of features) if (f.kind === 'water') polygons(f, tile, protectedGround, details);
  for (const f of features) if (f.kind === 'land') polygons(f, tile, base, details);
  const streets = new Stream();
  // Bridges have the topmost style numbers and always cross ordinary roads.
  for (let style = 0; style < 8; style++) {
    for (const feature of features)
      if (feature.kind === 'road' && feature.style === style) road(feature, tile, streets);
  }
  for (const f of features) if (f.kind === 'park' && f.style !== 2) polygons(f, tile, base, details);
  for (const trip of tile.traffic) if (trip) car(details, trip);
  const flat = new Float32Array(base.length + protectedGround.length + streets.length);
  base.write(flat, 0);
  protectedGround.write(flat, base.length);
  streets.write(flat, base.length + protectedGround.length);
  for (const feature of landmarks(features, z, x, y))
    if (feature.kind === 'building') polygons(feature, tile, solids, details);
  // A shadow is a second projection of the same roof and wall vertices.
  // Keeping this transfer single-copy halves the biggest city buffers.
  const houses = new Float32Array(solids.length + details.length);
  solids.write(houses, 0);
  details.write(houses, solids.length);
  return { flat, houses };
}
