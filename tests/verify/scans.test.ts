import { expect, test } from 'vitest';
import { ids, idsIn } from '../../tools/verify/ids.ts';
import { numbersIn, type OurNumber, ourWorld, whatIs } from '../../tools/verify/our-world.ts';
import { here, holding } from './repositories.ts';

const LIST = 'tools/verify/our-world.json';
const list: OurNumber[] = JSON.parse(here.text(LIST));

test.for([
  ["const home = 'block:earth';", 'block:earth'],
  ['const home = "block:earth/moon.2";', 'block:earth/moon.2'],
  ['const home = `block:earth`;', 'block:earth'],
  ['const home = <p>See block:earth</p>;', 'block:earth'],
  ["type Home = 'block:earth';", 'block:earth'],
  ["const home = 'block:Ålesund';", 'block:Ålesund'],
  ["const home = 'the town at block:earth/pompeii, before';", 'block:earth/pompeii'],
  ['const home = /^block:earth$/;', 'block:earth'],
  ["const home = 'block:' + name;", 'block:'],
  [`const home = \`block:\${name}\`;`, 'block:'],
] as const)('an id is found in: %s', ([code, id]) => {
  expect(idsIn('engine/brain/choose.tsx', code)).toEqual([{ id, line: 1 }]);
});

test.for([
  '// such as block:earth',
  'const css = { display: block };',
  "const words = 'Everything in the block: every thing and every happening';",
  "const words = 'sub-block:earth';",
  'const anId = /^block:[a-z]+$/;',
])('no id is found in: %s', (code) => {
  expect(idsIn('engine/brain/choose.ts', code)).toEqual([]);
});

test('an id is found in a file of data, on its line', () => {
  expect(idsIn('kit/looks/ink.yaml', 'look: ink\nfor: block:earth\n')).toEqual([
    { id: 'block:earth', line: 2 },
  ]);
});

test('a comment in a file of data may name an id, and quoted words may not', () => {
  const template =
    '# For a town, such as block:earth.\nkind: town # as block:earth is\nsays: "Look # block:moon"\n';
  expect(idsIn('kit/templates/town.yaml', template)).toEqual([{ id: 'block:moon', line: 3 }]);
});

test('ids are looked for in four folders, and may stand anywhere else', async () => {
  const home = "export const home = 'block:earth';";
  const folders = ['engine/brain', 'cook', 'contract', 'kit/looks', 'apps/omnia', 'tests', 'tools/prove'];
  const files = Object.fromEntries(folders.map((folder) => [`${folder}/a.ts`, home]));
  const { said, faults } = await ids.run(holding(files));
  expect(said).toBe('4 files in engine/, cook/, contract/ and kit/');
  expect(faults.map((fault) => fault.split(':')[0])).toEqual([
    'contract/a.ts',
    'cook/a.ts',
    'engine/brain/a.ts',
    'kit/looks/a.ts',
  ]);
});

// Each number was typed from its published value, and not from the list that the scan uses.
test.for<[number, string]>([
  [6371, 'the radius of the Earth in km'],
  [6_371_000, 'the radius of the Earth in m'],
  [6_378_137, 'the radius of the Earth in m'],
  [6_356_752.314, 'the radius of the Earth in m'],
  [12_742, 'the width of the Earth in km'],
  [40_075.017, 'the way round the Earth in km'],
  [1737.4, 'the radius of the Moon in km'],
  [695_700, 'the radius of the Sun in km'],
  [384_400, 'the distance from the Earth to the Moon in km'],
  [149_597_870_700, 'the distance from the Earth to the Sun in m'],
  [9.460_730_472_580_8e15, 'a light year, which is counted in years of the Earth in m'],
  [3.085_677_581e16, 'a parsec, which is counted from the path of the Earth in m'],
  [365.242_19, 'the length of the year on the Earth in days'],
  [31_557_600, 'the length of the year on the Earth in s'],
  [31_536_000, 'the length of the year on the Earth in s'],
  [86_164.0905, 'the time that the Earth takes to turn once in s'],
  [7.292_115_9e-5, 'how fast the Earth turns in radians a second'],
  [23.4, 'the lean of the axis of the Earth in degrees'],
  [23.44, 'the lean of the axis of the Earth in degrees'],
  [0.409_092_8, 'the lean of the axis of the Earth in radians'],
  [13.8e9, 'the age of the universe in years'],
  [13_787_000_000, 'the age of the universe in years'],
  [4.35e17, 'the age of the universe in s'],
  [4.54e9, 'the age of the Earth in years'],
  [1.616_255e-35, 'the bottom of the ruler, the Planck length in m'],
  [8.8e26, 'the top of the ruler, the width of the observable universe in m'],
  [93e9, 'the top of the ruler, the width of the observable universe in light years'],
  [46.5e9, 'half of the width of the observable universe in light years'],
  [946_684_800, 'day 0 of our own world, 1 January 2000 in s since 1970'],
  [2_451_544.5, 'day 0 of our own world, 1 January 2000 in days in the count of astronomers'],
])('%d is known as %s', ([value, what]) => {
  expect(whatIs(value, list)).toBe(what);
});

