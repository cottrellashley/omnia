/*
 * How pixels get to the chip. The browser has a call for that, and it copies the pixels several times in the thread that
 * calls it. So the engine writes them straight into buffers that the chip can read, and the chip copies them from there
 * at the start of the next picture. Such a buffer lies open for writing until then. It opens again when the chip is done
 * with it.
 */

/** Some pixels as they lie in memory: row by row, and layer by layer where there are several. */
export interface Pixels {
  readonly data: ArrayBufferView<ArrayBuffer>;
  readonly bytesPerRow: number;
  readonly rowsPerLayer: number;
}

export interface Sending {
  /** What the buffers hold on the chip, in bytes. */
  readonly bytes: number;
  /** Sends some pixels to their place in a texture. They are there when the next picture is drawn, and not before. */
  send(pixels: Pixels, to: GPUTexelCopyTextureInfo, size: readonly [number, number, number]): void;
  /** Hands over all that was sent. Every picture does this first. */
  carry(): void;
}

/** So many buffers of so many bytes. Several pictures may be on their way at once, each with buffers of its own. */
const RING = { buffers: 16, bytes: 2 ** 19 };
/** The chip copies from places in a buffer that are a multiple of the first of these, and from rows that are one of the second. */
const [PLACE, ROW] = [512, 256];

interface Copy {
  readonly from: Omit<GPUTexelCopyBufferInfo, 'buffer'>;
  readonly to: GPUTexelCopyTextureInfo;
  readonly size: readonly [number, number, number];
}

/** A buffer that lies open, with what was written into it so far. */
interface Open {
  readonly buffer: GPUBuffer;
  readonly room: Uint8Array<ArrayBuffer>;
  readonly copies: Copy[];
  used: number;
}

export function makeSending(device: GPUDevice, { buffers, bytes } = RING): Sending {
  const { queue } = device;
  const empty: Open[] = Array.from({ length: buffers }, (_, at) => {
    const usage = GPUBufferUsage.MAP_WRITE | GPUBufferUsage.COPY_SRC;
    const label = `on its way to the chip ${at}`;
    return opened(device.createBuffer({ label, size: bytes, usage, mappedAtCreation: true }));
  });
  let filled: Open[] = [];

  const roomFor = (needed: number): Open | undefined => {
    const last = filled.at(-1);
    if (last && last.used + needed <= bytes) return last;
    if (needed > bytes) return undefined;
    const next = empty.pop();
    if (next) filled.push(next);
    return next;
  };

  const carry = () => {
    if (filled.length === 0) return;
    // They leave the list first. So if the browser refuses a copy, that troubles this picture and no later one.
    const going = filled;
    filled = [];
    const encoder = device.createCommandEncoder({ label: 'what was sent' });
    for (const { buffer, copies } of going) {
      buffer.unmap();
      for (const { from, to, size } of copies) encoder.copyBufferToTexture({ buffer, ...from }, to, size);
    }
    queue.submit([encoder.finish()]);
    for (const { buffer } of going) void openAgain(buffer);
  };

  return {
    bytes: buffers * bytes,
    carry,
    send(pixels, to, size) {
      const { data, bytesPerRow, rowsPerLayer } = pixels;
      const row = Math.ceil(bytesPerRow / ROW) * ROW;
      const rows = data.byteLength / bytesPerRow;
      const open = roomFor(Math.ceil((row * rows) / PLACE) * PLACE);
      if (open === undefined) {
        // It goes the slow way, after all that was sent before it.
        carry();
        queue.writeTexture(to, data, { bytesPerRow, rowsPerImage: rowsPerLayer }, size);
        return;
      }
      const { room, copies, used } = open;
      // The chip was given back, and its buffers with it. Whatever comes next is sent to another one.
      if (room.byteLength === 0) return;
      const given = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      if (row === bytesPerRow) room.set(given, used);
      else {
        for (let at = 0; at < rows; at += 1) {
          room.set(given.subarray(at * bytesPerRow, (at + 1) * bytesPerRow), used + at * row);
        }
      }
      copies.push({ from: { offset: used, bytesPerRow: row, rowsPerImage: rowsPerLayer }, to, size });
      open.used += Math.ceil((row * rows) / PLACE) * PLACE;
    },
  };

  /** Waits until the chip is done with a buffer, and opens it for writing again. */
  async function openAgain(buffer: GPUBuffer): Promise<void> {
    try {
      await buffer.mapAsync(GPUMapMode.WRITE);
      empty.push(opened(buffer));
    } catch {
      // The chip is gone, and its buffers with it. Whatever comes next is sent to another one.
    }
  }
}

function opened(buffer: GPUBuffer): Open {
  return { buffer, room: new Uint8Array(buffer.getMappedRange()), copies: [], used: 0 };
}
