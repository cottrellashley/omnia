import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { heightAt } from '../../apps/rig/shapes/heights.ts';
import { type PackedPage, packGround, unpackGround } from '../../apps/rig/shapes/page-of-ground.ts';
import { randomWholes } from '../random.ts';

/*
 * A page of the plain ground, unpacked outside of a browser. Something that is no browser stands in for the reader of
 * pictures here, and gives a random grey picture. What becomes of it is held against a slow sum.
 */

const ACROSS = 260;
/** One value of the base stands for 8 x 8 pixels, and the middle of the first lies 10 pixels before the first pixel. */
const [CELL, CELLS, BEFORE] = [8, 36, 10];
const STEPS_A_PIXEL = 64;

const random = randomWholes(62n);
const GREY = Uint8Array.from({ length: ACROSS ** 2 }, () => random(0, 256));

/** Stands in for the reader of pictures of a browser, which gives its pixels in one of several ways. */
function readsPicturesAs(format: string, each: number, padding: number): void {
  const stride = each * ACROSS + padding;
  const image = {
    codedWidth: ACROSS,
    codedHeight: ACROSS,
    format,
    allocationSize: () => stride * ACROSS,
    async copyTo(into: Uint8Array) {
      for (const [at, grey] of GREY.entries()) {
        const first = Math.floor(at / ACROSS) * stride + (at % ACROSS) * each;
        into.fill(grey, first, first + each);
      }
      return [{ offset: 0, stride }];
    },
    close() {},
  };
  class Reader {
    decode = async () => ({ image });
    close() {}
  }
  vi.stubGlobal('ImageDecoder', Reader);
}
afterEach(() => {
  vi.unstubAllGlobals();
});

let pages: readonly PackedPage[];
beforeAll(async () => {
  pages = await packGround();
});

/** The usual cubic through four values in a row, at a share of the way between the middle two. */
function through([a, b, c, d]: readonly [number, number, number, number], share: number): number {
  return b + (share / 2) * (c - a + share * (2 * a - 5 * b + 4 * c - d + share * (3 * (b - c) + d - a)));
}

/** The height at a pixel, in steps, worked out by itself and with fractions. */
function heightThere(kind: number, across: number, down: number): number {
  const base = (x: number, y: number) => Math.round(60 * (kind + 1) * heightAt(x / CELLS, y / CELLS));
  const [x, y] = [(across + BEFORE + 0.5) / CELL, (down + BEFORE + 0.5) / CELL];
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const row = (at: number) => {
    return through([base(left - 1, at), base(left, at), base(left + 1, at), base(left + 2, at)], x - left);
  };
  const raised = through([row(top - 1), row(top), row(top + 1), row(top + 2)], y - top);
  const step = (GREY[down * ACROSS + across] ?? 0) - 128;
  const far = Math.exp((Math.abs(step) * Math.log(1 + 16 / 0.7)) / 127) - 1;
  // The base goes in steps of 1/4 pixel.
  return STEPS_A_PIXEL * (raised / 4 + 0.7 * far * Math.sign(step));
}

describe.for([
  { name: 'flat ground', kind: 0 },
  { name: 'hills', kind: 1 },
  { name: 'a coast', kind: 2 },
  { name: 'mountains', kind: 3 },
])('$name', ({ kind }) => {
  const page = () => pages[kind] as PackedPage;

  test('has the heights that a slow sum gives, to 1/40 of a pixel', async () => {
    readsPicturesAs('I444', 1, 28);
    const { heights } = await unpackGround(page());
    expect(heights).toHaveLength(ACROSS ** 2);
    let furthest = 0;
    for (const [at, height] of heights.entries()) {
      const slow = heightThere(kind, at % ACROSS, Math.floor(at / ACROSS));
      furthest = Math.max(furthest, Math.abs(height - slow) / STEPS_A_PIXEL);
    }
    expect(furthest).toBeLessThan(1 / 40);
  });

  test('is the same where a browser gives four values for each pixel', async () => {
    readsPicturesAs('I420', 1, 0);
    const once = await unpackGround(page());
    readsPicturesAs('BGRA', 4, 16);
    expect(await unpackGround(page())).toEqual(once);
  });
});

test('a page of which one bit is wrong is refused', async () => {
  readsPicturesAs('I420', 1, 0);
  const [{ name, bytes }] = pages as [PackedPage];
  const wrong = new Uint8Array(bytes.slice(0));
  wrong[wrong.length - 1] = (wrong.at(-1) ?? 0) ^ 1;
  await expect(unpackGround({ name, bytes: wrong.buffer })).rejects.toThrow(
    'does not hold what its name says',
  );
});

test('a browser that cannot read a picture in a worker says so', async () => {
  await expect(unpackGround(pages[0] as PackedPage)).rejects.toThrow('This browser offers no ImageDecoder');
});
