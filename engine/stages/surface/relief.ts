/** Metres in Web Mercator order, west to east in each row, with north first. */
export type ReadRelief = (z: number, x: number, y: number, signal: AbortSignal) => Promise<Float32Array>;

const SIDE = 256;
export const RELIEF_SIZE = SIDE + 2;
export const RELIEF_LAYERS = 64;
// Three vec4 heads, then three grids of six rows, each row padded to two vec4s.
export const RELIEF_FLOATS = 12 + 3 * 6 * 8;

const IN_FLIGHT = 6;
const FADE = 320;
const RETRY = 15_000;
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
function around(u: number, v: number, across: number, aspect: number, amount: number, leaving: boolean) {
  const longest = across / Math.min(1, aspect);
  const zoom = Math.min(14, Math.max(2, Math.log2(2.25 / longest)));
  const fine = Math.min(14, Math.floor(zoom) + 1);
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
  // While pulling away, start the next coarser tile before crossing a level boundary.
  if (leaving && fine > 2) {
    const z = fine - 3;
    const n = 2 ** z;
    const x = wrap(Math.floor(u * n), n);
    const y = Math.floor(v * n);
    const key = keyOf(n, x, y);
    if (key >= 0) tiles.set(key, { z, x, y, key, rank: 20 * (fine - 1) + 12 });
  }
  return { grids, want: [...tiles.values()].sort((a, b) => a.rank - b.rank).slice(0, RELIEF_LAYERS) };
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
  private readonly answers = new Map<number, Float32Array | undefined>();
  private readonly retry = new Map<number, number>();
  private readonly block = new Float32Array(RELIEF_FLOATS);
  private stopped = false;
  private width = Infinity;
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

  /** Draw one last picture even if a sleeping tab missed the end of the fade. */
  dirty(now: number): boolean {
    return !this.stopped && (this.answers.size > 0 || Math.min(now, this.last) < this.fadingUntil);
  }

  /** Angles in radians, horizontal width and radius in metres, aspect width/height and clock in ms. */
  update(lon: number, lat: number, width: number, aspect: number, radius: number, now: number): Float32Array {
    const block = this.block;
    block.fill(0, 0, 12);
    block.fill(-1, 12);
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
      return block;
    }
    if (width > this.width * 1.001) this.leavingUntil = now + 280;
    this.width = width;
    // Keep the eye and the grid origin in the same turn, including exactly +π.
    const u = 0.5 + lon / TAU;
    const across = span / (TAU * Math.cos(lat));
    const { grids, want } = around(u, v, across, aspect, amount, now < this.leavingUntil);
    const keep = new Set(want.map(({ key }) => key));
    this.cancel(keep);
    for (const tile of want) {
      const { key } = tile;
      const held = this.held.get(key);
      if (held) {
        this.held.delete(key);
        this.held.set(key, held);
      } else if (this.answers.has(key)) {
        const metres = this.answers.get(key);
        if (metres) this.admit(tile, metres, keep);
        else this.retry.set(key, now + RETRY);
      }
    }
    this.answers.clear();
    for (const tile of want) {
      if (this.pending.size >= IN_FLIGHT) break;
      if (
        this.held.has(tile.key) ||
        this.pending.has(tile.key) ||
        (this.retry.get(tile.key) ?? -Infinity) > now
      )
        continue;
      this.ask(tile);
    }
    // A jump across many levels may have no overlap at all. Keep an older parent over the middle
    // while the new first grid loads, instead of dropping straight back to an unshaded globe.
    const first = grids[0] as Grid;
    const centre = (n: number) => keyOf(n, Math.floor(u * n), Math.floor(v * n));
    const ready = (key: number) => (this.held.get(key)?.since ?? Infinity) + FADE <= now;
    const key = centre(2 ** first.z);
    if (!ready(key) && !ready(centre(2 ** (first.z + 1)))) {
      for (let z = first.z - 1; z >= 0; z--) {
        const n = 2 ** z;
        if (!ready(centre(n))) continue;
        const parent = { z, left: Math.round(u * n) - 3, top: Math.round(v * n) - 3, weight: amount };
        // Leave the finest grid in reserve during the first fade. Its own fade begins when
        // it first appears, even when its data was already in memory. A failed grid can be skipped.
        if (this.retry.has(key)) grids[0] = parent;
        else {
          grids.pop();
          grids.unshift(parent);
        }
        break;
      }
    }
    for (const [i, grid] of grids.entries()) this.write(grid, i, now);
    return block;
  }

  destroy() {
    this.stopped = true;
    this.cancel(new Set());
    this.held.clear();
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
    const request = new AbortController();
    this.pending.set(key, request);
    const finish = (metres?: Float32Array) => {
      if (request.signal.aborted) return;
      this.pending.delete(key);
      this.answers.set(key, metres?.length === SIDE * SIDE ? metres : undefined);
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
