import { describe, expect, test } from 'vitest';
import { FORMS } from '../../contract/specimen-page.ts';
import type { Specimen } from '../../contract/specimens.ts';
import { layOut } from '../../cook/specimen/lay-out.ts';
import { onPage, pageOfSpecimen, toLayOut } from '../../cook/specimen/page.ts';
import { laidOutOnPage, matterWorld, openedSpecimen, sampleOf } from './samples.ts';

/* The page of a specimen, from the recipe to the bytes and back again. */

/** A specimen with one of everything in it. */
const EVERYTHING = sampleOf(
  `
  - name: forms
    made of:
      - { ball: { at: [0.1, 0, 0], radius: 0.05 }, wash: "#aa0000" }
      - { egg: { from: [0, 0, -0.1], to: [0, 0, 0.1], radius: 0.05 }, wash: "#00aa00", clear: 0.5 }
      - { rod: { from: [0, 0, 0], to: [0, 0.2, 0], radius: 0.02, end: 0.01 }, wash: "#aa0000" }
      - { solid: { corners: [[0, 0, 0], [0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.1]] }, wash: "#0000aa", look: glassy }
      - { thread: { through: [[0, 0, 0], [0.1, 0, 0], [0.1, 0.1, 0]], radius: 0.01 }, wash: "#aa0000" }
      - { tangle: { within: 0.2, length: 1, bend: 0.1, radius: 0.01 }, wash: "#aa0000", glow: 2 }
      - { dots: { count: 50, at: [0, 0.1, 0], shell: { radius: 0.1, number: 2 } }, wash: "#ffffff" }
    copies: [{ ring: { count: 5, radius: 0.4 } }]
    moves:
      stray: 0.02
      rock: { by: 20 }
      wave: { toward: [0, 0, 1], aside: 0.03, long: 0.2, runs: 2 }
    in the way: makes way
  - made of:
      - grains: { box: [0.3, 0.3, 0.3], count: 30, sorts: [{ sort: one, share: 1, wash: "#aa0000" }] }
    in the way: is cut
  - name: crowd
    made of: [{ dots: { count: 5, within: 0.01 }, wash: "#ffffff" }]
    copies: [{ crowd: { count: 40, box: [1, 1, 1], apart: 0.1, within: 1 } }]
  - name: balls
    made of: [{ ball: { at: [0, 0, 0], radius: 0.05 }, wash: "#00aa00" }]
    copies: [{ crowd: { count: 40, box: [1, 1, 1], apart: 0.1, within: 1 } }]`,
  'next: { specimen: block:samples/y, at: [0, 0, 0.5] }\nreach: 2',
);

const SAMPLES: readonly (readonly [string, Specimen])[] = [
  ['one of everything', EVERYTHING],
  ...matterWorld().specimens.map((specimen) => [specimen.id, specimen] as const),
];

describe.each(SAMPLES)('the page of %s', (_, specimen) => {
  test('says when it is read again what was written into it', async () => {
    const { header, rows, specimen: held } = await openedSpecimen(await pageOfSpecimen(specimen));
    const { head, entry, rows: written } = onPage(specimen);
    expect(header).toEqual(head);
    expect(held.entry).toEqual(JSON.parse(JSON.stringify(entry)));
    // The page has 32 bits for each number of a row.
    const short = <Value>(value: Value): Value => {
      return JSON.parse(JSON.stringify(value), (_, held) =>
        typeof held === 'number' ? Math.fround(held) + 0 : held,
      );
    };
    const near = Array.from({ length: written.near.length / 12 }, (_, cell) => {
      return written.near.slice(12 * cell, 12 * cell + 12);
    });
    const sides = written.sides.map(([x, y, z, far]) => ({ out: [x, y, z], far }));
    expect(short(rows)).toEqual(short({ ...written, sides, near }));
  });

  test('is the same page each time that it is made', async () => {
    const [one, other] = [await pageOfSpecimen(specimen), await pageOfSpecimen(structuredClone(specimen))];
    expect(other.name).toBe(one.name);
    expect(Buffer.compare(one.file, other.file)).toBe(0);
  });

  test('is a small part of what the page of a thing just chosen may take', async () => {
    const { laidOut, files } = await layOut(toLayOut(specimen));
    if ('fault' in laidOut) throw new Error(laidOut.fault);
    expect(files.map(({ name, file }) => ({ page: name, bytes: file.length }))).toEqual([laidOut]);
    expect(laidOut.bytes).toBeLessThan(32 * 1024);
  });
});

