import type { Chip } from '../../../engine/gpu/chip.ts';

/** The bytes of one pixel, for each format that is looked at. */
const BYTES_A_PIXEL: Readonly<Partial<Record<GPUTextureFormat, number>>> = {
  rgba8unorm: 4,
  r32uint: 4,
  rgba16float: 8,
};
/** Each row of a picture that is copied into a buffer starts at a multiple of this. */
const STEP = 256;

/** Reads a picture back, and gives how many of every hundred pixels hold anything at all. It is slow. */
export async function shareDrawn({ device }: Chip, picture: GPUTexture): Promise<number> {
  const { width, height, format, label } = picture;
  const each = BYTES_A_PIXEL[format];
  if (each === undefined) throw new Error(`The picture "${label}" of ${format} cannot be read back.`);
  const bytesPerRow = Math.ceil((width * each) / STEP) * STEP;
  const buffer = device.createBuffer({
    label: `${label}, read back`,
    size: bytesPerRow * height,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture: picture }, { buffer, bytesPerRow }, [width, height]);
  device.queue.submit([encoder.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);
  const words = new Uint32Array(buffer.getMappedRange());
  let drawn = 0;
  for (let row = 0; row < height; row += 1) {
    const start = (row * bytesPerRow) / 4;
    for (let pixel = 0; pixel < width; pixel += 1) {
      const at = start + (pixel * each) / 4;
      // Where a pixel is of two words, either may be the one that holds something.
      if (words[at] || (each === 8 && words[at + 1])) drawn += 1;
    }
  }
  buffer.destroy();
  return (100 * drawn) / (width * height);
}
