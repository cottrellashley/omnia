import { LEVELS, SIDE } from '../../../contract/fields.ts';
import type { CloudSeen } from '../../plan/plan.ts';
import { ROOM } from '../../plan/space.ts';

type Sample = NonNullable<CloudSeen['field']>;

/** One interleaved pair per occupied slot. The shader interpolates it in space and time in a single texture sample. */
export function packed(first: string, next: string): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(2 * SIDE ** 3);
  for (let i = 0; i < first.length; i++) {
    data[2 * i] = Math.round((255 * LEVELS.indexOf(first.charAt(i))) / 63);
    data[2 * i + 1] = Math.round((255 * LEVELS.indexOf(next.charAt(i))) / 63);
  }
  return data;
}

/** 384 KiB for all 48 possible clouds together. Only a change of the pair uploads any samples. */
export function makeFields(device: GPUDevice) {
  const texture = device.createTexture({
    label: 'dated cloud fields',
    dimension: '3d',
    size: [SIDE, SIDE, SIDE * ROOM.matters],
    format: 'rg8unorm',
    usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
  });
  const held: Sample[] = [];
  return {
    view: texture.createView(),
    take(fields: ReadonlyMap<number, Sample>) {
      for (const [slot, field] of fields) {
        const before = held[slot];
        if (before?.first === field.first && before.next === field.next) continue;
        device.queue.writeTexture(
          { texture, origin: [0, 0, slot * SIDE] },
          packed(field.first, field.next),
          { bytesPerRow: SIDE * 2, rowsPerImage: SIDE },
          [SIDE, SIDE, SIDE],
        );
        held[slot] = field;
      }
    },
  };
}
