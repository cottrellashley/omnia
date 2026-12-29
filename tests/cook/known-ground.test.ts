import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { cellsIn, knownAt } from '../../contract/known-ground.ts';
import type { World } from '../../contract/world.ts';
import { holesInCover } from '../../cook/cover/proof.ts';
import { requestsTo } from '../../cook/directory/reach.ts';
import { pageOfKnown } from '../../cook/ground/known.ts';
import { childrenOn } from '../../cook/outside/children.ts';
import { ownFolder } from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { cooked, entriesAt } from './cooked.ts';
import { opened } from './loader.ts';

const GLOBE = 'block:small/globe';
const ACROSS = { kinds: 8, used: 4, climate: 2 };

/** One number for each cell of so many maps below each other. A map tells that it is the map of this place in the list. */
const mapsOf = (many: number, across: number, number: (map: number) => number) => {
  return Uint8Array.from({ length: many * cellsIn(across) }, (_, at) =>
    number(Math.floor(at / cellsIn(across))),
  );
};
const MAPS = {
  // Sand by itself, and snow from half of all the ice on. No place lies under the ice.
  kinds: mapsOf(6, ACROSS.kinds, (map) => [1, 0, 0, 2, 100, 255][map] as number),
  used: mapsOf(2, ACROSS.used, (map) => [0, 31][map] as number),
  climate: mapsOf(6, ACROSS.climate, (map) => [110, 90, 120, 100, 80, 40][map] as number),
};

type Files = { readonly [File in keyof typeof MAPS]: { readonly name: string; readonly hash: string } };

/** Writes the maps as pictures with one number for each pixel. */
function write(folder: string, file: keyof typeof MAPS, numbers: Uint8Array, across: number = ACROSS[file]) {
  const png = new PNG({ width: across, height: numbers.length / across });
  for (const [pixel, number] of numbers.entries()) png.data.set([number, number, number, 255], 4 * pixel);
  const bytes = new Uint8Array(PNG.sync.write(png, { colorType: 0 }));
  writeFileSync(join(folder, `${file}.png`), bytes);
  return { name: `${file}.png`, hash: createHash('sha256').update(bytes).digest('hex').slice(0, 32) };
}

function written(folder: string): Files {
  return {
    kinds: write(folder, 'kinds', MAPS.kinds),
    used: write(folder, 'used', MAPS.used),
    climate: write(folder, 'climate', MAPS.climate),
  };
}

/** The small world, whose globe has typical ground, and known ground out of these files. */
function worldWith(folder: string, { kinds, used, climate }: Files): World {
  const small = new URL('small/world.yaml', import.meta.url);
  const text = `
typical ground: ${GLOBE}
otherwise: land
covers: [{ name: sand, look: sand, material: rock }, { name: snow, look: ice, material: rock }]
kinds:
  - { name: sand, on: [land], covers: [{ cover: sand }] }
  - { name: snow, on: [land], covers: [{ cover: snow }] }
  - { name: field, on: [land], only known: true, covers: [{ cover: sand }] }
evidence: [{ source: block:small/made-up, sure: made up }]

---
known ground: ${GLOBE}
start: 1200
mixes: [[{ kind: sand }], [{ kind: snow }]]
under ice: snow
ice: [{ date: 1300, share: 1 }, { date: 1400, share: 0 }]
before: { start: 1400, step: 10 years, ice: 0.5 }
kinds: { png: ${kinds.name}, png hash: "${kinds.hash}" }
used: { kinds: [field], dates: [1500, 1700], png: ${used.name}, png hash: "${used.hash}" }
climate: { png: ${climate.name}, png hash: "${climate.hash}" }
evidence: [{ source: block:small/made-up, sure: made up }]
`;
  return worldIn([
    { path: 'small/world.yaml', text: readFileSync(small, 'utf8') },
    { path: `${folder}/known.yaml`, text },
  ]);
}

test('a globe names the page with its known ground, and that page tells what the recipe and its maps say', async () => {
  const folder = ownFolder();
  const { block, directory, shelf } = await cooked(worldWith(folder, written(folder)));
  const [entry] = await entriesAt(directory, { holds: 'thing', of: GLOBE });
  const outside = entry?.way.at(-1);
  const page = await opened(shelf, outside?.known ?? '');
  if (!('known' in page)) throw new Error('That page holds no known ground.');
  const at = (year: number) => knownAt(page.known, { day: 365 * (year - 2000), nanoseconds: 0 }, [12, 12]);
  expect(at(1150)).toBeUndefined();
  expect(at(1290)?.kinds).toEqual([{ kind: 'snow', share: 1 }]);
  expect(at(1450)).toEqual({
    kinds: [{ kind: 'sand', share: 1 }],
    climate: { coldest: 10, warmest: 20, rain: 800 },
  });
  expect(at(1990)?.kinds).toEqual([{ kind: 'field', share: 1 }]);
  expect(await holesInCover(block, directory)).toEqual([]);
  const requests = await requestsTo(directory, block, (inside) => childrenOn(shelf, inside));
  expect(requests.get(outside?.known ?? '')).toBe(1);
  expect([...requests.keys()].sort()).toEqual([...shelf.names()].sort());
});

describe('known ground whose files are not as its recipe says', () => {
  const folder = ownFolder();
  const files = written(folder);
  const cookWith = (other: Partial<Files>) => {
    const [known] = worldWith(folder, { ...files, ...other }).knownGrounds;
    if (!known) throw new Error('This world has no known ground.');
    return pageOfKnown(known);
  };

  test('is told by the name of the file', async () => {
    await expect(cookWith({ kinds: { name: 'nowhere.png', hash: '0'.repeat(32) } })).rejects.toThrow(
      `There is no file "${folder}/nowhere.png". The known ground of "${GLOBE}" needs it.`,
    );
    await expect(cookWith({ used: { ...files.used, hash: '0'.repeat(32) } })).rejects.toThrow(
      `The file "${folder}/used.png" has the hash ${files.used.hash}, and its recipe says ${'0'.repeat(32)}.`,
    );
  });

  test('is refused where it holds more or fewer maps than its recipe says', async () => {
    await expect(cookWith({ climate: files.used })).rejects.toThrow(
      'is 4 pixels wide and 4 high. For 6 maps below each other, each half as high as it is wide, it has to be 12 high.',
    );
  });

  test('is refused where a map names a mix that nobody describes', async () => {
    const others = ownFolder();
    const numbers = MAPS.kinds.map((number, at) => (at === 3 * cellsIn(ACROSS.kinds) ? 3 : number));
    const [known] = worldWith(others, {
      ...written(others),
      kinds: write(others, 'kinds', numbers),
    }).knownGrounds;
    await expect(known && pageOfKnown(known)).rejects.toThrow(
      `Map 4 of the file "${others}/kinds.png" has the number 3, and the known ground of "${GLOBE}" has only 2 mixes.`,
    );
  });
});
