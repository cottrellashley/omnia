import { afterEach, expect, test, vi } from 'vitest';
import { terrainFor, worldFor } from '../../apps/omnia/world.ts';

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
  expect(worldFor('one', 'two')).toEqual({ wanted: 'one', world: 'one', at: '/worlds/one/' });
  expect(worldFor(null, 'two')).toEqual({ wanted: 'two', world: 'two', at: '/worlds/two/' });
  expect(worldFor(null, undefined)).toEqual({ wanted: 'cosmos', world: 'cosmos', at: '/worlds/cosmos/' });
});

test('a world that does not lie on the site is still the one that was wanted', () => {
  pageWith({ world: 'cosmos', worlds: 'one two' });
  expect(worldFor(null, undefined)).toEqual({ wanted: 'cosmos', world: 'one', at: '/worlds/one/' });
  expect(worldFor('three', undefined)).toEqual({ wanted: 'three', world: 'one', at: '/worlds/one/' });
  expect(worldFor(null, 'three')).toEqual({ wanted: 'three', world: 'one', at: '/worlds/one/' });
});

test('a page that no build has written into opens a tiny world', () => {
  pageWith({});
  expect(worldFor(null, undefined)).toEqual({ wanted: 'one', world: 'one', at: '/worlds/one/' });
  expect(worldFor('two', undefined)).toEqual({ wanted: 'two', world: 'two', at: '/worlds/two/' });
});

test('the revision of a world goes along in its address', () => {
  pageWith({ world: 'cosmos', worlds: 'cosmos=0f1e one=2d3c two' });
  const at = (named: string | null) => worldFor(named, undefined).at;
  expect(at(null)).toBe('/worlds/cosmos/?revision=0f1e');
  expect(at('one')).toBe('/worlds/one/?revision=2d3c');
  expect(at('two')).toBe('/worlds/two/');
});

test('height requests belong to the opened release, never the one named in a link that could not open', () => {
  pageWith({ worlds: 'one two' });
  expect(terrainFor(worldFor(null, 'cosmos').world)).toBeUndefined();
  expect(terrainFor('two')).toBeUndefined();
  pageWith({ worlds: 'cosmos one' });
  expect(terrainFor(worldFor(null, undefined).world)).toEqual({
    thing: 'block:cosmos/earth',
    base: 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/',
    survey: { url: expect.stringContaining('world-relief.bin'), columns: 2160, rows: 1080 },
    ages: {
      url: expect.stringContaining('relief-ages.bin'),
      columns: 360,
      rows: 180,
      count: 109,
      firstDay: 0,
      stepDays: -5_000_000 * 365.2425,
    },
  });
});
