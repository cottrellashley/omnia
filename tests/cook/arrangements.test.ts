import { describe, expect, test } from 'vitest';
import type { Point } from '../../contract/places.ts';
import { type CopyRead, laidOutOnPage } from './samples.ts';

/*
 * Where the copies of a piece lie, as the page of a specimen holds them once it has been written and read again. The
 * page counts in shares of the reach, which is 1 m here wherever nothing else is said.
 */

/** The copies of one small ball. */
async function copiesOf(arrangements: string) {
  const { copies, entry } = await laidOutOnPage(`
  - made of: [{ ball: { radius: 0.001 }, wash: "#808080" }]
    copies: ${arrangements}`);
  return { copies, repeat: entry.pieces[0]?.repeat };
}

/** Where a place in a copy comes to lie, by the table of the nine numbers that every book has for such a turn. */
function carried({ at, size, turn: [x, y, z, w] }: CopyRead, [a, b, c]: Point): Point {
  return [
    at[0] + size * ((1 - 2 * (y * y + z * z)) * a + 2 * (x * y - z * w) * b + 2 * (x * z + y * w) * c),
    at[1] + size * (2 * (x * y + z * w) * a + (1 - 2 * (x * x + z * z)) * b + 2 * (y * z - x * w) * c),
    at[2] + size * (2 * (x * z - y * w) * a + 2 * (y * z + x * w) * b + (1 - 2 * (x * x + y * y)) * c),
  ];
}

function expectNear(points: readonly Point[], truth: readonly Point[]): void {
  const inDigits = (points: readonly Point[]) =>
    points.map((point) => point.map((at) => Math.round(at * 1e5) + 0));
  expect(inDigits(points)).toEqual(inDigits(truth));
}

const ORIGIN: Point = [0, 0, 0];
const away = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const places = (copies: readonly CopyRead[]) => copies.map(({ at }) => at);

test('without an arrangement there is one copy, in the middle, as the recipe has it', async () => {
  const { copies, repeat } = await copiesOf('[]');
  expect(copies).toEqual([{ at: ORIGIN, size: 1, turn: [0, 0, 0, 1] }]);
  expect(repeat).toBeUndefined();
});

test('a copy at a place of its own is turned leftward for whoever looks back along the axis', async () => {
  const { copies } = await copiesOf(`
      - places:
          - { at: [0.1, 0.2, 0.3] }
          - { turned: { about: [0, 0, 5], by: 90 }, size: 0.5 }
          - { at: [0, 0, 0.1], turned: { about: [1, 0, 0], by: -90 } }`);
  expectNear(places(copies), [[0.1, 0.2, 0.3], ORIGIN, [0, 0, 0.1]]);
  const [, turned, back] = copies as [CopyRead, CopyRead, CopyRead];
  // Whoever looks down from the end of z sees x go over to y, and at half the size it comes half as far.
  expectNear(
    [carried(turned, [1, 0, 0]), carried(turned, [0, 1, 0])],
    [
      [0, 0.5, 0],
      [-0.5, 0, 0],
    ],
  );
  expectNear([carried(back, [0, 1, 0])], [[0, 0, -0.9]]);
});

test('the copies of a ring lie evenly round z, and each is turned as far as it has gone round', async () => {
  const { copies } = await copiesOf('[{ ring: { count: 6, radius: 0.5 } }]');
  const [half, high] = [0.5, Math.sqrt(3) / 2];
  const round: Point[] = [
    [1, 0, 0],
    [half, high, 0],
    [-half, high, 0],
    [-1, 0, 0],
    [-half, -high, 0],
    [half, -high, 0],
  ];
  expectNear(
    places(copies),
    round.map(([x, y]) => [x / 2, y / 2, 0]),
  );
  // What points along x in the piece points outward in every copy, and what points up still does.
  expectNear(
    copies.map((copy) => carried(copy, [0.1, 0, 0])),
    round.map(([x, y]) => [0.6 * x, 0.6 * y, 0]),
  );
  expectNear(
    copies.map((copy) => carried(copy, [0, 0, 0.1])),
    round.map(([x, y]) => [x / 2, y / 2, 0.1]),
  );
});

test('the copies of a row lie one step apart, from the middle on, and each is turned further about that way', async () => {
  const { copies } = await copiesOf('[{ row: { count: 5, step: [0, 0.2, 0], turn: 90 } }]');
  expectNear(
    places(copies),
    [0, 1, 2, 3, 4].map((nth) => [0, 0.2 * nth, 0]),
  );
  // About y, z goes over to x, then to the other side of z, and so on.
  const round: Point[] = [
    [0, 0, 0.1],
    [0.1, 0.2, 0],
    [0, 0.4, -0.1],
    [-0.1, 0.6, 0],
    [0, 0.8, 0.1],
  ];
  expectNear(
    copies.map((copy) => carried(copy, [0, 0, 0.1])),
    round,
  );
});

