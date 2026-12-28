import type { View, Window } from '../../contract/view.ts';

/** What the page of a photograph is told, and all that its picture may follow from. */
export interface Told {
  /** The lit ball stands for nothing in any world, so its page is told no view. */
  readonly view?: View;
  readonly window: Window;
}

/** A picture, as plain numbers. */
export interface Picture {
  readonly across: number;
  readonly down: number;
  /** Red, green, blue and alpha of each pixel in 8 bits each, row by row from the top left. */
  readonly pixels: Uint8Array;
}

declare global {
  /** What each page of a photograph offers once it is open. It draws what it is told, settled, and gives the pixels. */
  var photograph: ((told: Told) => Promise<Picture>) | undefined;
}

/** Where red, green, blue and alpha stand in a pixel, for the two formats that a canvas has in 8 bits. */
const ORDERS: Partial<Record<GPUTextureFormat, readonly number[]>> = {
  rgba8unorm: [0, 1, 2, 3],
  bgra8unorm: [2, 1, 0, 3],
};

/** A chip lays out each row that it copies at a multiple of this many bytes. */
const ROW_STEP = 256;

/**
 * Reads a picture back from the chip, exactly as the engine drew it. A picture of the page would show what the browser
 * made of it, which may be scaled, or in other colours.
 */
export async function pixelsOf(device: GPUDevice, texture: GPUTexture): Promise<Picture> {
  const { width: across, height: down, format } = texture;
  const order = ORDERS[format];
  if (order === undefined) throw new Error(`A photograph holds 8 bits for each colour, and not ${format}.`);
  const bytesPerRow = Math.ceil((4 * across) / ROW_STEP) * ROW_STEP;
  const copy = device.createBuffer({
    label: 'a photograph on its way back',
    size: bytesPerRow * down,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture }, { buffer: copy, bytesPerRow }, [across, down]);
  device.queue.submit([encoder.finish()]);
  await copy.mapAsync(GPUMapMode.READ);
  const copied = new Uint8Array(copy.getMappedRange());
  const pixels = new Uint8Array(4 * across * down);
  for (let pixel = 0; pixel < across * down; pixel += 1) {
    const from = Math.floor(pixel / across) * bytesPerRow + 4 * (pixel % across);
    for (const [part, place] of order.entries()) pixels[4 * pixel + part] = copied[from + place] ?? 0;
  }
  copy.destroy();
  return { across, down, pixels };
}