test('every length on a page is a share of the reach, and every place is counted from where the way goes on', async () => {
  const { rows, specimen } = await openedSpecimen(await pageOfSpecimen(EVERYTHING));
  const { entry } = specimen;
  // It reaches 2 m, and the way goes on 0.5 m above its middle.
  expect(entry.middle).toEqual([0, 0, -0.25]);
  const [ball, egg, rod, solid] = rows.forms;
  expect([ball, egg, rod, solid].map((form) => form?.form)).toEqual([
    FORMS.ball,
    FORMS.egg,
    FORMS.rod,
    FORMS.solid,
  ]);
  expect(ball?.from[0]).toBeCloseTo(0.05, 6);
  expect(ball?.radius).toBeCloseTo(0.025, 6);
  expect([rod?.radius, rod?.end].map((radius) => radius?.toFixed(4))).toEqual(['0.0100', '0.0050']);
  for (const { at } of rows.copies.slice(0, 5)) {
    expect(Math.hypot(at[0], at[1])).toBeCloseTo(0.2, 6);
    expect(at[2]).toBeCloseTo(-0.25, 6);
  }
  const [forms, block, crowd, balls] = entry.pieces;
  expect(forms?.copies).toEqual([0, 5]);
  expect(forms?.moves).toEqual({
    stray: 0.01,
    rock: { by: 20 },
    wave: { toward: [0, 0, 1], aside: 0.015, long: 0.1, runs: 2 },
    inStep: false,
  });
  expect(forms?.dots).toEqual([
    {
      count: 50,
      at: [0, 0.05, 0],
      pixels: 1.5,
      shell: { radius: 0.05, number: 2 },
      seed: 1,
      surface: expect.any(Number),
    },
  ]);
  expect([forms?.hasClear, forms?.hasSolid, block?.hasClear, block?.hasSolid]).toEqual([
    true,
    true,
    false,
    true,
  ]);
  // Only its dots are drawn of this one, and they are none of the two.
  expect([crowd?.hasClear, crowd?.hasSolid, crowd?.forms[1]]).toEqual([false, false, 0]);
  // They hang on copies that are there one by one. The chip repeats what has no dots.
  expect(crowd?.repeat).toBeUndefined();
  expect(balls?.repeat?.steps[0]).toEqual([0.5, 0, 0]);
  expect(entry.block?.box).toEqual([0.15, 0.15, 0.15]);
});

test('two forms that look alike share one surface', async () => {
  const { entry } = await laidOutOnPage(`
  - made of:
      - { ball: { radius: 0.1 }, wash: "#808080" }
      - { ball: { at: [0, 0, 0.5], radius: 0.2 }, wash: "#808080", rough: 0.5 }
      - { ball: { at: [0, 0, -0.5], radius: 0.2 }, wash: "#808080", rough: 0.6 }`);
  expect(entry.surfaces).toEqual([
    { wash: '#808080', rough: 0.5, clear: 0, glow: 0 },
    { wash: '#808080', rough: 0.6, clear: 0, glow: 0 },
  ]);
});