test('an arrangement lays out all that the ones after it make', async () => {
  const [ring, row] = ['{ ring: { count: 2, radius: 0.5 } }', '{ row: { count: 2, step: [0.1, 0, 0] } }'];
  // Two rows that point outward on a ring, and then two rings one step apart.
  expectNear(places((await copiesOf(`[${ring}, ${row}]`)).copies), [
    [0.5, 0, 0],
    [0.6, 0, 0],
    [-0.5, 0, 0],
    [-0.6, 0, 0],
  ]);
  expectNear(places((await copiesOf(`[${row}, ${ring}]`)).copies), [
    [0.5, 0, 0],
    [-0.5, 0, 0],
    [0.6, 0, 0],
    [-0.4, 0, 0],
  ]);
  // A copy of half the size holds a row that is half as long.
  const { copies } = await copiesOf(`[{ places: [{ at: [0, 0, 0.5], size: 0.5 }] }, ${row}]`);
  expectNear(places(copies), [
    [0, 0, 0.5],
    [0.05, 0, 0.5],
  ]);
  expect(copies.map(({ size }) => size)).toEqual([0.5, 0.5]);
});

describe('copies spread over a ball or an egg', () => {
  test.each([
    ['a ball', 200, 0.5, 0.5],
    ['an egg', 200, 0.3, 0.9],
    ['a ball that is pressed flat', 60, 0.8, 0.3],
    ['a ball with a few', 7, 0.5, 0.5],
  ])('%s: each lies on it, and its z axis points straight outward', async (_, count, radius, long) => {
    const { copies } = await copiesOf(`[{ over: { count: ${count}, radius: ${radius}, long: ${long} } }]`);
    expect(copies).toHaveLength(count);
    for (const copy of copies) {
      const [x, y, z] = copy.at;
      expect((x / radius) ** 2 + (y / radius) ** 2 + (z / long) ** 2).toBeCloseTo(1, 5);
      // The slope of its side is what the equation of an egg changes by along each axis.
      const slope: Point = [x / radius ** 2, y / radius ** 2, z / long ** 2];
      const steep = away(slope, ORIGIN);
      const [up, right] = [
        carried(copy, [0, 0, 1]),
        slope.map((part, axis) => (copy.at[axis] ?? 0) + part / steep),
      ];
      expect(away(up, right as unknown as Point)).toBeLessThan(1e-5);
    }
  });

  test.each([24, 100, 1000])('%i of them lie evenly on a ball', async (count) => {
    const { copies } = await copiesOf(`[{ over: { count: ${count}, radius: 1 } }]`);
    // Shared out in triangles that are all alike, each would have its nearest neighbours this far off.
    const evenly = Math.sqrt((8 * Math.PI) / (Math.sqrt(3) * count));
    const all = places(copies);
    for (const place of all) {
      const nearest = Math.min(...all.flatMap((other) => (other === place ? [] : [away(place, other)])));
      expect(nearest / evenly).toBeGreaterThan(0.7);
      expect(nearest / evenly).toBeLessThan(1.05);
    }
  });
});

