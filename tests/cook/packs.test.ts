import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync, inflateRawSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Source } from '../../contract/evidence.ts';
import type { Ground } from '../../contract/ground.ts';
import type { RecipeFile, World } from '../../contract/world.ts';
import { pack, packsAsked } from '../../cook/command/pack.ts';
import { builtOn, highestOn } from '../../cook/outside/outside.ts';
import { lightRecipes, packOf, readmeOf } from '../../cook/pack/make.ts';
import { openPack, type Pack, standsWith, writePack } from '../../cook/pack/pack.ts';
import {
  fileOf,
  groundOf,
  laidUnder,
  recipesOf,
  subjectOf,
  type Told,
  withOthers,
} from '../../cook/pack/recipes.ts';
import { faultsIn } from '../../cook/prove.ts';
import { cookWorld } from '../../cook/release.ts';
import { shelfInMemory } from '../../cook/shelf.ts';
import { gatherCrew } from '../../cook/work/crew.ts';
import type { Fetching } from '../../tools/build/packs.ts';
import { cookWorlds } from '../../tools/build/worlds.ts';
import { filesOf, WORLDS, worldIn } from '../worlds/worlds.ts';
import { fileOf as bytesOf, type Cooked, coarser, cooked, copyOf, noMemory } from './cooked.ts';

/* A piece of ground that was cooked at another time, and comes in a pack. */

const HERE = import.meta.dirname;
const KEY = 'the key of a test';

let folder: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'omnia-packs-'));
});
afterAll(() => rmSync(folder, { recursive: true }));

/** The ground of a world, in the files that tell of it and in no others. */
function toldOfGround(files: readonly RecipeFile[], { of }: Ground): RecipeFile[] {
  return files.flatMap((file) => {
    const own = recipesOf(file).filter((recipe) => subjectOf(recipe) === groundOf(of));
    return own.length === 0 ? [] : [fileOf(`own-${file.path}`, own)];
  });
}

function firstGroundOf({ parts }: World): Ground {
  const ground = parts.find((part) => part.kind === 'ground');
  if (ground?.kind === 'ground') return ground;
  throw new Error('This world has no ground.');
}

/** The maps of the globes have nothing to do with a pack, and take most of the time. */
function quick(world: World): World {
  return coarser(world, 16);
}

/** The same world as its pack tells it. */
function worldWith(files: readonly RecipeFile[], { recipes }: Pick<Pack, 'recipes'>): World {
  return quick(worldIn(withOthers(files, [fileOf('pack.json', recipes)])));
}

async function cookedWith(world: World, packs: readonly Pack[]): Promise<Pick<Cooked, 'shelf' | 'record'>> {
  const shelf = shelfInMemory();
  const record = await cookWorld(world, {
    shelf,
    crew: gatherCrew(1),
    cook: 'the cook of these tests',
    packs,
  });
  return { shelf, record };
}

describe.each(WORLDS)('the ground of world %s in a pack', { timeout: 60_000 }, (name) => {
  const files = filesOf(name);
  const world = quick(worldIn(files));
  const ground = firstGroundOf(world);
  let own: string;
  let light: Pack;

  beforeAll(async () => {
    own = join(folder, name);
    const recipes = lightRecipes(world, ground.of, toldOfGround(files, ground));
    const packed = await packOf(world, ground.of, recipes, noMemory());
    writePack(own, { ...packed, key: KEY }, packed.files, readmeOf(packed, 'the terms of a test'));
    light = await opened(own);
  });

  async function opened(folder: string): Promise<Pack> {
    const pack = await openPack(folder, { of: ground.of, key: KEY });
    if ('fault' in pack) throw new Error(pack.fault);
    return pack;
  }

  test('gives the very pages that its whole recipe gives', async () => {
    const [whole, came] = [await cooked(world), await cookedWith(worldWith(files, light), [light])];
    expect(came.shelf.names().toSorted()).toEqual(whole.shelf.names().toSorted());
    for (const name of whole.shelf.names()) {
      expect(bytesOf(came.shelf, name)).toEqual(bytesOf(whole.shelf, name));
    }
  });

  test('is proved like any other, and nothing can be missing from it', async () => {
    const told = worldWith(files, light);
    const { shelf } = await cookedWith(told, [light]);
    const stands = standsWith([light]);
    expect(await faultsIn(told, shelf, stands)).toEqual([]);

    const [first] = light.lives.list.pages;
    const without = copyOf(shelf);
    without.take(first?.entry.page as string);
    expect(await faultsIn(told, without, stands)).toContainEqual(
      expect.stringContaining('and there is none'),
    );
  });

  test('tells no more than what the wide pictures are made from', () => {
    const [thin] = light.recipes as [Told];
    const [whole] = toldOfGround(files, ground).flatMap(recipesOf) as [Told];
    expect(thin.buildings).toHaveLength(1);
    expect(thin.crowds).toBeUndefined();
    expect(thin.bridges).toBeUndefined();
    expect(thin.evidence).toEqual(whole.evidence);
    expect(thin.heights).toEqual(whole.heights);
  });
});

