import { existsSync, globSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { read } from '../../contract/reading.ts';
import { pictureWindow, view } from '../../contract/view.ts';
import { timeSaid } from '../../tools/verify/tools.ts';
import { REPOSITORY, readPicture } from './last.ts';
import { LIST } from './list.ts';

test('the lit ball is the first view on the list', () => {
  expect(LIST[0]?.name).toBe('lit-ball');
});

test('no two views have one name, because each names the file of a picture', () => {
  const names = LIST.map(({ name }) => name);
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) expect(name).toMatch(/^[a-z\d]+(?:-[a-z\d]+)*$/);
});

describe.for(LIST)('$name', ({ page, told, why }) => {
  test('has a page, and a reason to be on the list', () => {
    expect(existsSync(join(REPOSITORY, page)), page).toBe(true);
    expect(why).toMatch(/\w.*\.$/);
  });

  test('is told a sound view and a sound window, small and at phase zero of the beat', () => {
    expect(read(pictureWindow, told.window)).toEqual({ value: told.window });
    expect(told.window).toMatchObject({ across: 320, down: 180, beat: 0 });
    if (told.view) expect(read(view, told.view)).toEqual({ value: told.view });
  });
});

test.for(globSync('tests/photographs/last/*/*.png', { cwd: REPOSITORY }))(
  '%s is of a view on the list, in the size of its window',
  (path) => {
    const listed = LIST.find(({ name }) => name === basename(path, '.png'));
    expect(listed, `No view on the list has this picture. Delete ${path}.`).toBeDefined();
    expect(readPicture(path)).toMatchObject({
      across: listed?.told.window.across,
      down: listed?.told.window.down,
    });
  },
);

test('the one command says so when the photographs take more than ten minutes', () => {
  expect(timeSaid(600)).toBe('This took 600.0 s');
  expect(timeSaid(601)).toBe('This took 601.0 s, MORE THAN TEN MINUTES. Split the list, by a decision note');
});
