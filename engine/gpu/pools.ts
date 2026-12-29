import type { Chip } from './chip.ts';
import { Slots } from './slots.ts';

/** The bytes of one pixel, for each format that the engine uses. */
const BYTES_A_PIXEL = {
  r8unorm: 1,
  rg8unorm: 2,
  r8uint: 1,
  r16sint: 2,
  r16uint: 2,
  r16float: 2,
  rgba8unorm: 4,
  'rgba8unorm-srgb': 4,
  rgba8snorm: 4,
  r32uint: 4,
  rgba32uint: 16,
  depth16unorm: 2,
  depth32float: 4,
  rgba16float: 8,
} as const satisfies Partial<Record<GPUTextureFormat, number>>;

export type Format = keyof typeof BYTES_A_PIXEL;

/** What a pool of pictures can hold. WebGPU lets a pass draw depths, and lets nobody write them. */
type Writable = Exclude<Format, 'depth16unorm' | 'depth32float'>;

/** A slot of a buffer that a shader reads starts at a multiple of this. */
const STEP = 256;
/** A buffer is written, and read by a shader, in whole words of so many bytes. */
const WORD = 4;
/** The core of WebGPU promises a texture so many layers, and the engine asks for no more than the core. */
const LAYERS = 256;

/** A row of slots of one size, all made at once. What is in a slot changes, and the row never does. */
export interface Pool {
  readonly slots: Slots;
}

export interface BufferPool extends Pool {
  readonly buffer: GPUBuffer;
  /** One slot, in the form that a pass is given it. */
  at(slot: number): GPUBufferBinding;
  /**
   * Writes from the start of a slot. What is shorter than the slot leaves the rest as it was, from whoever had the slot
   * before. So whoever draws from it must know how much was written.
   */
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
  const slots = new Slots(row.slots);
  return {
    slots,
    buffer,
    at: (slot) => ({ buffer, offset: slot * step, size: inWords(row.bytes) }),
    write(slot, data) {
      checkSlot(name, slots, slot);
      if (data.byteLength > row.bytes) {
        throw new Error(`A slot of "${name}" holds ${row.bytes} bytes, and was given ${data.byteLength}.`);
      }
      chip.device.queue.writeBuffer(buffer, slot * step, wholeWords(data));
    },
  };
}

/** So many bytes, and as many more as fill the last word. */
function inWords(bytes: number): number {
  return Math.ceil(bytes / WORD) * WORD;
}

/** The same bytes, with zeros behind them where the last word is not full. */
function wholeWords(data: ArrayBufferView<ArrayBuffer>): ArrayBufferView<ArrayBuffer> {
  if (data.byteLength % WORD === 0) return data;
  const whole = new Uint8Array(inWords(data.byteLength));
  whole.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  return whole;
}

/**
 * A pool of pictures. Each slot is a layer of one texture. With `across`, a layer holds so many slots side by side and
 * as many below each other, counted row by row. That is for pools with more slots than a texture has layers.
 */
