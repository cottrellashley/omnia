import { describe, expect, test } from 'vitest';
import { CROWDS, numberOfCrowd } from '../../../kit/looks/crowds.ts';
import { numberOfFile } from '../../../kit/templates/crowd/chip.ts';
import { type Glance, type MetInCrowd, metOf, posed } from '../../../kit/templates/crowd/met.ts';
import { type CloseShape, closeShapeOf } from '../../../kit/templates/crowd/models.ts';
import type { Stretch, TreeStood } from '../../../kit/templates/crowd/packed.ts';
import type { Corner } from '../../../kit/templates/crowd/shapes.ts';
import { whoIsOn } from '../../oracles/goers.ts';
import { randomWholes } from '../../random.ts';
import { someStretch } from './some.ts';

/*
 * What a line of sight meets of a crowd. For whoever stands or goes along a line it is held against somebody who asks each
 * of them in turn, and each of its faces.
 */

const random = randomWholes(1801n);
const RADIUS = 6_400_000;
const DAY = 86_400;
const MIDNIGHT = { day: 0, nanoseconds: 0 };
const FAST = Number.POSITIVE_INFINITY;

const less = (one: Corner, other: Corner): Corner => [
  one[0] - other[0],
  one[1] - other[1],
  one[2] - other[2],
];
const dot = (one: Corner, other: Corner) => one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
const cross = ([a, b, c]: Corner, [d, e, f]: Corner): Corner => [b * f - c * e, c * d - a * f, a * e - b * d];

/** A line of sight through a place, from an eye that looks down at 45 degrees from any side. */
function glanceAt(at: Corner, turn = (random(0, 360) / 180) * Math.PI): Glance {
  const flat = Math.SQRT1_2;
  return {
    at,
    toEye: [flat * Math.sin(turn), -flat * Math.cos(turn), flat],
    right: [Math.cos(turn), Math.sin(turn), 0],
  };
}

/** Where a line comes through a triangle from its outer side, by how far that is toward the eye. */
function through(
  [one, two, three]: readonly [Corner, Corner, Corner],
  { at, toEye }: Pick<Glance, 'at' | 'toEye'>,
): number | undefined {
  const [a, b] = [less(two, one), less(three, one)];
  if (dot(cross(a, b), toEye) <= 0) return undefined;
  const across = cross(toEye, b);
  const area = dot(a, across);
  const rest = less(at, one);
  const first = dot(rest, across) / area;
  const over = cross(rest, a);
  const second = dot(toEye, over) / area;
  return first < 0 || second < 0 || first + second > 1 ? undefined : dot(b, over) / area;
}

/** How long, wide and high one of a sort is, in metres. */
function measuresOf(look: number): readonly number[] {
  return (CROWDS[look] as { readonly measures: readonly number[] }).measures;
}

const longOf = (look: number) => measuresOf(look)[0] as number;

/** What the oracle says that a line meets first: how far off that is. */
function slowly(stretch: Stretch, look: number, day: number, glance: Glance): number {
  const size = longOf(look);
  // Nobody reaches further from their place than this, with an arm or a leg out as well.
  const reach = 2 * measuresOf(look).reduce((sum, one) => sum + one, 0);
  let first = Number.NEGATIVE_INFINITY;
  for (const [at, file] of stretch.files.entries()) {
    const number = numberOfFile(stretch.chance, at, file.many);
    for (const { chance, behind, at: foot, faces, much, inside } of whoIsOn(
      stretch,
      { ...file, file: number },
      { size, day },
    )) {
      const flat = Math.hypot(faces[0], faces[1]);
      const right: Corner = [faces[1] / flat, -faces[0] / flat, 0];
      const axes = [right, faces, cross(right, faces)] as const;
      const fallen = (foot[0] ** 2 + foot[1] ** 2) / (2 * RADIUS);
      const { faces: shape, high } = closeShapeOf(look, chance) as CloseShape;
      const speed = (stretch.rounds * stretch.long) / DAY;
      if (inside < 0 || much <= 0) continue;
      const away = less([foot[0], foot[1], foot[2]], glance.at);
      if (Math.hypot(...cross(away, glance.toEye)) > reach) continue;
      for (const { corners } of posed(shape, high, { behind, speed })) {
        const [one, two, three, four] = corners.map(([x, y, z]): Corner => {
          const on = (axis: 0 | 1 | 2) => {
            const own = x * axes[0][axis] + y * axes[1][axis] + z * axes[2][axis];
            return foot[axis] + much * own;
          };
          return [on(0), on(1), on(2) - fallen];
        }) as [Corner, Corner, Corner, Corner];
        for (const half of [[one, two, three] as const, [one, three, four] as const]) {
          first = Math.max(first, through(half, glance) ?? first);
        }
      }
    }
  }
  return first;
}

