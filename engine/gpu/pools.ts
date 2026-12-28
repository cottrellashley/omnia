import type { Chip } from './chip.ts';
import { Slots } from './slots.ts';

/** The bytes of one pixel, for each format that the engine uses. */
const BYTES_A_PIXEL = {
  r8unorm: 1,
  rgba8unorm: 4,
  rgba16float: 8,
} as const satisfies Partial<Record<GPUTextureFormat, number>>;

export type Format = keyof typeof BYTES_A_PIXEL;

/** A slot of a buffer that a shader reads starts at a multiple of this. */
const STEP = 256;

/** A row of slots of one size, all made at once. What is in a slot changes, and the row never does. */
export interface Pool {
  readonly slots: Slots;
}

export interface BufferPool extends Pool {
  readonly buffer: GPUBuffer;
  /** One slot, in the form that a pass is given it. */
  at(slot: number): GPUBufferBinding;
  write(slot: number, data: ArrayBufferView<ArrayBuffer>): void;
}

export interface TexturePool extends Pool {
  /** One texture with a layer for each slot, so a pass is given them all at once. */
  readonly texture: GPUTexture;
  /** Fills one slot. The rows of the picture come from the top down. */
  write(slot: number, data: ArrayBufferView<ArrayBuffer>): void;
}

export function makeBufferPool(
  chip: Chip,
  name: string,
  row: { readonly slots: number; readonly bytes: number; readonly usage: GPUBufferUsageFlags },
): BufferPool {
  const step = Math.ceil(row.bytes / STEP) * STEP;
  const size = row.slots * step;
  hold(chip, name, size);
  const buffer = chip.device.createBuffer({ label: name, size, usage: row.usage | GPUBufferUsage.COPY_DST });
  return {
    slots: new Slots(row.slots),
    buffer,
    at: (slot) => ({ buffer, offset: slot * step, size: row.bytes }),
    write(slot, data) {
      if (data.byteLength > row.bytes) {
        throw new Error(`A slot of "${name}" holds ${row.bytes} bytes, and was given ${data.byteLength}.`);
      }
      chip.device.queue.writeBuffer(buffer, slot * step, data);
    },
  };
}

export function makeTexturePool(
  chip: Chip,
  name: string,
  row: { readonly slots: number; readonly width: number; readonly height: number; readonly format: Format },
): TexturePool {
  const { slots, width, height, format } = row;
  const bytesPerRow = width * BYTES_A_PIXEL[format];
  const each = bytesPerRow * height;
  hold(chip, name, slots * each);
  const texture = chip.device.createTexture({
    label: name,
    size: [width, height, slots],
    format,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  return {
    slots: new Slots(slots),
    texture,
    write(slot, data) {
      if (data.byteLength !== each) {
        throw new Error(`A slot of "${name}" takes ${each} bytes, and was given ${data.byteLength}.`);
      }
      chip.device.queue.writeTexture({ texture, origin: [0, 0, slot] }, data, { bytesPerRow }, [
        width,
        height,
      ]);
    },
  };
}

/** A picture that one pass draws into and a later one reads. It is made once, like a pool. */
export function makeInnerPicture(
  chip: Chip,
  name: string,
  size: { readonly width: number; readonly height: number; readonly format: Format },
): GPUTexture {
  const { width, height, format } = size;
  hold(chip, name, width * height * BYTES_A_PIXEL[format]);
  return chip.device.createTexture({
    label: name,
    size: [width, height],
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  });
}

/** Writes down what the engine holds on the chip. */
function hold({ held }: Chip, name: string, bytes: number): void {
  if (held.has(name)) throw new Error(`Two things on the chip are called "${name}". Give one another name.`);
  held.set(name, bytes);
}