test('the numbers that any engine needs are not on the list', () => {
  const plain = [
    0, 1, 2, 3, 4, 8, 10, 12, 16, 20, 23.5, 24, 30, 32, 60, 64, 90, 100, 120, 128, 180, 256, 270, 360, 512,
  ];
  const pictures = [720, 1024, 1280, 1440, 1920, 2048, 2160, 2560, 3840, 4096, 8192, 16_384, 65_535, 65_536];
  const small = [
    0.1,
    0.25,
    0.41,
    0.5,
    0.299,
    0.587,
    0.114,
    1e-3,
    1e-6,
    1e-7,
    1e-43,
    Math.PI,
    Math.E,
    Math.SQRT2,
  ];
  const large = [1e3, 1e6, 1e9, 1e12, 1e18, 2 ** 24, 2 ** 31, 2 ** 32, 2 ** 53, 0xffffff, 299_792_458];
  for (const value of [...plain, ...pictures, ...small, ...large])
    expect(whatIs(value, list)).toBeUndefined();
});

test.for<[string, number]>([
  ['const day = 86_400;', 86_400],
  ['const day = 864e2;', 86_400],
  ['const day = 0x15180;', 86_400],
  ['const day = 86400n;', 86_400],
  ['const day = 24 * 60 * 60;', 86_400],
  ['const day = 24 * (60 * 60);', 86_400],
  ['const day = 2 ** 7 * 675;', 86_400],
  ['const day = 172_800 / 2;', 86_400],
  ['const shader = `const day: f32 = 86400.0;`;', 86_400],
  ['const shader = `const day = 8.64e4f;`;', 86_400],
])('the length of a day is found in: %s', ([code, value]) => {
  expect(numbersIn('engine/run/clock.ts', code).map((found) => found.value)).toContain(value);
});

test.for<[string, readonly number[]]>([
  ['const day = 24.0 * 60.0 * 60.0;', [24, 60, 1440, 86_400]],
  ['const day = 24f*3600f;', [24, 3600, 86_400]],
  ['const radius = 6.371 * 1e6;', [6.371, 1e6, 6_371_000]],
  ['let a = 2 * x * 3 + 4 * 5;', [2, 3, 4, 5, 20]],
])('a shader is read with its products: %s', ([shader, values]) => {
  const found = numbersIn('engine/shared/light.wgsl', shader).map(({ value }) => value);
  expect(new Set(found)).toEqual(new Set(values));
});

test('a shader is read without its comments, and each number keeps its line', () => {
  const shader = '// 6371\n/* 6371\n   6371 */\nconst r = 6371.0; // 1737\nfn f() -> f32 { return .5; }\n';
  expect(numbersIn('engine/shared/light.wgsl', shader)).toEqual([
    { value: 6371, line: 4 },
    { value: 0.5, line: 5 },
  ]);
});

test('a colour holds no number', () => {
  expect(numbersIn('kit/looks/marble.ts', "const vein = '#365f91';")).toEqual([]);
  expect(numbersIn('kit/looks/marble.yaml', 'vein: "#365f91"\nwide: 3\n')).toEqual([{ value: 3, line: 2 }]);
});

test('a number is looked for in four folders, and told once for each line', async () => {
  const year = 'export const year = 365 * 24 * 60 * 60;\nexport const radius = 6371;\n';
  const folders = ['engine/run', 'cook', 'kit/shaders', 'contract', 'contract/time', 'tests', 'apps/omnia'];
  const files = Object.fromEntries(folders.map((folder) => [`${folder}/a.ts`, year]));
  const { said, faults } = await ourWorld.run(holding({ ...files, [LIST]: here.text(LIST) }));
  expect(said).toBe(
    `4 files in engine/, cook/, contract/ and kit/ but not in contract/time/, for ${list.length} numbers`,
  );
  expect(faults.map((fault) => fault.split(' ')[0])).toEqual([
    'contract/a.ts:1',
    'contract/a.ts:2',
    'cook/a.ts:1',
    'cook/a.ts:2',
    'engine/run/a.ts:1',
    'engine/run/a.ts:2',
    'kit/shaders/a.ts:1',
    'kit/shaders/a.ts:2',
  ]);
  expect(faults[2]).toBe(
    'cook/a.ts:1 holds 31536000, the length of the year on the Earth in s. The engine runs any world, and not only ' +
      'ours. Read the number from the release or from a recipe.',
  );
  expect(faults[3]).toMatch(/^cook\/a\.ts:2 holds 6371, the radius of the Earth in km\./);
});
