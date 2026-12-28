import { expect, test } from 'vitest';
import { readRecipes } from '../../contract/recipes.ts';

const TWO = `# A file with two recipes.
thing: block:up/ball
names:
  - name: Ball
    language: en
  - { name: Boule, language: fr }
life:
  start: 1200

---
thing: block:up/box
orbit: { radius: 1.5e11,
  period: 365.25 days }
`;

test('a file holds several recipes, and each value is found on its line', () => {
  const { recipes, faults } = readRecipes(TWO);
  expect(faults).toEqual([]);
  expect(recipes.map(({ given }) => given)).toEqual([
    {
      thing: 'block:up/ball',
      names: [
        { name: 'Ball', language: 'en' },
        { name: 'Boule', language: 'fr' },
      ],
      life: { start: 1200 },
    },
    { thing: 'block:up/box', orbit: { radius: 1.5e11, period: '365.25 days' } },
  ]);
  const [ball, box] = recipes;
  expect(ball?.lineOf(['names'])).toBe(3);
  expect(ball?.lineOf(['names', 0, 'language'])).toBe(5);
  expect(ball?.lineOf(['names', 1, 'language'])).toBe(6);
  expect(ball?.lineOf(['life', 'start'])).toBe(8);
  expect(box?.lineOf([])).toBe(11);
  expect(box?.lineOf(['orbit', 'period'])).toBe(13);
});

test('what is missing is told on the line of what should hold it', () => {
  const [ball] = readRecipes(TWO).recipes;
  expect(ball?.lineOf(['rank'])).toBe(2);
  expect(ball?.lineOf(['life', 'end'])).toBe(7);
  expect(ball?.lineOf(['names', 0, 'end'])).toBe(4);
  expect(ball?.lineOf(['names', 7])).toBe(3);
});

test('an entry of a list is found by its place, and a word also by itself', () => {
  const [list] = readRecipes('words:\n  - sea\n  - ice\nnumbers:\n  - 1\n  - 0\n').recipes;
  expect(list?.lineOf(['words', 1])).toBe(3);
  expect(list?.lineOf(['words', 'ice'])).toBe(3);
  expect(list?.lineOf(['numbers', 0])).toBe(5);
  expect(list?.lineOf(['numbers', 1])).toBe(6);
});

test('lines are counted the same where each ends in the way of Windows', () => {
  const [ball] = readRecipes(TWO.replaceAll('\n', '\r\n')).recipes;
  expect(ball?.lineOf(['life', 'start'])).toBe(8);
});

test('a file with nothing in it holds no recipe', () => {
  for (const text of ['', '\n\n', '# Nothing yet.\n', '---\n', '---\n---\n']) {
    expect(readRecipes(text)).toEqual({ recipes: [], faults: [] });
  }
});

test('one broken recipe does not hide the next', () => {
  const { recipes, faults } = readRecipes(
    'thing: one\n  rank: 2\n---\nthing: two\n---\nthing: "three\nrank: 1',
  );
  expect(recipes.map(({ given }) => given)).toEqual([{ thing: 'two' }]);
  expect(faults).toEqual([
    { line: 1, said: expect.stringContaining('Two fields run together here.') },
    { line: 7, said: 'A quotation mark is opened before this line and never closed.' },
  ]);
});
