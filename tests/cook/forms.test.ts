import { describe, expect, test } from 'vitest';
import type { Point } from '../../contract/places.ts';
import { FORMS } from '../../contract/specimen-page.ts';
import { isBetween, seedsRound } from '../oracles/matter.ts';
import { randomWholes } from '../random.ts';
import { laidOutOnPage, type RowsRead } from './samples.ts';

/*
 * The forms of a specimen as its page holds them once it has been written and read again. The page counts in shares of
 * the reach, which is 1 m here.
 */

const surface = 'wash: "#808080"';
const away = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

describe('a solid from its corners', () => {
  const random = randomWholes(16n);
  const any = (most: number) => random(-1000 * most, 1000 * most + 1) / 1000;

  async function solidOf(corners: readonly Point[]) {
    const { forms, sides } = await laidOutOnPage(
      `\n  - made of: [{ solid: { corners: ${JSON.stringify(corners)} }, ${surface} }]`,
    );
    const [form] = forms;
    if (!form) throw new Error('A solid is one form.');
    expect([forms.length, form.form]).toEqual([1, FORMS.solid]);
    expect(form.sides).toEqual([0, sides.length]);
    return { middle: form.from, radius: form.radius, sides };
  }

  /** How far a place lies in front of the side that it is furthest in front of. Inside, that is less than nothing. */
  const inFront = ({ middle, sides }: Awaited<ReturnType<typeof solidOf>>, place: Point) => {
    return Math.max(...sides.map(({ out, far }) => dot(out, minus(place, middle)) - far));
  };

  async function expectJust(corners: readonly Point[]) {
    const solid = await solidOf(corners);
    for (const corner of corners) {
      // It holds each of its corners, and the ball round it does so as well.
      expect(inFront(solid, corner)).toBeLessThan(1e-5);
      expect(away(corner, solid.middle)).toBeLessThan(solid.radius * (1 + 1e-6));
    }
    let inside = 0;
    for (let nth = 0; nth < 300; nth += 1) {
      const place: Point = [any(1), any(1), any(1)];
      const far = inFront(solid, place);
      // So close to a side, the 32 bits of a number on the page decide on which side of it a place lies.
      if (Math.abs(far) < 1e-5) continue;
      inside += far < 0 ? 1 : 0;
      expect(far < 0, `${place}`).toBe(isBetween(place, corners));
    }
    return { sides: solid.sides.length, inside };
  }

  test('holds all of them and nothing more, whatever corners they are', async () => {
    let inside = 0;
    for (let round = 0; round < 24; round += 1) {
      const corners = Array.from({ length: random(4, 13) }, (): Point => [any(1), any(1), any(1)]);
      inside += (await expectJust(corners)).inside;
    }
    expect(inside).toBeGreaterThan(500);
  });

  test('has one side where many of them lie in one plane', async () => {
    const cube = [-0.5, 0.5].flatMap((x) => {
      return [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z): Point => [x, y, z]));
    });
    expect((await expectJust(cube)).sides).toBe(6);
    // A column of six sides, as a crystal of quartz has, with a corner in the middle of it that changes nothing.
    const column = [0, 1, 2, 3, 4, 5].flatMap((nth) => {
      const [sine, cosine] = [Math.sin((nth * Math.PI) / 3), Math.cos((nth * Math.PI) / 3)];
      return [-0.8, 0.8].map((z): Point => [0.4 * cosine, 0.4 * sine, z]);
    });
    expect((await expectJust([...column, [0, 0, 0]])).sides).toBe(8);
  });

  test.each([
    [
      'corners that all lie in one plane',
      [
        [0, 0, 0],
        [1, 0, 0],
        [0, 1, 0],
        [1, 1, 0],
      ],
      'has corners that all lie in one plane, so they hold no solid. Move one of them.',
    ],
    [
      'corners all over a ball',
      Array.from({ length: 40 }, (_, nth) => {
        const [up, round] = [1 - (2 * nth + 1) / 40, nth * 2.4];
        const level = Math.sqrt(1 - up * up);
        return [level * Math.cos(round), level * Math.sin(round), up];
      }),
      'sides, and a solid has 32 at most. Give fewer corners, or build it from several solids.',
    ],
  ])('%s: that is refused in plain words', async (_, corners, said) => {
    await expect(solidOf(corners as unknown as Point[])).rejects.toThrow(said);
  });
});

