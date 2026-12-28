import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { tileEntry } from '../../contract/directory.ts';
import { livesEntry } from '../../contract/lives.ts';
import { contentHeader, directoryHeader } from '../../contract/pages.ts';
import { type Reader, read } from '../../contract/reading.ts';
import { type LineFault, readRecipes } from '../../contract/recipes.ts';
import { pictureWindow, view } from '../../contract/view.ts';
import { readWorld } from '../../contract/world.ts';

/*
 * A bad example is a recipe with something wrong in it. The comment above it says what, and each message that it has
 * to get stands at the end of the line that it has to be told on, after "# says: ".
 */

const BAD = new URL('./bad/', import.meta.url);
const GOOD = { path: 'good.yaml', text: readFileSync(new URL('./good.yaml', import.meta.url), 'utf8') };

/** The records that no recipe gives. Their examples are read alone, and every other one as a part of a good world. */
const ALONE: Readonly<Record<string, Reader<unknown>>> = {
  'content-headers.yaml': contentHeader,
  'directory-headers.yaml': directoryHeader,
  'exact-views.yaml': view,
  'lives-entries.yaml': livesEntry,
  'tile-entries.yaml': tileEntry,
  'windows.yaml': pictureWindow,
};

test('the good world has nothing wrong in it', () => {
  expect(readWorld([GOOD]).faults).toBeUndefined();
});

for (const file of readdirSync(BAD).sort()) {
  const examples = examplesIn(readFileSync(new URL(file, BAD), 'utf8'));
  describe(file, () => {
    test.for(examples.map((example) => [example.title, example] as const))('%s', ([, { text, says }]) => {
      expect(says).not.toEqual([]);
      expect(faultsOf(file, text)).toEqual(says);
    });
  });
}

interface Example {
  readonly title: string;
  /** The whole file with every other example left blank, so that each line keeps its number. */
  readonly text: string;
  readonly says: readonly LineFault[];
}

function examplesIn(text: string): Example[] {
  const lines = text.split('\n');
  const numbered = lines.map((line, at) => ({ line, number: at + 1 }));
  const breaks = [
    -1,
    ...numbered.filter(({ line }) => line === '---').map(({ number }) => number - 1),
    lines.length,
  ];
  return breaks.slice(1).map((end, at) => {
    const start = (breaks[at] ?? 0) + 1;
    const own = numbered.slice(start, end);
    const recipe = own.findIndex(({ line }) => line !== '' && !line.startsWith('#'));
    return {
      title: own[recipe - 1]?.line.replace(/^# /, '') ?? '',
      text: lines.map((line, index) => (index >= start && index < end ? line : '')).join('\n'),
      says: own.flatMap(({ line, number }) => {
        const [, ...messages] = line.split(/\s*# says: /);
        return messages.map((said) => ({ line: number, said }));
      }),
    };
  });
}

function faultsOf(file: string, text: string): LineFault[] {
  const alone = ALONE[file];
  if (alone) {
    return readRecipes(text).recipes.flatMap(({ given, lineOf }) => {
      return (read(alone, given).faults ?? []).map(({ path, said }) => ({ line: lineOf(path), said }));
    });
  }
  // An example of a release takes the place of the good one, which is the first recipe of its file.
  const good = /^release:/m.test(text)
    ? { ...GOOD, text: GOOD.text.replace(/^release:[\s\S]*?^---$/m, '') }
    : GOOD;
  const { faults = [] } = readWorld([good, { path: file, text }]);
  expect(faults.filter(({ path }) => path !== file)).toEqual([]);
  return faults.map(({ line, said }) => ({ line, said }));
}
