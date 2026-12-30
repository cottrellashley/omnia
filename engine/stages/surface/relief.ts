import { Retry } from './retry.ts';

/** Metres in Web Mercator order, west to east in each row, with north first. */
export type ReadRelief = (z: number, x: number, y: number, signal: AbortSignal) => Promise<Float32Array>;

const SIDE = 256;
export const RELIEF_SIZE = SIDE + 2;
export const RELIEF_LAYERS = 64;
// Three vec4 heads, then three grids of six rows, each row padded to two vec4s.
export const RELIEF_FLOATS = 12 + 3 * 6 * 8;

const IN_FLIGHT = 6;
const FADE = 320;
const MAX_Z = 14;
const TAU = 2 * Math.PI;

interface Tile {
  readonly z: number;
  readonly x: number;
  readonly y: number;
  readonly key: number;
}

interface Held extends Tile {
  readonly metres: Float32Array;
  readonly layer: number;
  since: number;
  fresh: boolean;
}

interface Grid {
  readonly z: number;
  readonly left: number;
  readonly top: number;
  readonly weight: number;
}

function finite(metres: Float32Array) {
  for (let i = 0; i < metres.length; i++) if (!Number.isFinite(metres[i])) return false;
  return true;
}

function ease(t: number) {
  const a = Math.max(0, Math.min(1, t));
  return a * a * (3 - 2 * a);
}

function wrap(x: number, n: number) {
  return x - Math.floor(x / n) * n;
}

// Keys for one level occupy [n², 2n²). Only longitude wraps.
function keyOf(n: number, x: number, y: number) {
  return y < 0 || y >= n ? -1 : n * (n + y) + wrap(x, n);
}

/**
 * Every grid covers the middle six by six tiles. The largest side of the picture spans at most
 * 4.5 of the finest tiles. Start blending before the middle grid drops below 500 samples across.
 * Consecutive zoom intervals share two grids, with matching weights at the handover.
 */
function around(u: number, v: number, across: number, aspect: number, amount: number, lead: number) {
  const longest = across / Math.min(1, aspect);
  const zoom = Math.min(MAX_Z, Math.max(2, Math.log2(2.25 / longest)));
  const fine = Math.min(MAX_Z, Math.floor(zoom) + 1);
  const grids: Grid[] = [];
  const tiles = new Map<number, Tile & { rank: number }>();
  for (let z = fine - 2; z <= fine; z++) {
    const n = 2 ** z;
    const left = Math.round(u * n) - 3;
    const top = Math.round(v * n) - 3;
    const weight = z === fine ? ease(zoom + 1 - z) : 1;
    grids.push({ z, left, top, weight: amount * weight });
    // Ask for the visible rectangle, with a little lead for panning. Within each level read the
    // middle first. The margin comes after the visible parts of all levels.
    for (let y = Math.max(0, top); y < Math.min(n, top + 6); y++) {
      const dy = Math.abs(y + 0.5 - v * n);
      const outsideY = dy - (n * across) / (2 * aspect) - 0.5;
      if (outsideY > 0.2) continue;
      for (let x = left; x < left + 6; x++) {
        const dx = Math.abs(x + 0.5 - u * n);
        const outside = Math.max(outsideY, dx - (n * across) / 2 - 0.5);
        if (outside > 0.2) continue;
        const rank = 20 * z + dx * dx + dy * dy + (outside > 0.02 ? 80 : 0);
        const key = keyOf(n, x, y);
        if (rank < (tiles.get(key)?.rank ?? Infinity)) tiles.set(key, { z, x: wrap(x, n), y, key, rank });
      }
    }
  }
  // Ask for the immediate parent and the level we expect to need when an answer can be
  // fully visible. At a seam the shader needs the adjacent tiles as well as the centre.
  if (lead > 0) {
    for (const z of new Set([Math.max(0, fine - 2 - lead), fine - 3])) {
      const n = 2 ** z;
      const middle = z === fine - 3;
      for (const [i, j] of support(n, u, v, 64)) {
        const x = wrap(i, n);
        const key = keyOf(n, x, j);
        if (key < 0) continue;
        const rank = 20 * (fine - 2) + (middle ? 12 : 2);
        tiles.set(key, { z, x, y: j, key, rank });
      }
    }
  }
  return { grids, want: [...tiles.values()].sort((a, b) => a.rank - b.rank) };
}