describe('a block that was cut out of something', () => {
  const box: Point = [0.42, 0.34, 0.3];
  const worn = 0.015;
  const corners = [-1, 1].flatMap((x) => {
    return [-1, 1].flatMap((y) => [-1, 1].map((z): Point => [x * box[0], y * box[1], z * box[2]]));
  });

  async function cutOut(more = '') {
    const { forms, sides } = await laidOutOnPage(
      `\n  - made of: [{ block: { box: ${JSON.stringify(box)}, worn: ${worn}${more} }, ${surface} }]`,
    );
    const [form] = forms;
    if (!form) throw new Error('A block is one form.');
    expect([forms.length, form.form]).toEqual([1, FORMS.solid]);
    expect(form.sides).toEqual([0, sides.length]);
    /** How far a place lies in front of the side that it is furthest in front of. Inside, that is less than nothing. */
    const inFront = (place: Point) => {
      return Math.max(...sides.map(({ out, far }) => dot(out, minus(place, form.from)) - far));
    };
    return { sides, inFront, radius: form.radius };
  }

  test('has six faces, and a narrow side along each edge and at each corner', async () => {
    const { sides, inFront, radius } = await cutOut();
    expect(sides.length).toBe(6 + 12 + 8);
    for (const { out } of sides) expect(Math.hypot(...out)).toBeCloseTo(1, 6);
    // The middle of each face is as whole as it was cut.
    for (const axis of [0, 1, 2]) {
      for (const end of [-1, 1]) {
        const middle = box.map((far, at) => (at === axis ? end * far : 0)) as unknown as Point;
        expect(Math.abs(inFront(middle))).toBeLessThan(1e-6);
      }
    }
    for (const corner of corners) {
      expect(inFront(corner)).toBeGreaterThan(0.5 * worn);
      expect(Math.hypot(...corner)).toBeLessThan(radius * (1 + 1e-6));
    }
  });

  test('is worn by no more than it says, at every edge by an amount of its own', async () => {
    const { inFront } = await cutOut();
    const random = randomWholes(26n);
    for (let nth = 0; nth < 2000; nth += 1) {
      const place = box.map((far) => (random(-1000, 1001) / 1000) * (far - 1.7 * worn)) as unknown as Point;
      expect(inFront(place), `${place}`).toBeLessThan(0);
    }
    const lost = [-1, 1].flatMap((x) => [-1, 1].map((y) => inFront([x * box[0], y * box[1], 0])));
    expect(new Set(lost.map((far) => far.toFixed(6))).size).toBe(4);
    for (const far of lost) expect(far).toBeLessThan(1.2 * worn);
  });

  test('has lost a piece at one corner where it says so, and a smaller one across from there', async () => {
    const [whole, broken] = [await cutOut(), await cutOut(', broken: 0.08')];
    const more = corners.map((corner) => broken.inFront(corner) - whole.inFront(corner));
    expect(more.filter((far) => far > 0.07).length).toBe(1);
    expect(more.filter((far) => far > 0.04).length).toBe(2);
    const [first, second] = corners.filter((_, nth) => (more[nth] as number) > 0.04) as [Point, Point];
    expect(first.map((far) => 0 - far)).toEqual(second);
  });

  test('is the same one from the same seed, and another one from another', async () => {
    const [once, again, other] = [await cutOut(), await cutOut(', seed: 1'), await cutOut(', seed: 2')];
    expect(again.sides).toEqual(once.sides);
    expect(other.sides).not.toEqual(once.sides);
  });

  test('that would lose more than it has is refused in plain words', async () => {
    const said =
      'loses more at its edges or corners than it has. Give "worn" and "broken" at most half of the smallest number in "box".';
    await expect(cutOut(', broken: 0.16')).rejects.toThrow(said);
  });
});