test('the light recipe of a ground knows its highest building, whatever a further recipe has cleared away', () => {
  const of = 'block:small/tower';
  const evidence = [{ source: 'block:small/made-up', sure: 'made up' }];
  const flat = { shape: 'flat', look: 'gravel' };
  const house = (east: number, height: number) => {
    return {
      style: 'house',
      outline: [
        [east, 0],
        [east + 6, 0],
        [east + 6, 6],
        [east, 6],
      ],
      height,
    }; // prettier-ignore
  };
  const ground = {
    part: 'ground',
    of,
    across: 100,
    detail: 1,
    styles: [{ name: 'house', walls: 'punched', roof: flat }],
    buildings: [house(-30, 5), house(0, 30), house(20, 6), house(30, 7)],
    evidence,
  };
  const landmark = {
    'more ground': of,
    styles: [{ name: 'needle', walls: 'plain', roof: { shape: 'cut', look: 'plain' } }],
    clears: [
      [
        [-8, -8],
        [14, -8],
        [14, 14],
        [-8, 14],
      ],
    ], // prettier-ignore
    buildings: [
      {
        style: 'needle',
        foot: { at: [3, 3], across: [5, 5] },
        height: 12,
        'roof height': 9,
        'roof top': 0.2,
      },
    ],
    evidence: evidence.map((one) => ({ ...one, facts: ['buildings'] })),
  };
  const told = (recipes: readonly Told[]) =>
    worldIn(withOthers(filesOfSmall(), [fileOf('own.json', recipes)]));
  // The file of the landmark may lie before that of the ground.
  for (const recipes of [
    [ground, landmark],
    [landmark, ground],
  ]) {
    const whole = told(recipes);
    const light = lightRecipes(whole, of, [fileOf('own.json', recipes)]);
    expect(light[0]).toMatchObject({ part: 'ground', styles: [...ground.styles, ...landmark.styles] });
    const thin = firstGroundOf(told(light));
    expect(thin.buildings).toHaveLength(1);
    expect(highestOn(thin).top).toBe(21);
    expect(highestOn(firstGroundOf(whole)).top).toBe(21);
  }
});

test('the light recipe of a ground knows what most of its buildings are made of, though it tells of the highest alone', () => {
  const of = 'block:small/tower';
  const evidence = [{ source: 'block:small/made-up', sure: 'made up' }];
  const styleOf = (name: string, material: string, colour: string) => {
    return { name, walls: 'plain', material, colour, roof: { shape: 'flat', look: 'plain', material } };
  };
  const [plain, icy, dark] = [
    styleOf('plain', 'rock', '#c8c2b4'),
    styleOf('icy', 'water', '#b9c0c3'),
    styleOf('dark', 'water', '#7c868c'),
  ];
  const house = ({ name: style }: { readonly name: string }, east: number, height: number) => {
    return { style, foot: { at: [east, 0], across: 6 }, height };
  };
  const ground = {
    part: 'ground',
    of,
    across: 100,
    detail: 1,
    styles: [icy, dark, plain],
    buildings: [house(plain, -30, 5), house(plain, -10, 6), house(icy, 10, 40)],
    evidence,
  };
  const own = [fileOf('own.json', [ground])];
  const whole = worldIn(withOthers(filesOfSmall(), own));
  const recipes = lightRecipes(whole, of, own);
  const light = firstGroundOf(worldIn(withOthers(filesOfSmall(), [fileOf('own.json', recipes)])));
  expect(light.buildings.map(({ style }) => style)).toEqual(['icy']);
  expect(light.styles.map(({ name, many }) => [name, many])).toEqual([
    ['icy', 1],
    ['dark', 0],
    ['plain', 2],
  ]);
  const { built } = builtOn(firstGroundOf(whole));
  expect(built?.walls).toEqual({ plain: { material: 'rock' } });
  expect(built?.byColour?.map(({ material }) => material)).toEqual(['water', 'water']);
  expect(builtOn(light)).toEqual({ built });
});