describe('what no page can hold is refused, and the message says what to do', () => {
  const faultOf = async (pieces: string) => {
    const { laidOut, files } = await layOut(toLayOut(sampleOf(pieces)));
    expect(files).toEqual([]);
    return 'fault' in laidOut ? laidOut.fault.split('\n') : [];
  };
  const crowd = `made of: [{ ball: { radius: 0.001 }, wash: "#808080" }]
    copies: [{ crowd: { count: 4096, box: [1, 1, 1], apart: 0.005 } }]`;
  const tangle =
    'made of: [{ tangle: { within: 0.9, length: 300, bend: 0.1, radius: 0.01 }, wash: "#808080" }]';

  test('a page that is too large names the specimen, its size, and which of its pieces take the most', async () => {
    const said = await faultOf(`\n  - ${tangle}\n  - name: dust\n    ${crowd}`);
    expect(said).toEqual([
      expect.stringMatching(
        /^The page of the specimen "block:samples\/x" takes 1[3-9]\d\.\d KiB, and it may take no more than 128 KiB\.$/,
      ),
      'Whoever zooms into it waits for this page. Each of its pieces takes, by itself:',
      expect.stringMatching(/^ {2}\d+\.\d KiB {2}"dust"$/),
      expect.stringMatching(/^ {2}\d+\.\d KiB {2}"piece 1"$/),
      'Lay out fewer copies of the largest, or build it from fewer forms. A crowd or a frame that repeats takes one box of it.',
    ]);
    const [dust, piece] = said.slice(2, 4).map((line) => Number.parseFloat(line));
    expect(dust).toBeGreaterThan(piece as number);
  });

  test('a page whose solids have too many corners says how many there are, and what costs nothing', async () => {
    const box = Array.from({ length: 1025 }, (_, nth) => {
      const [x, y, z] = [nth % 16, Math.floor(nth / 16) % 16, Math.floor(nth / 256)].map((at) => at / 20);
      const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((corner) => {
        return `[${(x as number) + 0.03 * (corner % 2)}, ${(y as number) + 0.03 * (Math.floor(corner / 2) % 2)}, ${(z as number) + 0.03 * Math.floor(corner / 4)}]`;
      });
      return `      - { solid: { corners: [${corners.join(', ')}] }, wash: "#808080" }`;
    });
    const [said] = await faultOf(`\n  - made of:\n${box.join('\n')}`);
    // Eight corners for each of 1,025 boxes, and two triangles for each of their six sides.
    expect(said).toBe(
      'The solids of "block:samples/x" have 8200 corners and 12300 triangles, and a page holds 8192 and 16384 at most. Build a piece from fewer solids, or from ones with fewer sides. More copies of a piece cost nothing here.',
    );
  });

  test('a page with too many pieces, clouds of dots or surfaces says how many there are, and what to do', async () => {
    const ball = (wash: string) => `\n      - { ball: { radius: 0.1 }, wash: "${wash}" }`;
    const cloud =
      '\n      - { dots: { count: 10, shell: { radius: 0.1, number: 1 }, seed: 1 }, wash: "#808080" }';
    const pieces = Array.from({ length: 33 }, () => `\n  - made of:${ball('#808080')}`).join('');
    const washes = Array.from({ length: 65 }, (_, nth) => ball(`#8080${(16 + nth).toString(16)}`)).join('');
    expect(await faultOf(pieces)).toEqual([
      '"block:samples/x" has 33 pieces, and a page of a specimen holds 32 at most. Build two of them as one. A piece can have many forms, and many copies.',
    ]);
    expect(await faultOf(`\n  - made of:${cloud.repeat(17)}`)).toEqual([
      '"block:samples/x" has 17 clouds of dots, and a page of a specimen holds 16 at most. Leave some out, or give one cloud more dots.',
    ]);
    expect(await faultOf(`\n  - made of:${washes}`)).toEqual([
      '"block:samples/x" has 65 surfaces that differ, and a page of a specimen holds 64 at most. Give more of its forms the same wash, look and roughness.',
    ]);
  });

  test('a page with too many rows says how many there are, and what takes them', async () => {
    const [said] = await faultOf(`\n  - ${crowd}\n  - ${crowd}`);
    // Two rows for each of 8,192 copies, three for each of the two balls.
    expect(said).toBe(
      '"block:samples/x" takes 16390 rows, and a page of a specimen holds 16384 at most. Three rows go to each form and two to each copy. Lay out fewer copies, or build a piece from fewer forms.',
    );
  });
});