describe('a block of grains', () => {
  interface Block {
    readonly box: Point;
    readonly count: number;
    readonly sorts: readonly { readonly share: number; readonly size: number }[];
  }
  const BLOCKS: readonly [string, Block][] = [
    ['of one sort', { box: [0.5, 0.5, 0.5], count: 200, sorts: [{ share: 1, size: 1 }] }],
    [
      'of four sorts and as many sizes, as granite has',
      {
        box: [0.5, 0.5, 0.5],
        count: 220,
        sorts: [
          { share: 0.32, size: 0.9 },
          { share: 0.26, size: 1.35 },
          { share: 0.31, size: 1.1 },
          { share: 0.1, size: 0.6 },
        ],
      },
    ],
    [
      'that is long and flat',
      {
        box: [0.9, 0.3, 0.1],
        count: 120,
        sorts: [
          { share: 2, size: 1 },
          { share: 1, size: 1.5 },
        ],
      },
    ],
    ['of a few', { box: [0.3, 0.3, 0.3], count: 5, sorts: [{ share: 1, size: 1 }] }],
  ];

  function laidOut({ box, count, sorts }: Block, seed = 5) {
    const all = sorts.map(({ share, size }, nth) => {
      return `{ sort: sort ${nth + 1}, share: ${share}, size: ${size}, wash: "#80808${nth}" }`;
    });
    return laidOutOnPage(`
  - made of: [{ grains: { box: ${JSON.stringify(box)}, count: ${count}, seed: ${seed}, sorts: [${all.join(', ')}] } }]`);
  }

  test.each(BLOCKS)(
    '%s: each cell names the grains round any place in it, the nearest among them',
    async (_, given) => {
      const { box, count, sorts } = given;
      const { entry, grains, near, forms, sides } = await laidOut(given);
      const { block } = entry;
      if (!block) throw new Error('This specimen has a block.');
      expect(grains).toHaveLength(count);
      expect(near).toHaveLength(block.cells[0] * block.cells[1] * block.cells[2]);
      expect(block.sorts).toHaveLength(sorts.length);
      expect(grains.every(({ sort }) => sort < sorts.length)).toBe(true);
      // The block is one solid with six sides, and reaches as far as the recipe says.
      expect(forms.map(({ form }) => form)).toEqual([FORMS.grains]);
      expect(sides.map(({ far }) => far)).toEqual(
        [0, 0, 1, 1, 2, 2].map((axis) => Math.fround(box[axis] as number)),
      );
      const random = randomWholes(29n);
      let nearest = 0;
      let beside = 0;
      const places = 4000;
      for (let nth = 0; nth < places; nth += 1) {
        const shares = [0, 1, 2].map(() => random(0, 1_000_000) / 1_000_000) as unknown as Point;
        const place = shares.map(
          (share, axis) => (box[axis] as number) * (2 * share - 1),
        ) as unknown as Point;
        const [x, y, z] = shares.map((share, axis) => Math.floor(share * (block.cells[axis] as number))) as [
          number,
          number,
          number,
        ];
        const named = near[x + block.cells[0] * (y + block.cells[1] * z)] ?? [];
        const [first, second] = seedsRound(place, grains);
        nearest += named.includes(first as number) ? 1 : 0;
        beside += named.includes(second as number) ? 1 : 0;
      }
      // The grain that a place belongs to is always named, and so is the one that it borders on.
      expect([nearest, beside]).toEqual([places, places]);
    },
  );

  test.each(BLOCKS)(
    '%s: the names in a cell are those nearest to its middle, in their order',
    async (_, given) => {
      const { entry, grains, near } = await laidOut(given);
      const cells = entry.block?.cells as Point;
      for (const [cell, named] of near.entries()) {
        const at = [
          cell % cells[0],
          Math.floor(cell / cells[0]) % cells[1],
          Math.floor(cell / cells[0] / cells[1]),
        ];
        const middle = at.map((nth, axis) => {
          return (given.box[axis] as number) * ((2 * nth + 1) / (cells[axis] as number) - 1);
        }) as unknown as Point;
        const far = (seed: number | undefined) => {
          const grain = grains[seed ?? 0] as RowsRead['grains'][number];
          return away(middle, grain.at) - grain.grown;
        };
        const truth = seedsRound(middle, grains).slice(0, 12);
        // Two seeds that are as good as equally far off can change places in the 32 bits of the page.
        for (const [nth, seed] of named.entries())
          expect(far(seed)).toBeCloseTo(far(truth[nth] ?? truth.at(-1)), 5);
      }
    },
  );

  test('another seed gives another block, and the same one the same', async () => {
    const [, given] = BLOCKS[1] as [string, Block];
    const [one, again, other] = [await laidOut(given), await laidOut(given), await laidOut(given, 6)];
    expect(again).toEqual(one);
    expect(other.grains).not.toEqual(one.grains);
  });

  test('a second one in a specimen is refused in plain words', async () => {
    const grains =
      '{ grains: { box: [0.1, 0.1, 0.1], count: 3, sorts: [{ sort: one, share: 1, wash: "#808080" }] } }';
    await expect(
      laidOutOnPage(`\n  - made of: [${grains}]\n  - { name: other, made of: [${grains}] }`),
    ).rejects.toThrow('"other" of "block:samples/x" is a second block of grains. A specimen holds one.');
  });
});