/** Match the two axial joins in local_relief, including its single-precision sub-tile offset. */
function support(n: number, u: number, v: number, join: number) {
  const x = Math.round(u * n) - 3;
  const y = Math.round(v * n) - 3;
  const a = Math.fround(u * n - x);
  const b = Math.fround(v * n - y);
  const i = x + Math.floor(a);
  const j = y + Math.floor(b);
  const cells: [number, number][] = [[i, j]];
  if (Math.abs(a - Math.round(a)) * SIDE < join) cells.push([i + (a % 1 < 0.5 ? -1 : 1), j]);
  if (Math.abs(b - Math.round(b)) * SIDE < join) cells.push([i, j + (b % 1 < 0.5 ? -1 : 1)]);
  return cells;
}

/** The one extra texel on each side lets the hardware filter across layer boundaries. */
function bordered(tile: Held, neighbour: (dx: number, dy: number) => Held | undefined) {
  const { metres } = tile;
  const end = SIDE - 1;
  const stride = RELIEF_SIZE;
  const out = new Float32Array(stride * stride);
  const left = neighbour(-1, 0)?.metres;
  const right = neighbour(1, 0)?.metres;
  const above = neighbour(0, -1)?.metres;
  const below = neighbour(0, 1)?.metres;
  for (let i = 0; i < SIDE; i++) {
    const start = i * SIDE;
    const row = (i + 1) * stride;
    out.set(metres.subarray(start, start + SIDE), row + 1);
    out[row] = (left?.[start + end] ?? metres[start]) as number;
    out[row + stride - 1] = (right?.[start] ?? metres[start + end]) as number;
  }
  out.set((above ?? metres).subarray(above ? end * SIDE : 0, above ? SIDE * SIDE : SIDE), 1);
  const last = (SIDE + 1) * stride;
  out.set((below ?? metres).subarray(below ? 0 : end * SIDE, below ? SIDE : SIDE * SIDE), last + 1);
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) {
      const corner = (dx < 0 ? 0 : SIDE + 1) + (dy < 0 ? 0 : last);
      const source = (dx < 0 ? end : 0) + (dy < 0 ? end * SIDE : 0);
      out[corner] = (neighbour(dx, dy)?.metres[source] ?? out[corner - dy * stride - dx]) as number;
    }
  }
  return out;
}

/**
 * A bounded set of layers over the same ground at three scales. The reader is optional to the
 * picture. It never writes a layer from a promise, since the previous frame may still be using it.
 */
export class Relief {
  private readonly read: ReadRelief;
  private readonly upload: (layer: number, metres: Float32Array) => void;
  private readonly wake: () => void;
  private readonly held = new Map<number, Held>();
  private readonly pending = new Map<number, AbortController>();
  private readonly answers = new Map<number, { metres: Float32Array | undefined; started: number }>();
  private readonly retry = new Map<number, Retry>();
  private readonly block = new Float32Array(RELIEF_FLOATS);
  private stopped = false;
  private width = Infinity;
  private latency = 120;
  private lead = 0;
  private leavingUntil = -Infinity;
  private fadingUntil = -Infinity;
  private last = -Infinity;

  constructor(read: ReadRelief, upload: (layer: number, metres: Float32Array) => void, wake = () => {}) {
    this.read = read;
    this.upload = upload;
    this.wake = wake;
  }

  /** The visitor can already interact while the next height page is in flight. */
  get waiting(): boolean {
    return !this.stopped && this.pending.size > 0;
  }

  get degraded(): boolean {
    return this.retry.size > 0;
  }

  reconnect() {
    for (const retry of this.retry.values()) retry.reconnect();
  }

  /** The run loop checks this even when the visitor is stationary. Once all read slots are
   * occupied, the next response will wake it again. No continuous redraw while offline. */
  dirty(now: number): boolean {
    if (this.stopped) return false;
    if (this.answers.size || Math.min(now, this.last) < this.fadingUntil) return true;
    if (this.pending.size < IN_FLIGHT) {
      for (const [key, retry] of this.retry) if (!this.pending.has(key) && retry.due(now)) return true;
    }
    return false;
  }