describe('whoever stands or goes along a line', () => {
  test('is met where it is by the clock, and only its nearest face', () => {
    let [met, missed] = [0, 0];
    for (const name of ['car', 'lamp', 'ferry', 'car or cab', 'yacht', 'person', 'person']) {
      const look = numberOfCrowd(name) as number;
      for (let round = 0; round < 12; round += 1) {
        // The street is no steeper than streets are, and no line turns right back.
        const { corners, ...stretch } = someStretch(random);
        const line = { ...stretch, corners: corners.map(({ at, up }) => ({ at, up: Math.round(up) / 16 })) };
        const second = random(0, DAY);
        const day = second / DAY;
        const date = { day: 9000, nanoseconds: second * 1e9 };
        const everybody = line.files.flatMap((file, at) => {
          const number = numberOfFile(line.chance, at, file.many);
          return whoIsOn(line, { ...file, file: number }, { size: longOf(look), day });
        });
        for (let glances = 0; glances < 12 && everybody.length > 0; glances += 1) {
          const { at } = everybody[random(0, everybody.length)] as (typeof everybody)[number];
          const near = (part: number) => part + random(-60, 61) / 40;
          const glance = glanceAt([near(at[0]), near(at[1]), at[2] + random(0, 60) / 20]);
          const about = { look, row: 0, radius: RADIUS, date, fastest: FAST };
          const quickly = metOf(line, about, glance);
          const slow = slowly(line, look, day, glance);
          if (quickly) {
            met += 1;
            expect(quickly.nearer).toBeCloseTo(slow, 2);
            expect(Math.hypot(...quickly.out)).toBeCloseTo(1, 6);
            expect(dot(quickly.out, glance.toEye)).toBeGreaterThan(0);
          } else {
            missed += 1;
            expect(slow).toBe(Number.NEGATIVE_INFINITY);
          }
        }
      }
    }
    expect(met).toBeGreaterThan(150);
    expect(missed).toBeGreaterThan(50);
  });

  const straight = (rounds: number): Stretch => ({
    long: 1000,
    begins: 0,
    own: 1000,
    lead: 0,
    rounds,
    isRound: true,
    chance: 9,
    files: [{ aside: 0, many: 1 }],
    corners: [
      { at: [0, 0], up: 0 },
      { at: [0, 1000], up: 0 },
    ],
  });
  /** What lies in the middle of a picture that looks at a place on somebody, told by its own axes. */
  function on(
    look: string,
    [right, ahead, up]: Corner,
    turn: number,
    line = straight(0),
  ): MetInCrowd | undefined {
    const [file] = line.files;
    const number = numberOfFile(line.chance, 0, 1);
    const [one] = whoIsOn(
      line,
      { ...(file as { aside: number; many: number }), file: number },
      { size: 1, day: 0 },
    );
    const foot = one?.at as Corner;
    const about = {
      look: numberOfCrowd(look) as number,
      row: 0,
      radius: RADIUS,
      date: MIDNIGHT,
      fastest: FAST,
    };
    const fallen = (foot[0] ** 2 + foot[1] ** 2) / (2 * RADIUS);
    return metOf(line, about, glanceAt([foot[0] + right, foot[1] + ahead, foot[2] + up - fallen], turn));
  }

  test('says which part of it that is', () => {
    // The eye looks from behind, and the line begins on the axis of whoever walks before it.
    expect(on('person', [0, 0, 1.75], 0)?.part).toBe('hair');
    expect(on('person', [0, 0, 1.2], 0)?.part).toMatch(/cloth|leather/);
    // From the front it meets the face.
    expect(on('person', [0, 0.08, 1.6], Math.PI)?.part).toMatch(/skin|hair/);
    expect(on('car', [0, 0, 1.4], 0)?.part).toMatch(/paint|pane/);
    expect(on('sail', [-0.5, -2, 5], -Math.PI / 2)?.part).toBe('sail');
    expect(on('yacht', [0, 5, 1.5], 0)?.part).toBe('hull');
  });

  test('is left out where it goes too fast for anybody to come near', () => {
    const goes = straight(86.4);
    const at = (fastest: number) => {
      const number = numberOfFile(goes.chance, 0, 1);
      const [one] = whoIsOn(goes, { aside: 0, many: 1, file: number }, { size: 4.7, day: 0 });
      const foot = one?.at as Corner;
      const about = { look: numberOfCrowd('car') as number, row: 0, radius: RADIUS, date: MIDNIGHT, fastest };
      return metOf(goes, about, glanceAt([foot[0], foot[1], 0.6], 0));
    };
    expect(at(1.1)).toBeDefined();
    expect(at(0.9)).toBeUndefined();
  });
});

