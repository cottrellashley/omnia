import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { directionOf } from '../../contract/directions.ts';
import type { LayerOver } from '../../contract/made.ts';
import type { LayerOutlines } from '../../contract/outlines.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { PageName } from '../../contract/pages.ts';
import { type MapOnGlobe, part } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { type Reader, read } from '../../contract/reading.ts';
import { terms } from '../../contract/release.ts';
import { levelFor } from '../../contract/tiles.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { date, isThere } from '../../contract/time/life.ts';
import { shareGone } from '../../contract/time/notches.ts';
import { SURFACES } from '../../contract/typical.ts';
import { blockOf, inOrder } from '../../cook/block.ts';
import { WHOLE_WAY } from '../../cook/globe/growth.ts';
import { withSurfaces } from '../../cook/map/batches.ts';
import { drawKey } from '../../cook/map/drawing.ts';
import { keysOf, stretchOf } from '../../cook/map/keys.ts';
import { expanded } from '../../cook/modules/expand.ts';
import { outlinesIn } from '../../cook/outside/outlines.ts';
import { naming, outsideOf } from '../../cook/outside/outside.ts';
import { madeOfAt } from '../../engine/brain/made-of.ts';
import { onFace, surfacesIn } from '../../kit/templates/typical/surfaces.ts';
import { tinyWorld } from '../worlds/worlds.ts';

function checked<T>(reader: Reader<T>, given: unknown) {
  const { value, faults } = read(reader, given);
  if (faults) throw new Error(faults.map(({ said }) => said).join('\n'));
  return value;
}

// Read only these contributions. No network, whole-world build or pre-existing shelf.
const clock = checked(terms, parse(readFileSync('content/cosmos/release.yaml', 'utf8')));
const radius = 6_371_008;

function mapsIn(file: string) {
  const path = `content/cosmos/${file}.json`;
  const records = JSON.parse(expanded({ path, text: readFileSync(path, 'utf8') }).text) as {
    part?: string;
  }[];
  return records.flatMap((record): MapOnGlobe[] => {
    if (!record.part) return [];
    const map = checked(part(clock), record);
    return map.kind === 'map on a globe' ? [map] : [];
  });
}

function region(name: string) {
  const maps = mapsIn(`regions/${name}.module`).sort((a, b) => inOrder(b.name, a.name)); // Highest first, as the ground sees it.
  // A dry background makes any missing registration of water or ice fail.
  const rules = withSurfaces(
    {
      of: 'block:cosmos/earth',
      seed: 1,
      otherwise: 'land',
      under: [],
      covers: [],
      things: [],
      parts: [],
      shores: [],
      kinds: [],
      evidence: [],
    },
    maps,
  );
  return async (year: number, ...spots: Pair[]) => {
    const when = checked(date(clock), year).date;
    const grids = new Map<PageName, Uint8Array>();
    const sheets: LayerOver[] = [];
    for (const map of maps) {
      if (!map.life || !isThere(when, map.life)) continue;
      for (const layer of map.layers) {
        const keys = keysOf(layer, 'none', stretchOf(map.life, clock.present), []);
        const index = keys.findLastIndex((key) => compareDates(key.from, when) <= 0);
        const key = keys[index];
        if (!key) throw new Error('Missing map key');
        const next = keys[index + 1];
        const gone = next ? Math.round(WHOLE_WAY * shareGone(key.from, next.from, when)) : 0;
        const { drawn, files } = await drawKey({
          of: map.of,
          part: map.name,
          layer: layer.name,
          level: levelFor(radius, map.detail),
          shows: { ...key.shows, gone },
        });
        for (const { name, file } of files) {
          const { value: bytes } = await unpacked(file);
          const page = bytes && (await contentIn(name, bytes)).value;
          if (!page || !('grid' in page)) throw new Error('Missing tile grid');
          grids.set(name, page.grid);
        }
        sheets.push({
          layer: layer.name,
          tiles: [
            ...drawn.tiles.map(({ tile, page }) => ({ tile, now: page })),
            ...drawn.whole.map((tile) => ({ tile, now: 'whole' as const })),
          ],
        });
      }
    }
    const pages = {
      gridOf(name: PageName) {
        const grid = grids.get(name);
        if (!grid) throw new Error('Missing grid');
        return grid;
      },
      pictureOf(): never {
        throw new Error('Unexpected picture request for an outline');
      },
    };
    const at = surfacesIn(sheets, rules, { radius, pages, apart: 1 });
    return spots.map((spot) => {
      const way = directionOf(spot);
      const inside = new Float64Array(SURFACES.length);
      at({ ...onFace(way), way, inCell: [0.5, 0.5] }, inside);
      return SURFACES[inside.findIndex((value) => value > 0)];
    });
  };
}

