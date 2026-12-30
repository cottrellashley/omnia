import type { Chip } from '../../gpu/chip.ts';
import { makeTexturePool } from '../../gpu/pools.ts';

/** Cell centres west to east and north to south, in the coordinates of the carrier. */
export interface Raster {
  readonly columns: number;
  readonly rows: number;
  readonly read: (signal: AbortSignal) => Promise<Uint8Array>;
}
export interface Ages extends Raster {
  readonly firstDay: number;
  readonly stepDays: number;
  readonly count: number;
}

/** Bracket the requested instant directly. Reversing or skipping dates uses the same two maps. */
export function bracket(
  { firstDay, stepDays, count }: Pick<Ages, 'firstDay' | 'stepDays' | 'count'>,
  day: number,
) {
  const position = (day - firstDay) / stepDays;
  const at = Math.max(0, Math.min(count - 1, position));
  const lower = Math.floor(at);
  return {
    lower,
    upper: Math.min(lower + 1, count - 1),
    blend: at - lower,
    confidence: Math.max(0, 1 - Math.abs(position - at)),
  };
}

/** Separate value and weight so interpolation over an unknown cell cannot create a summit. */
export function heightsWithWeights(source: Uint8Array) {
  const both = new Uint8Array(2 * source.length);
  for (let i = 0; i < source.length; i++) {
    const height = source[i];
    if (height === undefined || height === 255) continue;
    both[i * 2] = height;
    both[i * 2 + 1] = 255;
  }
  return both;
}

/** Start a single optional download on first use. Its result can only enter at a frame boundary. */
function lazy(source: Raster | undefined, bytes: number) {
  let status: 'cold' | 'busy' | 'held' | 'failed' = 'cold';
  let stored: Uint8Array | undefined;
  const request = new AbortController();
  let arrived = Infinity;
  let more = false;
  return {
    stop() {
      request.abort();
      stored = undefined;
    },
    get waiting() {
      return status === 'busy';
    },
    get dirty() {
      return more || (status === 'held' && arrived === Infinity);
    },
    use(now: number) {
      if (source && status === 'cold') {
        status = 'busy';
        source.read(request.signal).then(
          (block) => {
            if (request.signal.aborted) return;
            if (block.length !== bytes) {
              status = 'failed';
              return;
            }
            stored = block;
            status = 'held';
          },
          () => {
            status = 'failed';
          },
        );
      }
      if (!stored) return;
      arrived = Math.min(now, arrived);
      const amount = Math.min(1, (now - arrived) / 340);
      more = amount < 1;
      return { stored, amount };
    },
  };
}

/** The global survey stays resident. Only two neighbouring ages occupy chip memory. */
export function makeAtlas(chip: Chip, base?: Raster, ages?: Ages) {
  const globe = makeTexturePool(chip, 'whole height survey', {
    slots: 1,
    width: base?.columns ?? 1,
    height: base?.rows ?? 1,
    format: 'rg8unorm',
  });
  const past = makeTexturePool(chip, 'dated land heights', {
    slots: 2,
    width: ages?.columns ?? 1,
    height: ages?.rows ?? 1,
    format: 'rg8unorm',
  });
  const area = ages ? ages.columns * ages.rows : 0;
  const current = lazy(base, base ? base.columns * base.rows * 2 : 0);
  const older = lazy(ages, area * (ages?.count ?? 0));
  let written = false;
  let ancient = false;
  const positions = [-1, -1];
  void chip.device.lost.then(() => {
    current.stop();
    older.stop();
  });
  return {
    entries: [
      { binding: 23, resource: globe.texture.createView({ dimension: '2d' }) },
      { binding: 24, resource: past.texture.createView({ dimension: '2d-array' }) },
      {
        binding: 25,
        resource: chip.device.createSampler({
          addressModeU: 'repeat',
          magFilter: 'linear',
          minFilter: 'linear',
        }),
      },
    ],
    get waiting() {
      return current.waiting || (ancient && older.waiting);
    },
    get dirty() {
      return current.dirty || (ancient && older.dirty);
    },
    take(now: number, day: number, old: boolean) {
      const survey = current.use(now);
      if (survey && !written) {
        globe.write(0, new Uint8Array(survey.stored));
        written = true;
      }
      const weights = [survey?.amount ?? 0, 0, 0, 0];
      ancient = old;
      if (!old || !ages) return weights;
      const { lower, upper, blend, confidence } = bracket(ages, day);
      weights[3] = lower + blend;
      if (!confidence) {
        ancient = false;
        return weights;
      }
      const maps = older.use(now);
      if (maps) {
        for (const n of [lower, upper]) {
          const slot = n % 2;
          if (positions[slot] === n) continue;
          past.write(slot, heightsWithWeights(maps.stored.subarray(n * area, (n + 1) * area)));
          positions[slot] = n;
        }
        weights[1] = confidence * maps.amount;
        weights[2] = lower % 2 === 0 ? blend : 1 - blend;
      }
      return weights;
    },
  };
}