  /** Angles in radians, horizontal width and radius in metres, aspect width/height and clock in ms. */
  update(lon: number, lat: number, width: number, aspect: number, radius: number, now: number): Float32Array {
    const block = this.block;
    block.fill(0, 0, 12);
    block.fill(-1, 12);
    const elapsed = now - this.last;
    this.last = now;
    this.fadingUntil = -Infinity;
    const span = width / radius;
    const v = 0.5 - Math.asinh(Math.tan(lat)) / TAU;
    const amount = ease((0.45 - span) / 0.18);
    if (
      this.stopped ||
      !(
        amount > 0 &&
        width > 0 &&
        radius > 0 &&
        aspect > 0 &&
        v >= 0 &&
        v < 1 &&
        Math.abs(lat) < Math.PI / 2
      ) ||
      !Number.isFinite(lon + aspect)
    ) {
      this.cancel(new Set());
      this.width = Infinity;
      this.lead = 0;
      return block;
    }
    if (width > this.width * 1.001) {
      const speed = Math.log2(width / this.width) / Math.max(elapsed, 1);
      this.lead = Math.min(4, Math.max(1, Math.round(speed * (this.latency + FADE))));
      this.leavingUntil = now + FADE;
    } else if (width < this.width || now >= this.leavingUntil) this.lead = 0;
    this.width = width;
    // Keep the eye and the grid origin in the same turn, including exactly +π.
    const u = 0.5 + lon / TAU;
    const across = span / (TAU * Math.cos(lat));
    const { grids, want } = around(u, v, across, aspect, amount, this.lead);
    // Reserve the last visible footprint before admitting replies. This also bounds speculative
    // reads plus the retained footprint to the existing number of layers.
    const keep = new Set<number>();
    const visible = this.handover(grids, u, v, now, keep);
    for (const { key } of want) {
      if (keep.size >= RELIEF_LAYERS) break;
      keep.add(key);
    }
    this.cancel(keep);
    for (const tile of want) {
      const { key } = tile;
      if (!keep.has(key)) continue;
      const held = this.held.get(key);
      if (held) {
        this.held.delete(key);
        this.held.set(key, held);
      } else {
        const answer = this.answers.get(key);
        if (!answer) continue;
        if (answer.metres) {
          this.retry.delete(key);
          this.latency += 0.2 * (Math.max(0, now - answer.started) - this.latency);
          this.admit(tile, answer.metres, keep);
        } else {
          const retry = this.retry.get(key) ?? new Retry();
          retry.fail(now);
          this.retry.set(key, retry);
        }
      }
    }
    this.answers.clear();
    for (const tile of want) {
      if (this.pending.size >= IN_FLIGHT) break;
      if (
        !keep.has(tile.key) ||
        this.held.has(tile.key) ||
        this.pending.has(tile.key) ||
        this.retry.get(tile.key)?.due(now) === false
      )
        continue;
      this.ask(tile);
    }
    for (const [i, grid] of visible.entries()) this.write(grid, i, now);
    return block;
  }

  destroy() {
    this.stopped = true;
    this.cancel(new Set());
    this.held.clear();
  }

  /** The shader composites three grids in order. During a gap the first is the last usable
   * footprint, and the other two carry the incoming levels. The requests stay independent. */
  private handover(grids: Grid[], u: number, v: number, now: number, keep: Set<number>): Grid[] {
    const [first, middle, fine] = grids as [Grid, Grid, Grid];
    const fallback = this.backing(first.z, u, v, now);
    if (fallback === undefined) return grids;
    const amount = first.weight;
    const n = 2 ** fallback;
    const left = Math.round(u * n) - 3;
    const top = Math.round(v * n) - 3;
    for (const tile of this.held.values()) {
      if (tile.z === fallback && wrap(tile.x - left, n) < 6 && tile.y >= top && tile.y < top + 6)
        keep.add(tile.key);
    }
    const underlay = { z: fallback, left, top, weight: amount };
    if (fallback === fine.z) {
      // The outgoing finest grid is now the underlay. Give its nominal contribution back
      // to it by fading the lower resolutions in with the complementary zoom weight.
      const weight = amount - fine.weight;
      return [underlay, { ...first, weight }, { ...middle, weight }];
    }
    const stalled = (z: number) => {
      const n = 2 ** z;
      return support(n, u, v, 18).some(([x, y]) => {
        const key = keyOf(n, x, y);
        return this.retry.has(key) && !this.answers.has(key);
      });
    };
    if (fallback > fine.z) {
      // Complete a partly faded tile before dropping it, even if the camera has crossed
      // another boundary. Its contribution depends on both arrival and zoom.
      const partial = this.arrival(fine.z, u, v, now, 18);
      if (partial > 0) {
        const target = stalled(middle.z) ? first : middle;
        return [underlay, { ...fine, weight: amount }, { ...target, weight: amount - fine.weight * partial }];
      }
    }
    if (stalled(first.z)) return [underlay, middle, fine];
    // A fast inward flight can pass a parent while it is still fading. Keep that parent
    // between the older survey and the first destination tile until the handover finishes.
    for (let z = first.z - 1; z > fallback; z--) {
      if (!this.arrival(z, u, v, now, 18)) continue;
      const n = 2 ** z;
      for (const [x, y] of support(n, u, v, 18)) keep.add(keyOf(n, x, y));
      return [
        underlay,
        { z, left: Math.round(u * n) - 3, top: Math.round(v * n) - 3, weight: amount },
        first,
      ];
    }
    return [underlay, first, middle];
  }

