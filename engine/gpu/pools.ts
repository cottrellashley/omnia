import type { Chip } from './chip.ts';
import { Slots } from './slots.ts';

/** The bytes of one pixel, for each format that the engine uses. */
const BYTES_A_PIXEL = {
  r8unorm: 1,
  r8uint: 1,
  r16sint: 2,
  rgba8unorm: 4,
  r32uint: 4,
  depth32float: 4,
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
  /** One texture that holds every slot, so a pass is given them all at once. */
  readonly texture: GPUTexture;
  /** Fills one slot. Its pixels come row by row, from the top down, and a brick comes layer by layer. */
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

/** How many slots lie side by side in each of the three directions of a pool of bricks. */
export type Pile = readonly [number, number, number];

/** A pool of cubes. They lie in one texture of three dimensions, so that a pass can read between the pixels of one. */
export function makeBrickPool(
  chip: Chip,
  name: string,
  row: { readonly pile: Pile; readonly side: number; readonly format: Format },
): TexturePool {
  const { pile, side, format } = row;
  const [across, down, deep] = pile;
  const bytesPerRow = side * BYTES_A_PIXEL[format];
  const each = bytesPerRow * side * side;
  hold(chip, name, across * down * deep * each);
  const texture = chip.device.createTexture({
    label: name,
    dimension: '3d',
    size: [across * side, down * side, deep * side],
    format,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  return {
    slots: new Slots(across * down * deep),
    texture,
    write(slot, data) {
      if (data.byteLength !== each) {
        throw new Error(`A slot of "${name}" takes ${each} bytes, and was given ${data.byteLength}.`);
      }
      const [x, y, z] = [slot % across, Math.floor(slot / across) % down, Math.floor(slot / (across * down))];
      const origin = [x * side, y * side, z * side];
      const layout = { bytesPerRow, rowsPerImage: side };
      chip.device.queue.writeTexture({ texture, origin }, data, layout, [side, side, side]);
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
    // It can be copied from as well, so that one pixel of it can be read back.
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
  });
}

/** Writes down what the engine holds on the chip. */
function hold({ held }: Chip, name: string, bytes: number): void {
  if (held.has(name)) throw new Error(`Two things on the chip are called "${name}". Give one another name.`);
  held.set(name, bytes);
}