test('Muir Glacier exposes its channel in stages and leaves the same open water after the last survey', async () => {
  const at = region('muir-inlet');
  const lower: Pair = [-136.134, 58.982];
  const upper: Pair = [-136.238, 59.06];
  expect(await at(1903, lower, upper)).toEqual(['ice on land', 'ice on land']);
  expect(await at(1953, lower, upper)).toEqual(['sea', 'ice on land']);
  expect(await at(1965, lower, upper)).toEqual(['sea', 'sea']);
  expect(await at(2019, lower, upper)).toEqual(['sea', 'sea']);
  expect(await at(2025, lower, upper)).toEqual(['sea', 'sea']);
});

test('Bonneville covers the western shore at its peak and drains it before the southern basin', async () => {
  const at = region('lake-bonneville');
  const west: Pair = [-113.65, 39.7];
  const south: Pair = [-112.7, 39.38];
  expect(await at(-22450, west, south)).toEqual(['land', 'land']);
  expect(await at(-15500, west, south)).toEqual(['sea', 'sea']);
  expect(await at(-14849, west, south)).toEqual(['land', 'sea']);
  expect(await at(-12050, west, south)).toEqual(['land', 'land']);
});

test('entering matter follows the dated surface even where the global map underneath says dry land', () => {
  // Use real foreground and background outlines on a tiny globe, without loading every city.
  const world = tinyWorld('one');
  const of = 'block:one/home' as const;
  const local = ['regions/muir-inlet.module', 'regions/lake-bonneville.module', 'ground-of-today']
    .flatMap(mapsIn)
    .map((map) => ({ ...map, of }));
  const block = blockOf({
    ...world,
    parts: [...world.parts.filter((p) => p.kind !== 'map on a globe'), ...local],
  });
  const pages = new Map<PageName, readonly LayerOutlines[]>();
  const outlines = new Map(
    block.maps(of).map((map) => {
      const links = outlinesIn(block, map).map(({ from, layers }, index) => {
        const page = `${map.name} ${index}`;
        pages.set(page, layers);
        return { from, page };
      });
      return [map.name, links];
    }),
  );
  const body = naming(outsideOf(block, of), { outlines });
  const sample = (place: Pair, year: number) => {
    const made = madeOfAt(
      { outlines: (page) => pages.get(page) },
      body,
      place,
      checked(date(clock), year).date,
    );
    expect(made.missing).toEqual([]);
    return made.of;
  };
  const inlet: Pair = [-136.134, 58.982];
  expect(sample(inlet, 1903)).toEqual({ material: 'water', state: 'frozen' });
  expect(sample(inlet, 1965)).toEqual({ material: 'sea-water', state: 'liquid' });
  const basin: Pair = [-113.65, 39.7];
  expect(sample(basin, -15500)).toEqual({ material: 'water', state: 'liquid' });
  expect(sample(basin, 2025)?.material).toBe('earth');
  // Even with a cold cache a remote glacier cannot delay entering the material of another place.
  const need = (at: Pair) =>
    madeOfAt({ outlines: () => undefined }, body, at, checked(date(clock), 1903).date).missing;
  const here = need(inlet);
  const away = need(basin);
  expect(away.length).toBeGreaterThan(0);
  expect(here.filter((page) => !away.includes(page))).toHaveLength(2);
});
