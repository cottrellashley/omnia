import { expect, test } from 'vitest';
import { readRecords } from '../../contract/json.ts';
import { readRecipes } from '../../contract/recipes.ts';
import { readWorld } from '../../contract/world.ts';
import { filesOf, WORLDS } from '../worlds/worlds.ts';

const TWO = `[
  { "thing": "block:up/ball",
    "names": [
      { "name": "Ball", "language": "en" },
      { "name": "Say \\"boule\\"", "language": "fr" }
    ],
    "life": {
      "start": -1.2e3
    } },
  { "thing": "block:up/box", "words": ["sea", "ice"], "orbit": {}, "is": [true, null] }
]
`;

test('a file holds a list of recipes, and each value is found on its line', () => {
  const { recipes, faults } = readRecords(TWO);
  expect(faults).toEqual([]);
  expect(recipes.map(({ given }) => given)).toEqual(JSON.parse(TWO));
  const [ball, box] = recipes;
  expect(ball?.lineOf([])).toBe(2);
  expect(ball?.lineOf(['names'])).toBe(3);
  expect(ball?.lineOf(['names', 0, 'language'])).toBe(4);
  expect(ball?.lineOf(['names', 1, 'language'])).toBe(5);
  expect(ball?.lineOf(['life', 'start'])).toBe(8);
  expect(box?.lineOf(['words', 'ice'])).toBe(10);
});

test('what is missing is told on the line of what should hold it', () => {
  const [ball] = readRecords(TWO).recipes;
  expect(ball?.lineOf(['rank'])).toBe(2);
  expect(ball?.lineOf(['names', 1, 'end'])).toBe(5);
  expect(ball?.lineOf(['names', 7])).toBe(3);
  expect(ball?.lineOf(['life', 'end', 'year'])).toBe(7);
});

test('a file without anything in it holds no recipes', () => {
  for (const text of ['', ' \n\t\r\n', '[]', '\n[ ]\n'])
    expect(readRecords(text)).toEqual({ recipes: [], faults: [] });
});

test.each([
  ['a record alone', '\n{ "thing": "block:up/ball" }', 1, 'A file of JSON holds a list of recipes.'],
  ['two lists', '[{ "rank": 1 }]\n[{ "rank": 2 }]', 2, 'More stands here after the end of the list.'],
  ['a comma too many', '[\n{ "rank": 1, }]', 2, 'There is a comma too many in these brackets.'],
  ['a comma too few', '[{ "rank": 1\n"name": 2 }]', 2, 'A comma is missing before this'],
  ['the wrong bracket', '[{ "rank": [1, 2\n}]', 2, 'or a bracket is closed by the wrong sort.'],
  ['a bracket left open', '[{\n"rank": 1 }\n', 3, 'The file ends too early.'],
  ['a name without quotes', '[\n{ rank: 1 }]', 2, 'The name of a field stands in double quotes'],
  ['a name without a colon', '[{\n"rank" 1 }]', 2, 'A colon is missing after the name of this field.'],
  ['a name given twice', '[{ "rank": 1,\n"rank": 2 }]', 2, 'This field is given twice in one record.'],
  ['words without quotes', '[{ "name":\nBall }]', 2, 'This is no value.'],
  ['a number of another make', '[{ "rank":\n007 }]', 2, 'This is no value.'],
  [
    'quotes left open',
    '[{ "name":\n"Ball }]\n',
    2,
    'A quotation mark is opened here and not closed on the same line.',
  ],
  ['a stray stroke', '[{ "name":\n"B\\all" }]', 2, 'A "\\" means nothing before this letter.'],
])('%s is refused on its line, in plain words', (_, text, line, words) => {
  const { recipes, faults } = readRecords(text);
  expect(recipes).toEqual([]);
  expect(faults).toEqual([{ line, said: expect.stringContaining(words) }]);
});

test('it refuses just what is no JSON, wherever a character is lost, doubled or changed', () => {
  const signs = [...'[]{}",:\\ntrue0-.eE+ \n'];
  for (let at = 0; at < TWO.length; at++) {
    const [before, sign, after] = [TWO.slice(0, at), TWO[at] as string, TWO.slice(at + 1)];
    for (const changed of ['', sign + sign, ...signs]) {
      const text = before + changed + after;
      const { faults } = readRecords(text);
      if (faults.some(({ said }) => /given twice|holds a list/.test(said))) continue;
      expect([text, faults.length === 0]).toEqual([text, isJson(text)]);
    }
  }
});

test.for(WORLDS)('tiny world %s is the same world in JSON', (name) => {
  const files = filesOf(name);
  const inJson = files.map(({ path, text }) => ({
    path: path.replace(/yaml$/, 'json'),
    text: JSON.stringify(readRecipes(text).recipes.map(({ given }) => given)),
  }));
  expect(readWorld(inJson)).toEqual(readWorld(files));
});

test('a fault in a file of JSON names the file, the line and the way to the field', () => {
  const [town] = filesOf('one').filter(({ path }) => path.endsWith('town.yaml'));
  const [ground] = readRecipes(town?.text ?? '').recipes.map(({ given }) => given as Record<string, unknown>);
  const others = filesOf('one').filter((file) => file !== town);
  const buildings = [
    {
      style: 'hut',
      outline: [
        [0, 0],
        [5, 0],
        [5, 'five'],
      ],
      height: 2,
    },
    {
      style: 'hut',
      outline: [
        [0, 0],
        [5, 0],
        [5, 5],
      ],
      height: 0,
    },
  ];
  const text = `[\n${JSON.stringify({ ...ground, buildings })}]`;
  const { faults } = readWorld([...others, { path: 'town.json', text }]);
  expect(faults?.map(({ path, line }) => [path, line])).toEqual([
    ['town.json', 2],
    ['town.json', 2],
  ]);
  expect(faults?.map(({ said }) => said)).toEqual([
    expect.stringMatching(/^Recipe 1, "buildings", number 1, "outline", number 3.*: .*"five"/),
    'Recipe 1, "buildings", number 2: "height" is 0. Give metres, more than 0.',
  ]);
});

test('a slip in every building of a large town is told for each of them', () => {
  const others = filesOf('one').filter(({ path }) => !path.endsWith('town.yaml'));
  const buildings = Array.from({ length: 130_000 }, () => '{ "style": "hut" }');
  const text = `[{ "part": "ground", "of": "block:one/town", "buildings": [\n${buildings.join(',\n')}\n] }]`;
  const { faults = [] } = readWorld([...others, { path: 'town.json', text }]);
  const ofBuildings = faults.filter(({ said }) => said.includes('"buildings", number'));
  expect(ofBuildings).toHaveLength(2 * buildings.length);
  expect(ofBuildings.at(-1)).toEqual({
    path: 'town.json',
    line: buildings.length + 1,
    said: 'Recipe 1, "buildings", number 130000: "height" is missing. Give metres, more than 0.',
  });
  expect(ofBuildings.at(-2)?.said).toBe(
    'Recipe 1, "buildings", number 130000, "outline": Nothing says where this building stands. Give the corners of its foot in "outline", or its middle and its width in "foot".',
  );
});

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return text.trim() === '';
  }
}