describe('a thread', () => {
  test('runs through every place that it is given, without a gap, and grows thinner evenly', async () => {
    const through: Point[] = [
      [0, 0, 0],
      [0.3, 0, 0],
      [0.3, 0.4, 0],
      [0, 0.4, 0.2],
    ];
    const { forms } = await laidOutOnPage(
      `\n  - made of: [{ thread: { through: ${JSON.stringify(through)}, radius: 0.02, end: 0.01 }, ${surface} }]`,
    );
    expect(new Set(forms.map(({ form }) => form))).toEqual(new Set([FORMS.rod]));
    const joints = forms.map(({ from }) => from);
    for (const place of through) {
      const all = [...joints, forms.at(-1)?.to as Point];
      expect(Math.min(...all.map((joint) => away(joint, place)))).toBeLessThan(1e-6);
    }
    for (const [nth, { from, to, along, radius, end }] of forms.entries()) {
      const next = forms[nth + 1];
      expect(along[1] - along[0]).toBeCloseTo(away(from, to), 5);
      if (!next) continue;
      expect([next.from, next.radius, next.along[0]]).toEqual([to, end, along[1]]);
      expect(end).toBeLessThan(radius);
    }
    expect([forms[0]?.radius, forms.at(-1)?.end]).toEqual([Math.fround(0.02), Math.fround(0.01)]);
  });

  test('comes back to its start where it is closed', async () => {
    const { forms } = await laidOutOnPage(
      `\n  - made of: [{ thread: { through: [[0, 0, 0], [0.3, 0, 0], [0, 0.3, 0]], radius: 0.02, closed: true }, ${surface} }]`,
    );
    expect(forms.at(-1)?.to).toEqual(forms[0]?.from);
  });

  test.each([
    ['a ball', 0.4, undefined],
    ['an egg', 0.2, 0.7],
  ])(
    'that wanders about in %s is as long as it is said to be, and never leaves it',
    async (_, within, long) => {
      const more = long === undefined ? '' : `, long: ${long}`;
      const { forms } = await laidOutOnPage(
        `\n  - made of: [{ tangle: { within: ${within}${more}, length: 12, bend: 0.1, radius: 0.01 }, ${surface} }]`,
      );
      const [level, up] = [within, long ?? within];
      for (const { from, to, radius } of forms) {
        for (const [x, y, z] of [from, to]) {
          expect(Math.hypot(x / (level - radius), y / (level - radius), z / (up - radius))).toBeLessThan(
            1 + 1e-5,
          );
        }
      }
      // Where it comes to the side it is held back a little, so it may be somewhat shorter.
      expect(forms.at(-1)?.along[1]).toBeGreaterThan(0.95 * 12);
      expect(forms.at(-1)?.along[1]).toBeLessThan(1.01 * 12);
    },
  );
});
