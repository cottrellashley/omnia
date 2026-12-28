import { afterEach, expect, test, vi } from 'vitest';
import { worldFor } from '../../apps/omnia/world.ts';

/* Which world the page opens. The page that the build has written into is made up. */

function pageWith(told: Readonly<Record<string, string>>): void {
  vi.stubGlobal('document', {
    querySelector(asked: string) {
      const content = told[/^meta\[name=(\w+)\]$/.exec(asked)?.[1] ?? ''];
      return content === undefined ? null : { content };
    },
  });
}
afterEach(() => vi.unstubAllGlobals());

test('the page opens the world that is named, else the one of the link, else the first of the site', () => {
  pageWith({ world: 'cosmos', worlds: 'cosmos one two' });
  expect(worldFor('one', 'two')).toEqual({ wanted: 'one', world: 'one' });
  expect(worldFor(null, 'two')).toEqual({ wanted: 'two', world: 'two' });
  expect(worldFor(null, undefined)).toEqual({ wanted: 'cosmos', world: 'cosmos' });
});

test('a world that does not lie on the site is still the one that was wanted', () => {
  pageWith({ world: 'cosmos', worlds: 'one two' });
  expect(worldFor(null, undefined)).toEqual({ wanted: 'cosmos', world: 'one' });
  expect(worldFor('three', undefined)).toEqual({ wanted: 'three', world: 'one' });
  expect(worldFor(null, 'three')).toEqual({ wanted: 'three', world: 'one' });
});

test('a page that no build has written into opens a tiny world', () => {
  pageWith({});
  expect(worldFor(null, undefined)).toEqual({ wanted: 'one', world: 'one' });
  expect(worldFor('two', undefined)).toEqual({ wanted: 'two', world: 'two' });
});