describe('a crowd', () => {
  const CROWDS: readonly [string, { count: number; box: Point; apart: number; more?: string }][] = [
    ['loose', { count: 80, box: [1, 0.8, 0.6], apart: 0.06 }],
    ['packed', { count: 300, box: [1, 1, 1], apart: 0.125 }],
    ['in a box that is little wider than one of them', { count: 9, box: [2, 0.3, 0.25], apart: 0.2 }],
    ['round something in its middle', { count: 60, box: [1, 1, 1], apart: 0.1, more: ', free: 0.3' }],
    ['of another seed', { count: 80, box: [1, 0.8, 0.6], apart: 0.06, more: ', seed: 12' }],
  ];

  test.each(CROWDS)('%s: no two are too close, over the seam of its box too', async (_, given) => {
    const { count, box, apart, more = '' } = given;
    const crowd = `[{ crowd: { count: ${count}, box: ${JSON.stringify(box)}, apart: ${apart}, within: 2${more} } }]`;
    const { copies, repeat } = await copiesOf(crowd);
    expect(copies).toHaveLength(count);
    expect(repeat).toEqual({
      steps: [
        [box[0], 0, 0],
        [0, box[1], 0],
        [0, 0, box[2]],
      ],
      counts: box.map((side) => Math.ceil(2 / side - 0.5)),
      within: 2,
    });
    const shifts = [-1, 0, 1].flatMap((x) => {
      return [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Point => [x * box[0], y * box[1], z * box[2]]));
    });
    let nearest = Number.POSITIVE_INFINITY;
    for (const [nth, { at }] of copies.entries()) {
      expect(at.every((part, axis) => Math.abs(part) <= (box[axis] as number) / 2 + 1e-6)).toBe(true);
      for (const [other, { at: place }] of copies.entries()) {
        for (const [x, y, z] of shifts) {
          if (other === nth && x === 0 && y === 0 && z === 0) continue;
          nearest = Math.min(nearest, away(at, [place[0] + x, place[1] + y, place[2] + z]));
        }
      }
    }
    expect(nearest).toBeGreaterThan(apart * (1 - 1e-6));
  });

  test('round something in its middle, none comes near that', async () => {
    const { copies } = await copiesOf(
      '[{ crowd: { count: 60, box: [1, 1, 1], apart: 0.1, free: 0.3, within: 1 } }]',
    );
    expect(Math.min(...places(copies).map((at) => away(at, ORIGIN)))).toBeGreaterThan(0.3 - 1e-6);
  });

  test('that does not go on keeps in its one box, and there no two are too close', async () => {
    const { copies, repeat } = await copiesOf('[{ crowd: { count: 100, box: [1, 1, 0.2], apart: 0.08 } }]');
    expect(repeat).toBeUndefined();
    for (const { at } of copies) {
      expect(Math.abs(at[0])).toBeLessThan(0.5 + 1e-6);
      expect(Math.abs(at[2])).toBeLessThan(0.1 + 1e-6);
      for (const other of copies)
        if (other.at !== at) expect(away(at, other.at)).toBeGreaterThan(0.08 - 1e-7);
    }
  });

  test('turns each its own way, unless it is told not to', async () => {
    const turnsOf = async (more: string) => {
      const { copies } = await copiesOf(`[{ crowd: { count: 400, box: [1, 1, 1], apart: 0.02${more} } }]`);
      return copies;
    };
    expect(new Set((await turnsOf(', turned: false')).map(({ turn }) => `${turn}`))).toEqual(
      new Set(['0,0,0,1']),
    );
    // Where no way is likelier than another, the ways that z goes in cancel each other out.
    const ups = (await turnsOf('')).map((copy) => carried({ ...copy, at: ORIGIN }, [0, 0, 1]));
    for (const axis of [0, 1, 2] as const) {
      expect(Math.abs(ups.reduce((sum, up) => sum + up[axis], 0) / ups.length)).toBeLessThan(0.12);
      expect(ups.reduce((sum, up) => sum + up[axis] ** 2, 0) / ups.length).toBeCloseTo(1 / 3, 1);
    }
  });

  test.each([
    ['too many for the box', 'count: 300, box: [1, 1, 1], apart: 0.3, within: 1'],
    ['a box that is too narrow for one beside itself', 'count: 1, box: [1, 1, 0.1], apart: 0.2, within: 1'],
  ])('%s: that is refused in plain words', async (_, crowd) => {
    const [, count] = /count: (\d+)/.exec(crowd) ?? [];
    const [, apart] = /apart: ([\d.]+)/.exec(crowd) ?? [];
    await expect(copiesOf(`[{ crowd: { ${crowd} } }]`)).rejects.toThrow(
      `"piece 1" of "block:samples/x" is a crowd of ${count} copies that lie ${apart} m apart, and its box has no room for so many. Give a larger "box", a smaller "apart", or fewer.`,
    );
  });
});

