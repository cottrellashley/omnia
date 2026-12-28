import { hashOf, type PageName } from '../../../contract/pages.ts';
import coast from './ground/coast.avif?inline';
import hills from './ground/hills.avif?inline';
import mountains from './ground/mountains.avif?inline';
import plain from './ground/plain.avif?inline';
import { heightAt } from './heights.ts';

/*
 * Packed pages of plain ground, in the form that the numbers for real ground ask for. The heights of a tile are two
 * things: a small base in whole steps, and a grey picture of how far the ground lies from it. The base, the histories
 * and the light of the sky are deflated together, and the grey picture is an AVIF.
 *
 * Everything is put together in whole numbers. So every browser on every laptop gets the same heights, to the last bit.
 */

/** A tile is 256 pixels across, and has a border of 2 on every side. */
const ACROSS = 260;
/** One value of the base stands for 8 x 8 pixels. Two of them lie beyond the tile on every side. */
const [CELL, CELLS, BEYOND] = [8, 36, 14];
/** The light of the sky is held at half the size. */
const SKY = ACROSS / 2;
const [BASE_BYTES, HISTORY_BYTES] = [2 * CELLS ** 2, ACROSS ** 2];
/** The head of a page holds how long its deflated part is. */
const HEAD = 4;

export interface PackedPage {
  readonly name: PageName;
  readonly bytes: ArrayBuffer;
}

/** What a page of ground holds, in the form that the chip takes. */
export interface UnpackedGround {
  /** In steps of 1/64 of a pixel. */
  readonly heights: Int16Array<ArrayBuffer>;
  readonly histories: Uint8Array<ArrayBuffer>;
  readonly sky: Uint8Array<ArrayBuffer>;
}

/** Four pages, from flat ground to steep. The pictures in them were made beforehand, from made-up ground. */
export function packGround(): Promise<PackedPage[]> {
  return Promise.all([plain, hills, coast, mountains].map(packPage));
}

async function packPage(address: string, kind: number): Promise<PackedPage> {
  const picture = Uint8Array.from(atob(address.slice(address.indexOf(',') + 1)), (byte) =>
    byte.charCodeAt(0),
  );
  const deflated = await through(new CompressionStream('deflate-raw'), plainPartsOf(kind));
  const page = new Uint8Array(HEAD + deflated.length + picture.length);
  new DataView(page.buffer).setUint32(0, deflated.length, true);
  page.set(deflated, HEAD);
  page.set(picture, HEAD + deflated.length);
  return { name: await hashOf(page), bytes: page.buffer };
}

/** Checks a page against its name, and unpacks it. */
export async function unpackGround({ name, bytes }: PackedPage): Promise<UnpackedGround> {
  const page = new Uint8Array(bytes);
  const pictureFrom = HEAD + new DataView(bytes).getUint32(0, true);
  const [found, parts, grey] = await Promise.all([
    hashOf(page),
    through(new DecompressionStream('deflate-raw'), page.subarray(HEAD, pictureFrom)),
    greyOf(page.subarray(pictureFrom)),
  ]);
  if (found !== name) throw new Error('A page of ground does not hold what its name says.');
  return {
    heights: raise(baseIn(parts), grey),
    histories: parts.slice(BASE_BYTES, BASE_BYTES + HISTORY_BYTES),
    sky: parts.slice(BASE_BYTES + HISTORY_BYTES),
  };
}

/** The parts of a page that are deflated, one after another. */
function plainPartsOf(kind: number): Uint8Array<ArrayBuffer> {
  const parts = new Uint8Array(BASE_BYTES + HISTORY_BYTES + SKY ** 2);
  const tall = 60 * (kind + 1);
  let last = 0;
  for (let at = 0; at < CELLS ** 2; at += 1) {
    const height = Math.round(tall * heightAt((at % CELLS) / CELLS, Math.floor(at / CELLS) / CELLS));
    // Each value is told by how far it lies from the one before. The sign goes into the last bit.
    const step = height - last;
    const folded = step < 0 ? -2 * step - 1 : 2 * step;
    [parts[at], parts[CELLS ** 2 + at], last] = [folded & 255, folded >> 8, height];
  }
  for (let at = 0; at < HISTORY_BYTES; at += 1) {
    const [across, down] = [(at % ACROSS) / ACROSS, Math.floor(at / ACROSS) / ACROSS];
    parts[BASE_BYTES + at] = Math.floor((4 + 4 * kind) * heightAt(across, down)) + 8 * Math.floor(3 * across);
  }
  for (let at = 0; at < SKY ** 2; at += 1) {
    const height = heightAt((at % SKY) / SKY, Math.floor(at / SKY) / SKY);
    parts[BASE_BYTES + HISTORY_BYTES + at] = 4 * Math.floor(46 + 16 * height);
  }
  return parts;
}

function baseIn(parts: Uint8Array): Int32Array {
  const base = new Int32Array(CELLS ** 2);
  let last = 0;
  for (let at = 0; at < base.length; at += 1) {
    const folded = (parts[at] ?? 0) | ((parts[base.length + at] ?? 0) << 8);
    last += (folded >> 1) ^ -(folded & 1);
    base[at] = last;
  }
  return base;
}