  /** A jump can outrun every parent. Keep a ready child in its own coordinates underneath
   * the arriving grids, never stretching its footprint. Release it only after the next survey
   * covers the eye including the joins, in either direction of travel. */
  private backing(first: number, u: number, v: number, now: number) {
    const ready = (z: number, join = 64) => this.arrival(z, u, v, now, join) === 1;
    if (ready(first) || ready(first + 1, 18)) return;
    for (let z = first - 1; z >= 0; z--) if (ready(z)) return z;
    for (let z = first + 2; z <= MAX_Z; z++) if (ready(z)) return z;
    return undefined;
  }

  private arrival(z: number, u: number, v: number, now: number, join: number) {
    const n = 2 ** z;
    let since = -Infinity;
    for (const [x, y] of support(n, u, v, join))
      since = Math.max(since, this.held.get(keyOf(n, x, y))?.since ?? Infinity);
    return ease((now - since) / FADE);
  }

  private cancel(keep: ReadonlySet<number>) {
    for (const [key, controller] of this.pending) {
      if (keep.has(key)) continue;
      this.pending.delete(key);
      controller.abort();
    }
    for (const key of this.answers.keys()) if (!keep.has(key)) this.answers.delete(key);
    for (const key of this.retry.keys()) if (!keep.has(key)) this.retry.delete(key);
  }

  private ask({ z, x, y, key }: Tile) {
    const started = this.last;
    const request = new AbortController();
    this.pending.set(key, request);
    const finish = (metres?: Float32Array) => {
      if (request.signal.aborted) return;
      this.pending.delete(key);
      const valid = metres instanceof Float32Array && metres.length === SIDE * SIDE && finite(metres);
      this.answers.set(key, { metres: valid ? metres : undefined, started });
      this.wake();
    };
    try {
      this.read(z, x, y, request.signal).then(finish, () => finish());
    } catch {
      finish();
    }
  }

  private neighbours({ x, y, z }: Tile) {
    return (dx: number, dy: number) => this.held.get(keyOf(2 ** z, x + dx, y + dy));
  }

  private invalidate(tile: Tile) {
    const neighbour = this.neighbours(tile);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const one = neighbour(dx, dy);
        if (one) one.fresh = false;
      }
    }
  }

  private admit(tile: Tile, metres: Float32Array, keep: ReadonlySet<number>) {
    let layer = this.held.size;
    if (layer >= RELIEF_LAYERS) {
      for (const old of this.held.values()) {
        if (keep.has(old.key)) continue;
        layer = old.layer;
        this.held.delete(old.key);
        this.invalidate(old);
        break;
      }
    }
    this.held.set(tile.key, { ...tile, layer, metres, since: Infinity, fresh: false });
    this.invalidate(tile);
  }

  private write({ left, top, weight, z }: Grid, i: number, now: number) {
    const n = 2 ** z;
    this.block.set([n, left, top, weight], 4 * i);
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 6; x++) {
        const tile = this.held.get(keyOf(n, left + x, top + y));
        if (!tile) continue;
        const neighbour = this.neighbours(tile);
        if (!tile.fresh) {
          this.upload(tile.layer, bordered(tile, neighbour));
          tile.fresh = true;
        }
        const missing =
          Number(x === 0 || !neighbour(-1, 0)) +
          2 * Number(x === 5 || !neighbour(1, 0)) +
          4 * Number(y === 0 || !neighbour(0, -1)) +
          8 * Number(y === 5 || !neighbour(0, 1));
        tile.since = Math.min(now, tile.since);
        const arrival = ease((now - tile.since) / FADE);
        if (arrival < 1) this.fadingUntil = Math.max(this.fadingUntil, tile.since + FADE);
        this.block[12 + i * 48 + y * 8 + x] = missing * RELIEF_LAYERS + tile.layer + arrival * 0.5;
      }
    }
  }
}