describe('dots on what repeats', () => {
  /** The copies of a ball with dots round it, and of a ball alone. */
  const both = async (arrangement: string) => {
    const ball = '{ ball: { radius: 0.001 }, wash: "#808080" }';
    const dots = '{ dots: { count: 5, within: 0.01, pixels: 1, seed: 3 }, wash: "#808080", glow: 1 }';
    const [alone, dotted] = await Promise.all([
      laidOutOnPage(`\n  - made of: [${ball}]\n    copies: [${arrangement}]`),
      laidOutOnPage(`\n  - made of: [${ball}, ${dots}]\n    copies: [${arrangement}]`),
    ]);
    return [alone, dotted] as const;
  };

  test.each([
    ['a crowd', '{ crowd: { count: 7, box: [0.5, 0.4, 0.3], apart: 0.05, within: 0.8 } }'],
    ['a frame', '{ lattice: { steps: [[0.3, 0, 0], [0.1, 0.25, 0], [0, 0, 0.2]], within: 0.7 } }'],
  ])('%s: each copy that the chip would repeat is there by itself, and no other', async (_, arrangement) => {
    const [alone, dotted] = await both(arrangement);
    const [repeat] = alone.entry.pieces.map(({ repeat }) => repeat);
    if (!repeat) throw new Error('Without dots the chip repeats it.');
    expect(dotted.entry.pieces[0]?.repeat).toBeUndefined();
    const { steps, counts, within } = repeat;
    const [first = [], second = [], third = []] = counts.map((count) => {
      return Array.from({ length: 2 * count + 1 }, (_, nth) => nth - count);
    });
    const byChip = first
      .flatMap((a) => second.flatMap((b) => third.map((c) => [a, b, c] as const)))
      .flatMap((times) => {
        return places(alone.copies).map((at): Point => {
          const [x, y, z] = [0, 1, 2].map((axis) => {
            const shift = steps.reduce((sum, step, nth) => {
              return sum + (step[axis] as number) * (times[nth] as number);
            }, 0);
            return (at[axis] as number) + shift;
          });
          return [x, y, z] as Point;
        });
      })
      .filter((at) => away(at, ORIGIN) <= within);
    expect(byChip.length).toBeGreaterThan(40);
    const sorted = (points: readonly Point[]) => {
      return points.map((point) => point.map((at) => (Math.round(at * 1e4) + 0) / 1e4).join(' ')).sort();
    };
    expect(sorted(places(dotted.copies))).toEqual(sorted(byChip));
  });

  test('more of them than a page holds is refused in plain words', async () => {
    const wide = '{ crowd: { count: 100, box: [0.2, 0.2, 0.2], apart: 0.01, within: 1 } }';
    await expect(both(wide)).rejects.toThrow(
      /has dots and goes on for \d+ copies, and a specimen holds 4096 at most\. Lay out fewer, or let "within" end closer to the middle\./,
    );
  });
});

test.each([
  [
    'a crowd inside of a ring',
    '[{ ring: { count: 2 } }, { crowd: { count: 3, box: [1, 1, 1], apart: 0.1, within: 1 } }]',
    'repeats a frame or a crowd inside of another arrangement. What repeats without end comes first in the list of "copies".',
  ],
  [
    'more copies than a page holds',
    '[{ ring: { count: 100 } }, { ring: { count: 100 } }]',
    'has 100 times 100 copies, and a specimen holds 4096 at most. Lay out fewer.',
  ],
  [
    'a frame that is flat',
    '[{ lattice: { steps: [[1, 0, 0], [0, 1, 0], [1, 1, 0]], within: 1 } }]',
    'Two steps of a lattice lie in one line, so it fills no space.',
  ],
])('%s is refused in plain words', async (_, arrangements, said) => {
  await expect(copiesOf(arrangements)).rejects.toThrow(said);
});

/*
 * Alpha quartz: Levien and others, 1980. Silicon and oxygen each stand at one place, and six turns and steps of the
 * frame give all the others. Lengths are in ångströms, and places in shares of the three sides of the cell.
 */