/** Sends some bytes through a stream that packs or unpacks them. Without a blob in between it stays in this thread. */
async function through(
  { readable, writable }: CompressionStream | DecompressionStream,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const writer = writable.getWriter();
  // What goes wrong in the stream is told by the reading of it.
  void writer.write(bytes).catch(() => {});
  void writer.close().catch(() => {});
  return new Uint8Array(await new Response(readable).arrayBuffer());
}

/** The values of a grey picture, one byte for each pixel, exactly as they were packed. */
async function greyOf(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (typeof ImageDecoder === 'undefined') {
    throw new Error('This browser offers no ImageDecoder, so a worker cannot read the heights in a page.');
  }
  const decoder = new ImageDecoder({ data, type: 'image/avif', colorSpaceConversion: 'none' });
  const { image } = await decoder.decode();
  const { codedWidth: across, codedHeight: down, format } = image;
  const bytes = new Uint8Array(image.allocationSize());
  const [first] = await image.copyTo(bytes);
  image.close();
  decoder.close();
  if (first === undefined) throw new Error('The browser gives no pixels of a picture.');
  // Some browsers give the grey values alone and first. Others give four values for each pixel, and grey is all of them.
  const each = /^(?:I4|NV12)/.test(format ?? '') ? 1 : 4;
  const grey = new Uint8Array(across * down);
  for (let row = 0, at = 0; row < down; row += 1) {
    const from = first.offset + row * first.stride;
    for (let pixel = 0; pixel < across; pixel += 1, at += 1) grey[at] = bytes[from + each * pixel] ?? 0;
  }
  return grey;
}

/** The weights are parts of this many, and a base goes in steps of 16 of the steps of the heights. */
const [WEIGHTS, SHIFT] = [1024, 12];

/** For each pixel of a row, the first of the four values of the base round it, and how much each of the four counts. */
const [FIRSTS, COUNTS] = countsAlong();

function countsAlong(): [Uint8Array, Int32Array] {
  const [firsts, counts] = [new Uint8Array(ACROSS), new Int32Array(4 * ACROSS)];
  for (let pixel = 0; pixel < ACROSS; pixel += 1) {
    const at = pixel + BEYOND - CELL / 2;
    const share = ((at % CELL) + 0.5) / CELL;
    firsts[pixel] = Math.floor(at / CELL) - 1;
    const [a, c, d] = [
      ((2 - share) * share - 1) * share,
      ((4 - 3 * share) * share + 1) * share,
      (share - 1) * share * share,
    ].map((count) => Math.round((WEIGHTS * count) / 2)) as [number, number, number];
    counts.set([a, WEIGHTS - a - c - d, c, d], 4 * pixel);
  }
  return [firsts, counts];
}

/** How far the ground lies from its base for each grey value. The steps are fine near 0, and grow with the distance. */
const DISTANCES = Int32Array.from({ length: 256 }, (_, grey) => {
  let growth = 1;
  for (let step = 0; step < Math.abs(grey - 128); step += 1) growth *= 1.025291562;
  const away = 64 * 0.7 * (growth - 1) * Math.sign(grey - 128);
  // The half makes what is cut off by the shift a rounding.
  return Math.round(2 ** SHIFT * (away + 0.5));
});

/**
 * Brings a base up to every pixel, along the usual cubic through four values, and adds what the grey picture says. Each
 * laptop does this for every tile that it shows. So the four values are written out, which is twice as fast.
 */
function raise(base: Int32Array, grey: Uint8Array): Int16Array<ArrayBuffer> {
  const wide = new Int32Array(CELLS * ACROSS);
  for (let row = 0, at = 0; row < CELLS; row += 1) {
    for (let pixel = 0; pixel < ACROSS; pixel += 1, at += 1) {
      const from = row * CELLS + (FIRSTS[pixel] ?? 0);
      const count = 4 * pixel;
      const sum =
        (COUNTS[count] ?? 0) * (base[from] ?? 0) +
        (COUNTS[count + 1] ?? 0) * (base[from + 1] ?? 0) +
        (COUNTS[count + 2] ?? 0) * (base[from + 2] ?? 0) +
        (COUNTS[count + 3] ?? 0) * (base[from + 3] ?? 0);
      wide[at] = sum >> 4;
    }
  }
  const heights = new Int16Array(ACROSS * ACROSS);
  for (let row = 0, at = 0; row < ACROSS; row += 1) {
    const [a = 0, b = 0, c = 0, d = 0] = COUNTS.subarray(4 * row, 4 * row + 4);
    const from = (FIRSTS[row] ?? 0) * ACROSS;
    for (let pixel = from; pixel < from + ACROSS; pixel += 1, at += 1) {
      const sum =
        a * (wide[pixel] ?? 0) +
        b * (wide[pixel + ACROSS] ?? 0) +
        c * (wide[pixel + 2 * ACROSS] ?? 0) +
        d * (wide[pixel + 3 * ACROSS] ?? 0);
      heights[at] = (sum + (DISTANCES[grey[at] ?? 0] ?? 0)) >> SHIFT;
    }
  }
  return heights;
}
