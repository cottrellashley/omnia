import { describe, expect, test } from 'vitest';
import type { Style } from '../../../contract/buildings.ts';
import type { Offset } from '../../../contract/plane.ts';
import { type Placed, solidOf } from '../../../kit/templates/building/from-recipe.ts';
import { bytesOf, solidAt } from '../../../kit/templates/building/packed.ts';
import {
  bytesOfCover,
  coverAt,
  layerIn,
  MADE_BY_PEOPLE,
  MOST_DOUBLED,
  ownOfCover,
  ownOfField,
  type PieceOfCover,
  partOfWay,
  partsOfCover,
  rounded,
  STEPS_OF_WAY,
  shapeAt,
  stepOf,
} from '../../../kit/templates/cover/packed.ts';
import { randomWholes } from '../../random.ts';
import { randomBuildings, randomSight } from '../building/forms.ts';

/* The pieces that cover the ground, as they lie on a page. */

const random = randomWholes(15n);

/** A piece of any size, from a flower bed to a park. Its lines may cross, because nothing here asks for its area. */
function randomPiece(): { readonly piece: PieceOfCover; readonly doubled: number } {
  const doubled = random(0, MOST_DOUBLED + 1);
  const far = random(300, 40_000);
  const line = Array.from({ length: random(3, 60) }, (): Offset => {
    return [random(-far, far) / 40, random(-far, far) / 40];
  });
  const sort = random(0, 3);
  if (sort === 0) return { piece: { line, width: random(50, 4000) / 100 }, doubled };
  return { piece: sort === 1 ? { line } : { line, cuts: line.map(() => random(0, 2) === 1) }, doubled };
}

const packed = Array.from({ length: 1000 }, () => {
  const { piece, doubled } = randomPiece();
  const kept = rounded(piece, doubled);
  return { piece, doubled, kept, bytes: bytesOfCover(kept, doubled) };
}).filter(({ kept }) => kept.line.length >= 3);

const built = randomBuildings(4n, 200).map(({ building, style }, at) => {
  const { solid } = solidOf(building, style as Style, () => 0) as Placed;
  return bytesOf(solid, randomSight(BigInt(at), solid));
});

describe('a piece of cover as bytes', () => {
  test('comes back as it was rounded, to the last bit', () => {
    expect(packed.length).toBeGreaterThan(900);
    for (const { kept, bytes } of packed) expect(coverAt(bytes, 0)).toEqual(kept);
  });

  test('has every corner within half a step of its place, and leaves out only those that fall together', () => {
    for (const { piece, doubled, kept } of packed) {
      const half = (stepOf(doubled) / 2) * Math.SQRT2 + 1e-9;
      for (const corner of piece.line) {
        const near = kept.line.map((other) => Math.hypot(corner[0] - other[0], corner[1] - other[1]));
        expect(Math.min(...near)).toBeLessThanOrEqual(half);
      }
      expect(kept.line.length).toBeLessThanOrEqual(piece.line.length);
    }
  });

  test('has a cut where the way between two of its corners was one', () => {
    const [a, b, c, d]: Offset[] = [
      [0, 0],
      [8, 0],
      [8, 8],
      [0, 8],
    ];
    // Two corners fall on the second, and one on the first. The way on from there is that of the last of them.
    const line = [a, [8.1, 0.1], b, c, d, [0.1, 0]] as Offset[];
    const cuts = [true, false, true, false, true, false];
    expect(rounded({ line, cuts }, 5)).toEqual({ line: [a, b, c, d], cuts: [true, true, false, true] });
    // One without any is the same as if nobody had spoken of cuts.
    expect(rounded({ line, cuts: cuts.map(() => false) }, 5)).toEqual({ line: [a, b, c, d] });
  });

  test('stands among houses, and one step after the other tells which is which', () => {
    const shapes = packed.flatMap(({ bytes }, at) => {
      const house = built[at % built.length] as Uint8Array;
      return [
        { isCover: true, bytes },
        { isCover: false, bytes: house },
      ];
    });
    const page = Uint8Array.from(shapes.flatMap(({ bytes }) => [...bytes]));
    let at = 0;
    for (const { isCover, bytes } of shapes) {
      expect(shapeAt(page, at)).toEqual({ isCover, next: at + bytes.length });
      at += bytes.length;
    }
    expect(at).toBe(page.length);
  });

  test('takes a triangle for every corner but two, and a way one flat piece for each stretch', () => {
    const line: Offset[] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ];
    expect(partsOfCover({ line })).toBe(2);
    expect(partsOfCover({ line, width: 3 })).toBe(3);
  });
});

describe('covers that lie over one another on made ground', () => {
  test.each([1, 2, 3, 4])('come out one after the other, the highest first, where there are %i', (many) => {
    let step = 0;
    for (let nth = many - 1; nth >= 0; nth -= 1) {
      const { from, to } = partOfWay(nth, many);
      expect(from).toBe(step);
      expect(to - from).toBe(STEPS_OF_WAY / many);
      step = to;
    }
    expect(step).toBe(STEPS_OF_WAY);
  });

  test('say so in the fourth of their bytes, which is 0 for one that takes the whole way', () => {
    expect([...ownOfCover(7, 770)]).toEqual([7, 2, 3, 0, 0]);
    expect(ownOfCover(7, 770, partOfWay(0, 1))).toEqual(ownOfCover(7, 770));
    const own = ownOfCover(7, 770, partOfWay(1, 4));
    expect(layerIn(own)).toBe(770);
    // It begins after 6 of the 12 steps, and is out 3 steps before the end.
    expect(own[3]).toBe(6 + 16 * 3);
  });

  test.each([1, 2, 3, 4])(
    'leave the first part of the way to what people made of them, where there are %i',
    (many) => {
      let step = MADE_BY_PEOPLE.to;
      for (let nth = many - 1; nth >= 0; nth -= 1) {
        const { from, to } = partOfWay(nth, many, MADE_BY_PEOPLE.to);
        expect(from).toBe(step);
        expect(to).toBeGreaterThan(from);
        step = to;
      }
      expect(step).toBe(STEPS_OF_WAY);
    },
  );

  test('are told from a field by the last byte, which is its number and never 0', () => {
    const own = ownOfField(7, 770, { rows: 200, number: 31 });
    expect([...own]).toEqual([7, 2, 3, 200, 31]);
    expect(layerIn(own)).toBe(770);
  });
});

test('a page that ends too early is refused, and nobody reads on for ever', () => {
  for (const { bytes } of packed.slice(0, 100)) {
    for (const length of [0, 1, 2, Math.floor(bytes.length / 2), bytes.length - 1]) {
      expect(() => coverAt(bytes.subarray(0, length), 0)).toThrow('goes on beyond the end of its page');
    }
  }
  for (const bytes of built.slice(0, 100)) {
    for (const length of [0, 1, 2, Math.floor(bytes.length / 2), bytes.length - 1]) {
      expect(() => solidAt(bytes.subarray(0, length), 0)).toThrow('goes on beyond the end of its page');
    }
  }
});