describe('the frame of quartz', () => {
  const [A, C] = [4.916, 5.4054];
  const SILICON: Point = [0.4697, 0, 2 / 3];
  const OXYGEN: Point = [0.4135, 0.2669, 0.1191 + 2 / 3];
  const ALIKE: readonly ((place: Point) => Point)[] = [
    ([x, y, z]) => [x, y, z],
    ([x, y, z]) => [-y, x - y, z + 2 / 3],
    ([x, y, z]) => [y - x, -x, z + 1 / 3],
    ([x, y, z]) => [y, x, -z],
    ([x, y, z]) => [x - y, -y, 1 / 3 - z],
    ([x, y, z]) => [-x, y - x, 2 / 3 - z],
  ];
  const HIGH = (Math.sqrt(3) / 2) * A;

  /** Every place in one cell that is like this one, in metres. */
  function likeIt(place: Point): Point[] {
    const inCell = ALIKE.map(
      (step) => step(place).map((at) => at - Math.floor(at + 1e-9)) as unknown as Point,
    );
    const all = inCell.filter((place, nth) => inCell.findIndex((other) => away(place, other) < 1e-6) === nth);
    return all.map(([x, y, z]): Point => [(A * x - (A / 2) * y) * 1e-10, HIGH * y * 1e-10, C * z * 1e-10]);
  }

  test('has four oxygens round each silicon and two silicons round each oxygen, just as far off as they are', async () => {
    const [silicon, oxygen] = [likeIt(SILICON), likeIt(OXYGEN)];
    expect([silicon.length, oxygen.length]).toEqual([3, 6]);
    const ball = (at: Point, wash: string) => {
      return `{ ball: { at: ${JSON.stringify(at)}, radius: 3e-11 }, wash: "${wash}" }`;
    };
    const steps = JSON.stringify([
      [A * 1e-10, 0, 0],
      [(-A / 2) * 1e-10, HIGH * 1e-10, 0],
      [0, 0, C * 1e-10],
    ]);
    const within = 2e-9;
    const { forms, copies, entry } = await laidOutOnPage(
      `
  - made of: [${[...silicon.map((at) => ball(at, '#caa46a')), ...oxygen.map((at) => ball(at, '#b8322a'))]}]
    copies: [{ lattice: { steps: ${steps}, within: ${within} } }]`,
      'reach: 2.5e-9',
    );
    const [repeat] = entry.pieces.map(({ repeat }) => repeat);
    if (!repeat) throw new Error('A frame repeats.');
    expect([forms.length, copies.length]).toEqual([9, 1]);
    // All the atoms that the chip would draw, back in ångströms.
    const ways = repeat.counts.map((count) => Array.from({ length: 2 * count + 1 }, (_, nth) => nth - count));
    const [is = [], js = [], ks = []] = ways;
    const cells = is
      .flatMap((i) => js.flatMap((j) => ks.map((k) => [i, j, k] as const)))
      .flatMap((times) => {
        const at = [0, 1, 2].map((axis) => {
          return repeat.steps.reduce((sum, step, nth) => sum + (step[axis] ?? 0) * (times[nth] ?? 0), 0);
        }) as unknown as Point;
        return away(at, ORIGIN) <= repeat.within ? [at] : [];
      });
    // A cell of 113 cubic ångströms goes this often into a ball of 20.
    expect(cells.length).toBeGreaterThan(250);
    const atoms = forms.map(({ from, surface }) => ({
      isSilicon: entry.surfaces[surface]?.wash === '#caa46a',
      at: from,
    }));
    const all = cells.flatMap((cell) => {
      return atoms.map(({ isSilicon, at }) => {
        return { isSilicon, at: at.map((part, axis) => 25 * (part + (cell[axis] ?? 0))) as unknown as Point };
      });
    });
    const inside = all.filter(({ at }) => away(at, ORIGIN) < 10);
    expect(inside.length).toBeGreaterThan(250);
    for (const { isSilicon, at } of inside) {
      const bonds = all.flatMap((other) => {
        const far = away(at, other.at);
        return other.isSilicon !== isSilicon && far < 2.5 ? [far.toFixed(3)] : [];
      });
      expect(bonds.sort()).toEqual(isSilicon ? ['1.605', '1.605', '1.614', '1.614'] : ['1.605', '1.614']);
    }
  });

  test('repeats often enough that nothing within its bounds is left out', async () => {
    // A frame that leans far over has to go on much further along its steps than its bounds are wide.
    const steps: [Point, Point, Point] = [
      [0.3, 0, 0],
      [0.25, 0.1, 0],
      [0.1, 0.2, 0.3],
    ];
    const { repeat } = await copiesOf(`[{ lattice: { steps: ${JSON.stringify(steps)}, within: 1 } }]`);
    if (!repeat) throw new Error('A frame repeats.');
    const far = 40;
    const most: [number, number, number] = [0, 0, 0];
    for (let i = -far; i <= far; i += 1) {
      for (let j = -far; j <= far; j += 1) {
        for (let k = -far; k <= far; k += 1) {
          const at = [0, 1, 2].map((axis) => {
            return i * (steps[0][axis] ?? 0) + j * (steps[1][axis] ?? 0) + k * (steps[2][axis] ?? 0);
          }) as unknown as Point;
          if (away(at, ORIGIN) > 1) continue;
          for (const [axis, times] of [i, j, k].entries()) {
            most[axis as 0 | 1 | 2] = Math.max(most[axis as 0 | 1 | 2], Math.abs(times));
          }
        }
      }
    }
    for (const axis of [0, 1, 2] as const) {
      expect(repeat.counts[axis]).toBeGreaterThanOrEqual(most[axis]);
      expect(repeat.counts[axis]).toBeLessThanOrEqual(most[axis] + 2);
    }
  });
});