describe('a tree', () => {
  const tree: TreeStood = { at: [3, -2], up: 0.5, high: 12, wide: 8 };
  const about = { look: 0, row: 4, radius: RADIUS, date: MIDNIGHT, fastest: FAST };

  test('is met at its stem under the crown, and by its leaves over that', () => {
    const under = metOf([tree], about, glanceAt([3, -2, 1.2], 0)) as MetInCrowd;
    expect(under.part).toBe('bark');
    expect(under.out[2]).toBe(0);
    expect(under.nearer).toBeGreaterThan(0);
    expect(under.nearer).toBeLessThan(0.6);
    // Most lines through a crown meet a leaf of it, and none meets anything far outside of it.
    let [leaves, branches, nothing] = [0, 0, 0];
    for (let round = 0; round < 400; round += 1) {
      const [aside, high] = [random(-60, 61) / 20, random(-60, 61) / 20];
      const glance = glanceAt([3 + aside, -2, 8.6 + high], 0);
      const met = metOf([tree], about, glance);
      if (!met) nothing += 1;
      else {
        const place = [0, 1, 2].map((axis) => {
          return (glance.at[axis] as number) + met.nearer * (glance.toEye[axis] as number);
        }) as unknown as Corner;
        expect(Math.hypot(...less(place, [3, -2, 8.5]))).toBeLessThan(1.3 * 4);
        expect(Math.hypot(...met.out)).toBeCloseTo(1, 6);
        expect(dot(met.out, glance.toEye)).toBeGreaterThan(0.1);
        if (met.part === 'leaf') leaves += 1;
        else branches += 1;
      }
    }
    expect(leaves).toBeGreaterThan(300);
    expect(branches).toBeLessThan(40);
    expect(nothing).toBeLessThan(80);
    expect(metOf([tree], about, glanceAt([3 + 5.2, -2, 8.6], 0))).toBeUndefined();
  });

  /** Of so many lines through its crown, how many meet a leaf and how many meet wood. */
  function through(leaves: number, look = 0): { readonly leaves: number; readonly wood: number } {
    const met = Array.from({ length: 30 * 30 }, (_, at) => {
      const place = [3 + (at % 30) / 5 - 2.9, -2, 8.6 + Math.floor(at / 30) / 5 - 2.9] as const;
      return metOf([tree], { ...about, look, year: { leaves } }, glanceAt(place, 0))?.part;
    });
    return {
      leaves: met.filter((part) => part === 'leaf').length,
      wood: met.filter((part) => part === 'bark').length,
    };
  }

  test('loses one leaf after the other in autumn, until one meets nothing but wood', () => {
    const autumn = [1, 0.8, 0.6, 0.4, 0.2, 0].map((leaves) => through(leaves));
    const counts = autumn.map(({ leaves }) => leaves);
    expect(counts).toEqual(counts.toSorted((one, other) => other - one));
    expect(counts[0]).toBeGreaterThan(600);
    expect(counts.at(-1)).toBe(0);
    // A bare crown has its limbs, its branches and its twigs, and one sees through between them.
    const bare = autumn.at(-1)?.wood as number;
    expect(bare).toBeGreaterThan(2 * (autumn[0]?.wood as number));
    expect(bare).toBeGreaterThan(90);
    expect(bare).toBeLessThan(450);
  });

  test('keeps its needles if it runs to a point', () => {
    const pointed = numberOfCrowd('conifer') as number;
    expect(through(0, pointed)).toEqual(through(1, pointed));
  });
});
