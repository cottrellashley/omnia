import { dot } from '../../../contract/directions.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeBufferPool, makeTexturePool } from '../../gpu/pools.ts';
import type { Plan } from '../../plan/plan.ts';
import { RELIEF_FLOATS, RELIEF_LAYERS, RELIEF_SIZE, type ReadRelief, Relief } from './relief.ts';

export interface ElevationSource {
  readonly thing: string;
  readonly read: ReadRelief;
}

/** Shared by the ball and the pass that weighs its cover. The last 6 vec4s are the local frame. */
export function makeElevation(chip: Chip, source?: ElevationSource) {
  const data = new Float32Array(RELIEF_FLOATS + 24);
  const frame = data.subarray(RELIEF_FLOATS);
  const grid = makeBufferPool(chip, 'height survey index', {
    slots: 1,
    bytes: data.byteLength,
    usage: GPUBufferUsage.UNIFORM,
  });
  const size = source ? RELIEF_SIZE : 1;
  const heights = makeTexturePool(chip, 'height survey', {
    slots: source ? RELIEF_LAYERS : 1,
    width: size,
    height: size,
    format: 'rg8unorm',
  });
  // High and low bytes are linear. Decode after hardware filtering. A quarter metre
  // step leaves room for both deep valleys and high peaks above the datum.
  const bytes = new Uint8Array(size * size * 2);
  const relief =
    source &&
    new Relief(source.read, (layer, values) => {
      for (let i = 0; i < values.length; i++) {
        const value = Math.max(0, Math.min(65535, Math.round((values[i] ?? 0) * 4) + 16384));
        bytes[2 * i] = value >>> 8;
        bytes[2 * i + 1] = value;
      }
      heights.write(layer, bytes);
    });
  if (relief) void chip.device.lost.then(() => relief.destroy());
  const entries = [
    { binding: 20, resource: grid.at(0) },
    { binding: 21, resource: heights.texture.createView({ dimension: '2d-array' }) },
    { binding: 22, resource: chip.device.createSampler({ magFilter: 'linear', minFilter: 'linear' }) },
  ];
  let active = false;
  return {
    entries,
    get waiting() {
      return active && !!relief?.waiting;
    },
    get hasMore() {
      return active && !!relief?.dirty(performance.now());
    },
    take(plan: Plan, canLay: boolean) {
      if (!relief || !source) return false;
      const globe = plan.globes.find((g) => g.of === source.thing && g.picture);
      const thing = plan.things.findIndex((t) => t.thing === source.thing);
      if (!globe || thing < 0 || globe.radius < 1 || plan.samples) {
        if (active) {
          relief.update(0, 0, 1, 1, 1, performance.now());
          data.fill(0);
          grid.write(0, data);
          active = false;
        }
        return false;
      }
      active = true;
      const { axes, at, radius } = globe;
      const length = Math.hypot(...at);
      const [x, y, z] = [-dot(axes[0], at) / length, -dot(axes[1], at) / length, -dot(axes[2], at) / length];
      const lon = Math.atan2(y, x);
      const lat = Math.atan2(z, Math.hypot(x, y));
      const aspect = plan.window.across / plan.window.down;
      const metres = radius * plan.width;
      const tau = 2 * Math.PI;
      data.set(relief.update(lon, lat, plan.width * Math.max(1, aspect), aspect, metres, performance.now()));
      // Keep the large Mercator offset in double precision. In the shader only
      // differences from the point under the eye enter the high zoom levels.
      const u = 0.5 + lon / tau;
      const v = 0.5 - Math.asinh(Math.tan(lat)) / tau;
      for (let i = 0; i < 12; i += 4) {
        const count = data[i] ?? 0;
        data[i + 1] = u * count - (data[i + 1] ?? 0);
        data[i + 2] = v * count - (data[i + 2] ?? 0);
      }
      const lay = canLay && plan.lands.some((land) => land.on === source.thing && (land.toned ?? 0) > 0);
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
        globe.pictured ?? 1,
        -Math.sin(lon),
        Math.cos(lon),
        0,
        0,
      ]);
      grid.write(0, data);
      return lay;
    },
  };
}
