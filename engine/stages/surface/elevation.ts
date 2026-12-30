import { dot } from '../../../contract/directions.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeBufferPool, makeTexturePool } from '../../gpu/pools.ts';
import type { Plan } from '../../plan/plan.ts';
import { type Ages, makeAtlas, type Raster } from './atlas.ts';
import { RELIEF_FLOATS, RELIEF_LAYERS, RELIEF_SIZE, type ReadRelief, Relief } from './relief.ts';

export interface ElevationSource {
  readonly thing: string;
  readonly read: ReadRelief;
  readonly survey?: Raster;
  readonly ages?: Ages;
}

/** Shared by the ball and the pass that weighs its cover. The last vectors carry the local frame and the two maps in time. */
export function makeElevation(chip: Chip, source?: ElevationSource) {
  // Do not allocate or bind placeholder textures for a renderer whose
  // worlds have no height source. Its pipelines omit survey sampling.
  if (!source) return { entries: [], degraded: false, waiting: false, hasMore: false, take: () => false };
  const atlas = source.survey || source.ages ? makeAtlas(chip, source.survey, source.ages) : undefined;
  const data = new Float32Array(RELIEF_FLOATS + 32);
  const frame = data.subarray(RELIEF_FLOATS);
  const grid = makeBufferPool(chip, 'height survey index', {
    slots: 1,
    bytes: data.byteLength,
    usage: GPUBufferUsage.UNIFORM,
  });
  const size = RELIEF_SIZE;
  const heights = makeTexturePool(chip, 'height survey', {
    slots: RELIEF_LAYERS,
    width: size,
    height: size,
    format: 'rg8unorm',
  });
  // High and low bytes are decoded before filtering. A half metre
  // step leaves room for both deep valleys and high peaks above the datum.
  const bytes = new Uint8Array(size * size * 2);
  const relief = new Relief(source.read, (layer, values) => {
    for (let i = 0; i < values.length; i++) {
      const value = Math.max(0, Math.min(65535, Math.round((values[i] ?? 0) * 2) + 32768));
      bytes[2 * i] = value >>> 8;
      bytes[2 * i + 1] = value;
    }
    heights.write(layer, bytes);
  });
  const reconnect = () => {
    atlas?.reconnect();
    relief.reconnect();
  };
  globalThis.addEventListener?.('online', reconnect);
  void chip.device.lost.then(() => {
    globalThis.removeEventListener?.('online', reconnect);
    relief.destroy();
  });
  const entries = [
    ...(atlas?.entries ?? []),
    { binding: 20, resource: grid.at(0) },
    { binding: 21, resource: heights.texture.createView({ dimension: '2d-array' }) },
    { binding: 22, resource: chip.device.createSampler({ magFilter: 'linear', minFilter: 'linear' }) },
  ];
  let active = false;
  return {
    entries,
    get degraded() {
      return active && (atlas?.degraded || relief.degraded);
    },
    get waiting() {
      return active && (atlas?.waiting || relief.waiting);
    },
    get hasMore() {
      return active && (atlas?.dirty || relief.dirty(performance.now()));
    },
    take(plan: Plan, canLay: boolean) {
      const globe = plan.globes.find(
        (g) =>
          g.of === source.thing &&
          (g.picture || (source.ages && g.layers.some((l) => l.plate !== undefined))),
      );
      const thing = plan.things.findIndex((t) => t.thing === source.thing);
      if (!globe || thing < 0 || globe.radius < 0.04 || plan.samples) {
        if (active) {
          atlas?.pause();
          relief.update(0, 0, 1, 1, 1, performance.now());
          data.fill(0);
          grid.write(0, data);
          active = false;
        }
        return false;
      }
      active = true;
      const { at, radius } = globe;
      const drift = globe.picture ? 1 - (globe.picture.come ?? 1) : 1;
      // The plate rotation already includes its gradual start. Blending
      // axes again would slide the survey under a pin riding the plate.
      const axes = globe.surveyAxes ?? globe.axes;
      const now = performance.now();
      const past = drift > 0;
      const weights = atlas?.take(now, plan.date.day, past) ?? [0, 0, 0, 0];
      const centre = axes.map((axis) => -dot(axis, at));
      const length = Math.hypot(...centre);
      const [x = 0, y = 0, z = 0] = centre.map((n) => n / length);
      const lon = Math.atan2(y, x);
      const lat = Math.atan2(z, Math.hypot(x, y));
      const aspect = plan.window.across / plan.window.down;
      const metres = radius * plan.width;
      const tau = 2 * Math.PI;
      data.set(relief.update(lon, lat, plan.width * Math.max(1, aspect), aspect, metres, now));
      // Keep the large Mercator offset in double precision. In the shader only
      // differences from the point under the eye enter the high zoom levels.
      const u = 0.5 + lon / tau;
      const v = 0.5 - Math.asinh(Math.tan(lat)) / tau;
      for (let i = 0; i < 12; i += 4) {
        const count = data[i] ?? 0;
        data[i + 1] = u * count - (data[i + 1] ?? 0);
        data[i + 2] = v * count - (data[i + 2] ?? 0);
      }
      const lay = canLay && plan.lands.some((land) => land.on === source.thing && land.of === land.on);
      frame.set([
        x,
        y,
        z,
        metres,
        ...at,
        thing + 1,
        ...axes[0],
        lay ? 1 : 0,
        ...axes[1],
        plan.width,
        ...axes[2],
        1,
        -Math.sin(lon),
        Math.cos(lon),
        0, // East is tangent to a parallel at every date.
        drift,
        ...weights,
        ...[x, y, z].map((c) => (c * metres) % 192),
        0,
      ]);
      grid.write(0, data);
      return lay;
    },
  };
}