export function makeTexturePool(
  chip: Chip,
  name: string,
  row: {
    readonly slots: number;
    readonly across?: number;
    readonly width: number;
    readonly height: number;
    readonly format: Writable;
  },
): TexturePool {
  const { across = 1, width, height, format } = row;
  const slots = new Slots(row.slots);
  const layers = Math.ceil(row.slots / across ** 2);
  if (layers > LAYERS) {
    const enough = Math.ceil(Math.sqrt(row.slots / LAYERS));
    throw new Error(
      `"${name}" has ${row.slots} slots, and a texture has ${LAYERS} layers at most. ` +
        `Lay ${enough} slots across in each layer, and let its shader find them there.`,
    );
  }
  const bytesPerRow = width * BYTES_A_PIXEL[format];
  const each = bytesPerRow * height;
  hold(chip, name, layers * across ** 2 * each);
  const texture = chip.device.createTexture({
    label: name,
    size: [across * width, across * height, layers],
    format,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  return {
    slots,
    texture,
    write(slot, data) {
      checkSlot(name, slots, slot);
      if (data.byteLength !== each) {
        throw new Error(`A slot of "${name}" takes ${each} bytes, and was given ${data.byteLength}.`);
      }
      const [x, y, layer] = placeOf(slot, across, across);
      const origin = [x * width, y * height, layer];
      chip.sending.send({ data, bytesPerRow, rowsPerLayer: height }, { texture, origin }, [width, height, 1]);
    },
  };
}

/** How many slots lie side by side in each of the three directions of a pool of bricks. */
export type Pile = readonly [number, number, number];

/** A pool of cubes. They lie in one texture of three dimensions, so that a pass can read between the pixels of one. */
export function makeBrickPool(
  chip: Chip,
  name: string,
  row: { readonly pile: Pile; readonly side: number; readonly format: Writable },
): TexturePool {
  const { pile, side, format } = row;
  const [across, down, deep] = pile;
  const slots = new Slots(across * down * deep);
  const bytesPerRow = side * BYTES_A_PIXEL[format];
  const each = bytesPerRow * side * side;
  hold(chip, name, slots.count * each);
  const texture = chip.device.createTexture({
    label: name,
    dimension: '3d',
    size: [across * side, down * side, deep * side],
    format,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  return {
    slots,
    texture,
    write(slot, data) {
      checkSlot(name, slots, slot);
      if (data.byteLength !== each) {
        throw new Error(`A slot of "${name}" takes ${each} bytes, and was given ${data.byteLength}.`);
      }
      const [x, y, z] = placeOf(slot, across, down);
      const origin = [x * side, y * side, z * side];
      chip.sending.send({ data, bytesPerRow, rowsPerLayer: side }, { texture, origin }, [side, side, side]);
    },
  };
}

/** Refuses a slot that a pool does not have. On the chip it would spoil all that is sent for the same picture. */
function checkSlot(name: string, { count }: Slots, slot: number): void {
  if (Number.isInteger(slot) && slot >= 0 && slot < count) return;
  throw new Error(`"${name}" has no slot ${slot}. Its ${count} slots are counted from 0.`);
}

/** Where a slot lies, in slots: from the left, from the top, and how deep. */
function placeOf(slot: number, across: number, down: number): [x: number, y: number, z: number] {
  return [slot % across, Math.floor(slot / across) % down, Math.floor(slot / (across * down))];
}

/** A picture that one pass draws into and a later one reads. It stays until it is given back. */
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

/** Gives a row of slots back that nobody needs any more. */
export function giveBackPool({ held }: Chip, { buffer }: BufferPool): void {
  held.delete(buffer.label);
  // What was sent off already and reads it still reads it.
  buffer.destroy();
}

/**
 * Clears a picture that was just made. A chip looks for the room of a picture only once it draws on it, and for a large one
 * that takes milliseconds. So whoever makes several ahead of time clears each of them in a turn of its own.
 */
export function clearPicture({ device }: Chip, picture: GPUTexture): void {
  const encoder = device.createCommandEncoder({ label: `room for ${picture.label}` });
  const view = picture.createView();
  const isOfDepths = picture.format.startsWith('depth');
  const depths = { view, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } as const;
  encoder
    .beginRenderPass({
      colorAttachments: isOfDepths ? [] : [{ view, loadOp: 'clear', storeOp: 'store' }],
      ...(isOfDepths && { depthStencilAttachment: depths }),
    })
    .end();
  device.queue.submit([encoder.finish()]);
}

/** Gives a picture back that another one takes the place of, for example because the window has grown. */
export function giveBackPicture({ held }: Chip, picture: GPUTexture): void {
  held.delete(picture.label);
  // What was sent off already and draws into it is still drawn.
  picture.destroy();
}

/**
 * A cube that the chip works out by itself, once, before the first picture. Passes read it as they read a pool. With
 * `copies` there is room for so many smaller copies of it, each half as large as the one before.
 */
export function makeBakedCube(
  chip: Chip,
  name: string,
  cube: { readonly side: number; readonly format: 'rgba16float' | 'rgba8snorm'; readonly copies?: number },
): GPUTexture {
  const { side, format, copies = 0 } = cube;
  let pixels = 0;
  for (let copy = 0; copy <= copies; copy += 1) pixels += Math.floor(side / 2 ** copy) ** 3;
  hold(chip, name, pixels * BYTES_A_PIXEL[format]);
  return chip.device.createTexture({
    label: name,
    dimension: '3d',
    size: [side, side, side],
    mipLevelCount: 1 + copies,
    format,
    usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
  });
}

/**
 * A picture on the six sides of a cube, which a shader reads by a direction from the middle. It holds one number a pixel,
 * and so many smaller copies. Until something is copied into it, all of it is 0.
 */
export function makeCubeMap(
  chip: Chip,
  name: string,
  { side, copies }: { readonly side: number; readonly copies: number },
): GPUTexture {
  let pixels = 0;
  for (let copy = 0; copy <= copies; copy += 1) pixels += 6 * Math.floor(side / 2 ** copy) ** 2;
  hold(chip, name, pixels * BYTES_A_PIXEL.r8unorm);
  return chip.device.createTexture({
    label: name,
    size: [side, side, 6],
    mipLevelCount: 1 + copies,
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
}

/**
 * Pictures of one size that the chip paints by itself, once, before the first picture. Each is a layer of one texture. Each
 * of the smaller copies is half as large as the one before.
 */
export function makeBakedSheet(
  chip: Chip,
  name: string,
  sheet: {
    readonly side: number;
    readonly layers: number;
    readonly copies: number;
    readonly format?: 'rgba8unorm' | 'rgba8snorm' | 'rgba16float';
  },
): GPUTexture {
  const { side, layers, copies, format = 'rgba8unorm' } = sheet;
  let pixels = 0;
  for (let copy = 0; copy <= copies; copy += 1) pixels += layers * Math.floor(side / 2 ** copy) ** 2;
  hold(chip, name, pixels * BYTES_A_PIXEL[format]);
  return chip.device.createTexture({
    label: name,
    size: [side, side, layers],
    mipLevelCount: 1 + copies,
    format,
    // No pass can draw into numbers below 0, in the core of WebGPU. A shader can write them.
    usage:
      GPUTextureUsage.STORAGE_BINDING |
      GPUTextureUsage.TEXTURE_BINDING |
      (format === 'rgba8snorm' ? 0 : GPUTextureUsage.RENDER_ATTACHMENT),
  });
}

/** Writes down what the engine holds on the chip. */
function hold({ held }: Chip, name: string, bytes: number): void {
  if (held.has(name)) throw new Error(`Two things on the chip are called "${name}". Give one another name.`);
  held.set(name, bytes);
}
