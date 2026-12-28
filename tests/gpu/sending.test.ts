import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { makeSending, type Pixels } from '../../engine/gpu/sending.ts';

/*
 * What reaches a texture, and in which order. The chip here is made up. It does what it is handed at once, and opens a
 * buffer again only when a test says so.
 */

const RING = { buffers: 2, bytes: 2048 };

beforeEach(() => {
  vi.stubGlobal('GPUBufferUsage', { MAP_WRITE: 1, COPY_SRC: 2 });
  vi.stubGlobal('GPUMapMode', { WRITE: 1 });
});
afterEach(() => vi.unstubAllGlobals());

interface Place {
  readonly texture: Map<string, number[]>;
  readonly origin: readonly [number, number, number];
}
type Size = readonly [number, number, number];
interface From {
  readonly buffer: { readonly room: Uint8Array };
  readonly offset: number;
  readonly bytesPerRow: number;
  readonly rowsPerImage: number;
}

/** A chip whose pixels are single bytes. */
function madeUp() {
  const heard: string[] = [];
  const rooms: ArrayBuffer[] = [];
  let isGivenBack = false;
  let waiting: { open(): void; fail(): void }[] = [];
  /** Writes a picture into a texture, which holds the pixels of each place that was ever written to. */
  const place = (
    { texture, origin }: Place,
    [width, height, layers]: Size,
    at: (row: number) => number[],
  ) => {
    const rows = Array.from({ length: height * layers }, (_, row) => at(row).slice(0, width));
    texture.set(origin.join(), rows.flat());
  };
  const createBuffer = ({ size, mappedAtCreation }: GPUBufferDescriptor) => {
    let isOpen = mappedAtCreation;
    const buffer = {
      room: new Uint8Array(size),
      getMappedRange() {
        rooms.push(buffer.room.buffer);
        return buffer.room.buffer;
      },
      unmap() {
        if (!isOpen) throw new Error('This buffer is shut already.');
        isOpen = false;
      },
      mapAsync: () => {
        return new Promise<void>((answer, fail) => {
          const open = () => {
            isOpen = true;
            answer();
          };
          waiting.push({ open, fail: () => fail(new Error('The chip is gone.')) });
        });
      },
    };
    return buffer;
  };
  const createCommandEncoder = () => {
    const work: (() => void)[] = [];
    return {
      copyBufferToTexture({ buffer, offset, bytesPerRow }: From, to: Place, size: Size) {
        if (to.origin === undefined) throw new Error('This is no place.');
        expect(offset % 512).toBe(0);
        expect(bytesPerRow % 256).toBe(0);
        work.push(() => {
          place(to, size, (row) => [...buffer.room.subarray(offset + row * bytesPerRow)]);
        });
      },
      finish: () => work,
    };
  };
  const queue = {
    submit: ([work]: [(() => void)[]]) => {
      if (isGivenBack) return;
      heard.push(`${work.length} copied by the chip`);
      for (const each of work) each();
    },
    writeTexture(to: Place, data: Uint8Array, { bytesPerRow }: { bytesPerRow: number }, size: Size) {
      heard.push('one the slow way');
      place(to, size, (row) => [...data.subarray(row * bytesPerRow)]);
    },
  };
  const sending = makeSending({ createBuffer, createCommandEncoder, queue } as unknown as GPUDevice, RING);
  const texture: Place['texture'] = new Map();
  return {
    sending,
    heard,
    /** Sends a picture of bytes to a slot, and gives back what it is. */
    send(slot: number, width: number, height: number, first = slot) {
      const data = Uint8Array.from({ length: width * height }, (_, at) => first + at);
      const pixels: Pixels = { data, bytesPerRow: width, rowsPerLayer: height };
      const to = { texture, origin: [0, 0, slot] } as unknown as GPUTexelCopyTextureInfo;
      sending.send(pixels, to, [width, height, 1]);
      return [...data];
    },
    holds: (slot: number) => texture.get([0, 0, slot].join()),
    /** The chip is done with every buffer that it was handed. */
    async finish() {
      for (const { open } of waiting) open();
      waiting = [];
      await new Promise((settled) => setImmediate(settled));
    },
    async lose() {
      for (const { fail } of waiting) fail();
      waiting = [];
      await new Promise((settled) => setImmediate(settled));
    },
    /** The engine gives the chip back. The browser then takes the room of every open buffer away at once. */
    giveBack() {
      isGivenBack = true;
      for (const room of rooms) structuredClone(room, { transfer: [room] });
    },
  };
}

