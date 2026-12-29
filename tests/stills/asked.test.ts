import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { linkOf } from '../../contract/link.ts';
import type { View } from '../../contract/view.ts';
import { stillsAsked } from '../../tools/stills/asked.ts';
import { tinyWorld } from '../worlds/worlds.ts';

const { release: WORLD } = tinyWorld('one');
const FIRST: View = { ...WORLD.firstView, release: 'one' };

test('what a link leaves out is as in the first view, and each picture is called by its number', () => {
  expect(stillsAsked(['width=3e9', 'chosen=block:one/moon&date=7,5'], WORLD)).toEqual([
    { name: '1', view: { ...FIRST, width: 3e9 } },
    { name: '2', view: { ...FIRST, chosen: 'block:one/moon', date: { day: 7, nanoseconds: 5 } } },
  ]);
});

test('the whole address of a view is a link too, whatever world and theme it names', () => {
  const view: View = { ...FIRST, width: 5e12, layers: ['borders'] };
  const address = `https://example.org/omnia/#${linkOf({ ...view, release: 'another' })}&style=ink`;
  expect(stillsAsked([address], WORLD)).toEqual([{ name: '1', view }]);
});

test('a file holds many links by name', () => {
  const folder = mkdtempSync(join(tmpdir(), 'stills-'));
  try {
    const file = join(folder, 'views.json');
    writeFileSync(file, JSON.stringify({ near: 'width=1e8', far: 'width=1e12' }));
    expect(stillsAsked([file, 'width=1e3'], WORLD).map(({ name, view }) => [name, view.width])).toEqual([
      ['near', 1e8],
      ['far', 1e12],
      ['2', 1e3],
    ]);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test('a word that is wrong is told, and by which link it came', () => {
  expect(() => stillsAsked(['width=wide'], WORLD)).toThrow(/^"width=wide" leads to no picture\. .*wide/);
});

test('a link that the page would refuse is refused in the same words', () => {
  expect(() => stillsAsked(['width=1e30'], WORLD)).toThrow(/^"width=1e30" .*lies off the ruler/);
  expect(() => stillsAsked(['date=99999999,0'], WORLD)).toThrow(/lies outside the release/);
});