test('the bridges of a sample go up together with the ground under them', () => {
  const flat = [8, 8, 8];
  const along = [
    { at: [0, -30], height: 14, anchor: true },
    { at: [0, 0], height: 16, tower: 40, arch: 21 },
    { at: [0, 30], height: 14 },
  ];
  const sample = {
    heights: { apart: 100, rows: [flat, [8, 10, 8], flat] },
    bridges: [{ name: 'footbridge', along, width: 4 }],
  };
  const place = { thing: 'block:small/tower', place: { ground: [12, 12], height: 30 } };
  expect(laidUnder('block:small/tower', sample, [fileOf('world.yaml', [place])]).bridges).toEqual([
    {
      name: 'footbridge',
      along: [
        { at: [0, -30], height: 34, anchor: true },
        { at: [0, 0], height: 36, tower: 60, arch: 41 },
        { at: [0, 30], height: 34 },
      ],
      width: 4,
    },
  ]);
});

test('a thing of a pack keeps what only the world tells of it, and nothing of the ground stays', () => {
  const own = [
    { thing: 'block:small/tower', rank: 60, reach: 9200 },
    { part: 'ground', of: 'block:small/tower', across: 700, crowds: [] },
    { thing: 'block:small/hut', rank: 10 },
  ];
  const brought = [
    { thing: 'block:small/tower', rank: 50, material: 'brick' },
    { part: 'ground', of: 'block:small/tower', across: 900 },
    { thing: 'block:small/gate', rank: 20 },
  ];
  const files = withOthers([fileOf('world.yaml', own)], [fileOf('pack.json', brought)]);
  expect(files.flatMap(recipesOf)).toEqual([
    own[2],
    { thing: 'block:small/tower', rank: 50, reach: 9200, material: 'brick' },
    brought[1],
    brought[2],
  ]);
});

describe('a world that takes a pack in', { timeout: 60_000 }, () => {
  /** The small world with a hut round its tower, and beside it the file that points to the packs of that ground. */
  let world: string;
  /** What the command that made the pack has said, and the pack as a build gets it. */
  let made: { readonly isFine: boolean; readonly said: string };
  let file: Uint8Array;
  let address: string;

  beforeAll(async () => {
    const repository = join(folder, 'repository');
    world = join(repository, 'small');
    mkdirSync(world, { recursive: true });
    const recipes = readFileSync(join(HERE, 'small/world.yaml'), 'utf8');
    writeFileSync(join(world, 'world.yaml'), recipes.replace(LOW, HIGH));
    writeFileSync(join(world, 'ground.yaml'), HUT);
    cpSync(join(HERE, 'packed/tower.pack'), join(world, 'tower.pack'));
    const [whole, into] = [join(folder, 'whole'), join(folder, 'cooked')];
    mkdirSync(whole);
    cpSync(join(HERE, 'packed/ground.yaml'), join(whole, 'ground.yaml'));

    const lines: string[] = [];
    made = { isFine: await pack([world, whole], into, (line) => lines.push(line)), said: lines.join('\n') };
    const [key = ''] = readdirSync(join(into, 'packs'));
    packedAs(join(folder, 'made.tar.gz'), join(into, 'packs', key));
    file = new Uint8Array(readFileSync(join(folder, 'made.tar.gz')));
    address = `https://example.org/packs/${key}.tar.gz`;
  });

  /** Builds the world for a site, and gives all its pages by their names, with what was said. */
  async function built(fetching?: Fetching) {
    const [site, said] = [mkdtempSync(join(folder, 'site-')), [] as string[]];
    await cookWorlds(join(folder, 'repository'), site, ['small'], (line) => said.push(line), fetching);
    const pages = join(site, 'small', 'pages');
    const stays = readdirSync(pages).filter((name) => holds(readFileSync(join(pages, name))) === 'stays');
    const sources = JSON.parse(readFileSync(join(site, 'small', 'sources.json'), 'utf8')) as Source[];
    return { stays: stays.length, said: said.join('\n'), credits: sources.map(({ credit }) => credit) };
  }

  test('says which file has to lie where, once the pack is made and proved', () => {
    expect(made.isFine, made.said).toBe(true);
    expect(made.said).toContain(`A build looks for it at ${address}`);
  });

  test('has the terms and the credits in a file for whoever finds it', () => {
    const readme = execFileSync('tar', ['-xzOf', join(folder, 'made.tar.gz'), './README.txt']).toString();
    expect(readme).toContain('Anybody may take and use this whole pack on these terms: Free for anybody');
    expect(readme).toContain('To be named as: Whoever drew the old map');
  });

  test('shows the ground out of the pack, which was asked for once and by its key', async () => {
    const asked: string[] = [];
    const { stays, said, credits } = await built(async (address) => {
      asked.push(address);
      return file;
    });
    expect(asked).toEqual([address]);
    expect(said).toMatch(/^The ground of "block:small\/tower" in \S+ comes out of the pack [\da-f]{16}\.\n$/);
    const without = await built();
    expect(stays).toBeGreaterThan(without.stays);
    expect(credits).toEqual([...without.credits, 'Whoever drew the old map']);
  });

  test('takes one that a browser has unpacked as well', async () => {
    const { said } = await built(async (asked) => {
      return asked === address ? { fault: `There is none at ${asked}` } : new Uint8Array(gunzipSync(file));
    });
    expect(said).toContain('comes out of the pack');
  });

  test.each<[string, string, () => Uint8Array | { fault: string }]>([
    ['is not there', 'There is none at', () => ({ fault: `There is none at ${address}` })],
    ['has come only in part', 'It cannot be opened', () => file.slice(0, file.length - 100)],
    ['has a page that was changed', 'is damaged', () => changed(file)],
    ['holds words that nobody can read', 'It cannot be opened', () => withWords('pack.json', '{')],
    [
      'has a list that is not the one it was packed with',
      'is not what was',
      () => withWords('lives.json', ''),
    ],
  ])('keeps its own ground, and says so loudly, where the pack %s', async (_, why, comes) => {
    const [without, { stays, said }] = [await built(), await built(async () => comes())];
    expect(without.said).toBe('');
    expect(said).toMatch(/^NO PACK\. The pack with the ground of "block:small\/tower"/);
    expect(said).toContain('which keeps the ground that its own recipes tell of');
    expect(said).toContain(why);
    expect(stays).toBe(without.stays);
  });

  /** The pack with other words in one of its files. */
  function withWords(name: string, words: string): Uint8Array {
    const [other, path] = [mkdtempSync(join(folder, 'other-')), join(folder, 'other.tar.gz')];
    execFileSync('tar', ['-xzf', join(folder, 'made.tar.gz'), '-C', other]);
    writeFileSync(join(other, name), words);
    packedAs(path, other);
    return new Uint8Array(readFileSync(path));
  }

  test('has another key as soon as a page could come out otherwise, and only then', async () => {
    const keyIn = async (folder: string) => {
      const [asked] = await packsAsked(folder);
      return asked && 'key' in asked ? asked.key : asked?.fault;
    };
    const other = join(folder, 'other');
    const key = await keyIn(world);
    expect(address).toContain(key);
    for (const [words, instead, isAnother] of [
      ['radius: 1e6', 'radius: 1.1e6', true],
      ['ground: [12, 12], height: 12', 'ground: [12.01, 12], height: 12', true],
      // The sample goes up and down with the ground that it stands for.
      ['ground: [12, 12], height: 12', 'ground: [12, 12], height: 30', true],
      ['title: A small world', 'title: The small world', false],
      // The tower and all that stands round it are gone long before this date.
      ['present: 2000-12-31', 'present: 2000-12-30', false],
    ] as const) {
      cpSync(world, other, { recursive: true });
      const recipes = readFileSync(join(other, 'world.yaml'), 'utf8');
      expect(recipes).toContain(words);
      writeFileSync(join(other, 'world.yaml'), recipes.replace(words, instead));
      const its = await keyIn(other);
      expect(its).toMatch(/^[\da-f]{16}$/);
      expect(its !== key, words).toBe(isAnother);
    }
  });
});

