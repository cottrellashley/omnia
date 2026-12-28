import { expect, test } from 'vitest';
import type { Gathered, Heard } from '../../tools/ride/listen.ts';
import {
  jumpOf,
  mostInASecond,
  tableOf,
  tableOfPasses,
  tableOfStretches,
  toldOf,
  widthInWords,
} from '../../tools/ride/told.ts';

/** Pictures by when they came, their numbers, how wide they were and whether something finer was on its way. */
function shown(
  ...pictures: [at: number, picture: number, width: number, settled?: Heard['settled']][]
): Heard[] {
  return pictures.map(([at, picture, width, settled = 'yes']) => ({
    at,
    picture,
    width,
    settled,
    pixels: 100,
  }));
}

const nothing: Gathered = {
  heard: [],
  turns: [],
  chip: [],
  stamped: [],
  built: [],
  files: [],
  room: [],
  page: [],
  engine: [],
  said: [],
};

test('a leg tells of its longest gap, where that was, and how many pictures were left out', () => {
  const told = toldOf('In', 990, {
    ...nothing,
    // The first is from before the leg, and the gap after it is nobody's.
    heard: shown([100, 1, 80], [1000, 7, 80], [1016, 8, 40, 'still coarse'], [1066, 11, 20], [1083, 12, 10]),
    page: [[900], [995], [1011], [1080]],
    engine: [[1000], [1016], [1032]],
    turns: [
      [995, 2],
      [1016, 4],
    ],
    files: [
      [1001, 5, 3000],
      [1002, 5, 4000],
    ],
    room: [
      [900, 5],
      [950, 9],
      [990, 6],
    ],
  });
  expect(told).toMatchObject({ pictures: 4, seconds: 0.083, leftOut: 2, worstAt: 20, coarse: 0.25 });
  expect(told).toMatchObject({ answered: 10, pageHeld: 69, engineHeld: 16 });
  expect(told?.gap).toMatchObject({ middle: 17, most: 50 });
  expect(told?.thread).toMatchObject({ middle: 2, most: 4 });
  expect(told?.chip).toBeUndefined();
  expect(told).toMatchObject({ files: 2, bytes: 7000, bytesASecond: 7000, onChip: 9 });
});

test('the clock of the chip says what each pass adds, and a picture without its times says nothing', () => {
  const passes = ['surfaces', 'light'];
  const told = toldOf('In', 0, {
    ...nothing,
    heard: shown([10, 1, 60], [26, 2, 20], [60, 4, 15]),
    stamped: [
      [9, passes, [1, 2e6 + 1, 1e6 + 1, 5e6 + 1]],
      [25, passes, [1, 4e6 + 1, 4e6 + 1, 6e6 + 1]],
      [26, passes, [1, 0, 4e6 + 1, 6e6 + 1]],
      [59, passes, [1, 1e6 + 1, 1e6 + 1, 2e6 + 1]],
    ],
  });
  expect(told?.passes).toMatchObject({
    whole: { count: 3, middle: 5, most: 6 },
    surfaces: { middle: 2, most: 4 },
    light: { middle: 2, most: 3 },
  });
  expect(told?.stretches.map((stretch) => stretch.passes?.whole?.most)).toEqual([6, 2]);
  const table = tableOfPasses([{ of: 'In', ...told }, { of: 'Out' }]).split('\n');
  expect(table[0]).toContain('| whole | surfaces | light |');
  expect(table.slice(2)).toEqual(['| In | 5.0, 6.0 | 2.0, 4.0 | 2.0, 3.0 |']);
});

test('a leg is told by width too, and each time of the chip goes to the picture that it was for', () => {
  const told = toldOf('In', 0, {
    ...nothing,
    heard: shown([10, 1, 60], [26, 2, 20], [43, 3, 17, 'still coarse'], [60, 4, 15]),
    chip: [
      [9, 3],
      [25, 5],
      [42, 7],
      [59, 9],
      [70, 100],
    ],
  });
  expect(told?.stretches).toMatchObject([
    { width: 32, pictures: 3, longest: 17, coarse: 1 / 3, chip: { most: 7 } },
    { width: 8, pictures: 1, longest: 17, coarse: 0, chip: { most: 9 } },
  ]);
  if (!told) throw new Error('There is a leg.');
  expect(tableOfStretches(told).split('\n')).toHaveLength(4);
});

test('a leg with fewer than two pictures tells nothing', () => {
  expect(toldOf('In', 0, nothing)).toBeUndefined();
  expect(toldOf('In', 0, { ...nothing, heard: shown([1, 1, 1]) })).toBeUndefined();
});

test('a jump is seen with the first picture after it that shows something, and sharp with the first after the last coarse one', () => {
  const heard = shown(
    [90, 1, 5],
    [110, 2, 9, 'not here yet'],
    [130, 3, 9, 'still coarse'],
    [150, 4, 9],
    [170, 5, 9, 'still coarse'],
    [200, 6, 9],
  );
  const files = [
    [80, 5, 1000],
    [112, 30, 50],
  ] as const;
  const jump = jumpOf('To 9 m', 100, { ...nothing, heard, files });
  expect(jump).toEqual({ jump: 'To 9 m', seen: 30, sharp: 100, files: 1, bytes: 50 });
});

test('a jump that no picture answers says so', () => {
  const jump = jumpOf('Away', 100, { ...nothing, heard: shown([90, 1, 5]) });
  expect(jump).toEqual({ jump: 'Away', files: 0, bytes: 0 });
  const still = jumpOf('Away', 100, { ...nothing, heard: shown([120, 1, 5, 'still coarse']) });
  expect(still).toEqual({ jump: 'Away', seen: 20, files: 0, bytes: 0 });
});

test('the most in a second is found wherever that second begins', () => {
  expect(mostInASecond([])).toBe(0);
  const came = [
    [2100, 5],
    [0, 1],
    [900, 2],
    [1500, 4],
  ] as const;
  expect(mostInASecond(came)).toBe(9);
});

test('a table has a row for each leg, and says widths in words', () => {
  const leg = toldOf('In', 0, { ...nothing, heard: shown([0, 1, 4.4e7], [17, 2, 2.2e7]) });
  if (!leg) throw new Error('There is a leg.');
  const [head, , row, ...more] = tableOf([leg]).split('\n');
  expect(more).toEqual([]);
  expect(row?.split('|').length).toBe(head?.split('|').length);
  expect(row).toContain('22,000 km');
  expect([0.0004, 0.5, 1234, 9.46e20].map(widthInWords)).toEqual([
    '4.0e-4 m',
    '0.5 m',
    '1.2 km',
    '100,000 light-years',
  ]);
});
