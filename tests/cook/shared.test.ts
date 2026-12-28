import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { foldersSharedBy, type RecipeFile, readWorld } from '../../contract/world.ts';
import { recipesSharedBy, worldAsked } from '../../cook/command/recipes.ts';
import { cooked, entriesAt } from './cooked.ts';

/* Recipes that several worlds share. A world names the folders that hold them in the recipe of its release. */

const SMALL = readFileSync(new URL('small/world.yaml', import.meta.url), 'utf8');
const RELEASE = 'release: small\n';

/** The recipes of the small world, which also names some folders. */
function sharing(...folders: readonly string[]): string {
  return SMALL.replace(RELEASE, `${RELEASE}with: [${folders.join(', ')}]\n`);
}

/** A place that stands for the top of a repository, with a few files in it. */
let top: string;
beforeAll(() => {
  top = mkdtempSync(join(tmpdir(), 'omnia-shared-'));
  for (const folder of ['world', 'content/matter/stone', 'content/empty']) {
    mkdirSync(join(top, folder), { recursive: true });
  }
  writeFileSync(join(top, 'content/matter/water.yaml'), 'the water');
  writeFileSync(join(top, 'content/matter/stone/rock.yml'), 'the rock');
  writeFileSync(join(top, 'content/matter/notes.md'), 'no recipe');
  writeFileSync(join(top, 'content/empty/notes.md'), 'no recipe');
});
afterAll(() => rmSync(top, { recursive: true }));

const own = (...folders: readonly string[]): RecipeFile[] => {
  return [{ path: join(top, 'world/world.yaml'), text: sharing(...folders) }];
};

describe('the folders that a world shares', () => {
  test('give each file of recipes in them, and in the folders under them, by its way from the top', () => {
    expect(recipesSharedBy(own('content/matter'), top)).toEqual({
      files: [
        { path: 'content/matter/stone/rock.yml', text: 'the rock' },
        { path: 'content/matter/water.yaml', text: 'the water' },
      ],
      faults: [],
    });
    expect(recipesSharedBy([{ path: 'world.yaml', text: SMALL }], top)).toEqual({ files: [], faults: [] });
  });

  test('are read once, however often a world comes to them', () => {
    const { files } = recipesSharedBy(own('content/matter', 'content/matter/stone'), top);
    expect(files.map(({ path }) => path)).toEqual([
      'content/matter/stone/rock.yml',
      'content/matter/water.yaml',
    ]);
    // A world that lies in such a folder itself holds that already.
    const inside = [{ path: join(top, 'content/matter/water.yaml'), text: sharing('content/matter') }];
    expect(recipesSharedBy(inside, top).files.map(({ path }) => path)).toEqual([
      'content/matter/stone/rock.yml',
    ]);
  });

  test('are refused in plain words where they are not there, or hold no recipes', () => {
    const { files, faults } = recipesSharedBy(own('content/mater', 'content/empty', 'content/matter'), top);
    expect(files).toHaveLength(2);
    const path = join(top, 'world/world.yaml');
    const line = 1 + SMALL.slice(0, SMALL.indexOf(RELEASE) + RELEASE.length).split('\n').length - 1;
    expect(faults).toEqual([
      {
        path,
        line,
        said: 'The folder "content/empty" holds no recipes. They lie in files that end in ".yaml".',
      },
      {
        path,
        line,
        said: 'There is no folder "content/mater" in the repository. Give the way to it from the top, as in content/matter, or take it out.',
      },
    ]);
  });

  test('stay out of the release that the pages hold', () => {
    const { world } = readWorld([{ path: 'world.yaml', text: sharing('content/matter') }]);
    expect(world).toEqual(readWorld([{ path: 'world.yaml', text: SMALL }]).world);
    expect(foldersSharedBy(own('content/matter')).map(({ folder }) => folder)).toEqual(['content/matter']);
  });
});

describe('a command that reads a world', () => {
  const asked = (name: string, text: string) => {
    const folder = join(top, name);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'world.yaml'), text);
    return { folder, answer: worldAsked('check', [folder]) };
  };

  test('reads what it shares beside its own, and a thing can be made of that', async () => {
    const ofMarble = sharing('tests/cook/shared').replace(
      'look: land\n    material: rock',
      'look: land\n    material: marble',
    );
    const { answer } = asked('marble', ofMarble);
    if ('fault' in answer) throw new Error(answer.fault);
    const { directory } = await cooked(answer.world);
    const [solid] = await entriesAt(directory, { holds: 'material', part: 'marble' });
    expect(solid?.steps.map(({ specimen }) => specimen)).toEqual(['block:shared/marble']);
  });

  test('says of a folder that is not there where it is named, and nothing else', () => {
    // Without the folder there is no marble either, and to say so would send the author to the wrong place.
    const ofMarble = sharing('no/such/folder').replace(
      'look: land\n    material: rock',
      'look: land\n    material: marble',
    );
    const { folder, answer } = asked('nowhere', ofMarble);
    const line = 1 + ofMarble.slice(0, ofMarble.indexOf('with:')).split('\n').length - 1;
    expect(answer).toEqual({
      fault: [
        'One thing is wrong in the recipes. Nothing can be cooked until it is mended.',
        '',
        `${folder}/world.yaml:${line}`,
        '  There is no folder "no/such/folder" in the repository. Give the way to it from the top, as in content/matter, or take it out.',
      ].join('\n'),
    });
  });

  test('names a file that is shared by its way from the top, where something is wrong with it', () => {
    // The world has a marble of its own, so that there are two.
    const twice = `${sharing('tests/cook/shared')}
---
material: marble
names: [{ name: Marble, language: en }]
states: [{ state: solid }]
evidence: [{ source: block:small/made-up, sure: made up }]
`;
    const { answer } = asked('twice', twice);
    expect('fault' in answer && answer.fault).toMatch(
      /\ntests\/cook\/shared\/marble\.yaml:\d+\n {2}There is a material "marble" already, in .+world\.yaml:\d+\./,
    );
  });
});