/** The recipes of the small world. */
function filesOfSmall(): RecipeFile[] {
  return [{ path: 'small/world.yaml', text: readFileSync(join(HERE, 'small/world.yaml'), 'utf8') }];
}

/** The tower of the small world stands on a ground here, so it stands as high as that. */
const [LOW, HIGH] = ['place: { ground: [12, 12] }', 'place: { ground: [12, 12], height: 12 }'];

/** What the small world tells of that ground by itself. */
const HUT = `
part: ground
of: block:small/tower
across: 100
detail: 1
styles: [{ name: hut, walls: mud, roof: { shape: hipped, look: thatch } }]
buildings: [{ style: hut, outline: [[0, 0], [6, 0], [6, 6], [0, 6]], height: 3 }]
evidence: [{ source: block:small/made-up, sure: made up }]
`;

/** What a page of content says that it holds. */
function holds(file: Uint8Array): string | undefined {
  return /"holds":"(\w+)"/.exec(inflateRawSync(file).toString('latin1'))?.[1];
}

/** Makes one file of a pack, with its pages at the end. The machine alone would choose the order of what is in it. */
function packedAs(path: string, pack: string) {
  const names = readdirSync(pack).filter((name) => name !== 'pages');
  execFileSync('tar', ['-czf', path, '-C', pack, ...[...names.sort(), 'pages'].map((name) => `./${name}`)]);
}

/** The file of a pack with another byte in its last page. After that come only the empty blocks at the end of an archive. */
function changed(file: Uint8Array): Uint8Array {
  const inside = gunzipSync(file);
  let end = inside.length;
  while (inside[end - 1] === 0) end -= 1;
  inside[end - 9] = 255 - (inside[end - 9] as number);
  return gzipSync(inside);
}