test('what is sent is there when the next picture is drawn, all of it in one go', () => {
  const { sending, send, holds, heard } = madeUp();
  const [small, wide, exact] = [send(0, 2, 3), send(1, 260, 3), send(2, 256, 1)];
  expect(holds(0)).toBeUndefined();
  sending.carry();
  expect([holds(0), holds(1), holds(2)]).toEqual([small, wide, exact]);
  expect(heard).toEqual(['3 copied by the chip']);
});

test('a picture for which nothing was sent hands over nothing', () => {
  const { sending, heard } = madeUp();
  sending.carry();
  expect(heard).toEqual([]);
});

test('a layer of a brick that is sent keeps its rows', () => {
  const { sending, holds } = madeUp();
  const texture: Place['texture'] = new Map();
  const data = Uint8Array.from({ length: 27 }, (_, at) => at);
  const to = { texture, origin: [3, 0, 6] } as unknown as GPUTexelCopyTextureInfo;
  sending.send({ data, bytesPerRow: 3, rowsPerLayer: 3 }, to, [3, 3, 3]);
  sending.carry();
  expect(texture.get('3,0,6')).toEqual([...data]);
  expect(holds(0)).toBeUndefined();
});

describe('where no open buffer has room', () => {
  test('it goes the slow way, and what was sent last is what stays', () => {
    const { send, holds, heard, sending } = madeUp();
    // Two of these fill a buffer, and there are two buffers.
    for (const slot of [0, 1, 2, 3]) send(slot, 256, 4, 50 + slot);
    send(0, 256, 4, 99);
    // The older picture for the same slot went ahead of it.
    expect(heard).toEqual(['4 copied by the chip', 'one the slow way']);
    expect(holds(0)?.[0]).toBe(99);
    expect([1, 2, 3].map((slot) => holds(slot)?.[0])).toEqual([51, 52, 53]);
    sending.carry();
    expect(holds(0)?.[0]).toBe(99);
  });

  test('a picture larger than a whole buffer goes the slow way as well', () => {
    const { send, holds, heard } = madeUp();
    const large = send(0, 256, 9);
    expect(heard).toEqual(['one the slow way']);
    expect(holds(0)).toEqual(large);
  });
});

test('a buffer is used again once the chip is done with it, and not before', async () => {
  const { send, sending, heard, finish, holds } = madeUp();
  for (let round = 0; round < 5; round += 1) {
    for (const slot of [0, 1, 2, 3]) send(slot, 256, 4, 10 * round + slot);
    sending.carry();
    expect([0, 1, 2, 3].map((slot) => holds(slot)?.[0])).toEqual(
      [0, 1, 2, 3].map((slot) => 10 * round + slot),
    );
    if (round < 4) await finish();
  }
  expect(heard).toEqual(Array.from({ length: 5 }, () => '4 copied by the chip'));
  send(0, 2, 2);
  expect(heard.at(-1)).toBe('one the slow way');
});

test('a copy that the browser refuses troubles one picture, and no later one', () => {
  const { sending, send, holds } = madeUp();
  const pixels: Pixels = { data: new Uint8Array(4), bytesPerRow: 2, rowsPerLayer: 2 };
  sending.send(pixels, {} as GPUTexelCopyTextureInfo, [2, 2, 1]);
  expect(() => sending.carry()).toThrow('This is no place.');
  const next = send(1, 2, 2);
  sending.carry();
  expect(holds(1)).toEqual(next);
});

test('what is sent to a chip that was given back goes nowhere, and nothing breaks', () => {
  const { sending, send, giveBack } = madeUp();
  send(0, 2, 2);
  giveBack();
  // The first goes to a buffer that has something in it already, and the second is too long for that one.
  send(1, 260, 3);
  send(2, 256, 4);
  sending.carry();
});

test('buffers go with a chip that is gone, and nothing breaks', async () => {
  const faults: unknown[] = [];
  const hear = (fault: unknown) => faults.push(fault);
  process.on('unhandledRejection', hear);
  try {
    const { send, sending, lose } = madeUp();
    send(0, 2, 2);
    sending.carry();
    await lose();
    expect(faults).toEqual([]);
  } finally {
    process.off('unhandledRejection', hear);
  }
});
