import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { DrawnSheet } from '../../contract/pictures.ts';
import { fold } from '../../cook/command/fold.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { drawSheets, FACES_WHOLE, type MadeUpGround, ownFolder, pictureRecipe } from '../sheets.ts';
import { cooked } from './cooked.ts';

/* `npm run fold`: the drawn sheets of a world become light enough to lie beside their recipes in the repository. */

const ground: MadeUpGround = ([x, y, z]) => {
  return {
    colour: [90 + 60 * x, 90 + 60 * y, 90 + 60 * z],
    shore: 1,
    river: 1,
    road: 1,
    lean: [x / 9, y / 9],
    dated: [128 + 100 * z, 128, 140, 0],
  };
};
const MAP = { of: 'block:small/globe', source: 'block:small/made-up', detail: 1e4 };

/** A world in a folder, with a map whose recipe is written in one way or another. */
function worldIn(write: (folder: string, sheets: readonly DrawnSheet[]) => void) {
  const folder = ownFolder();
  copyFileSync(new URL('./small/world.yaml', import.meta.url), join(folder, 'world.yaml'));
  write(folder, drawSheets(folder, ground, FACES_WHOLE));
  return folder;
}

async function pagesOf(folder: string) {
  const asked = worldAsked('cook', [folder]);
  if ('fault' in asked) throw new Error(asked.fault);
  const { record } = await cooked(asked.world);
  return record.makings.filter(({ sort }) => sort === 'picture').flatMap(({ pages }) => pages);
}

const inJson = (folder: string, sheets: readonly DrawnSheet[]) => {
  const { path, text } = pictureRecipe(folder, MAP, sheets);
  writeFileSync(path, text);
};
const inYaml = (between: string, round: readonly [string, string]) => {
  return (folder: string, sheets: readonly DrawnSheet[]) => {
    const lines = sheets.map(({ colourHash, groundHash, colour, ground, times, timesHash, ...tiles }) => {
      const drawn = { colour, 'colour hash': colourHash, ground, 'ground hash': groundHash };
      const fields = { ...tiles, ...drawn, times, 'times hash': timesHash };
      const said = Object.entries(fields).map(([name, value]) => `${name}: ${value}`);
      return `    - ${round[0]}${said.join(between)}${round[1]}\n`;
    });
    const head = `part: map on a globe\nname: from above\nof: ${MAP.of}\ndetail: ${MAP.detail}\n`;
    const evidence = `evidence: [{ source: ${MAP.source}, sure: made up }]\n`;
    writeFileSync(
      join(folder, 'map.yaml'),
      `# A map.\n${head}picture:\n  sheets:\n${lines.join('')}${evidence}`,
    );
  };
};

test.each([
  ['in JSON', 'from-above.json', inJson],
  ['in YAML, a sheet on a line', 'map.yaml', inYaml(', ', ['{ ', ' }'])],
  ['in YAML, a field on a line', 'map.yaml', inYaml('\n      ', ['', ''])],
])('a recipe %s names the folded files, and its pages stay the same', async (_, recipe, write) => {
  const folder = worldIn(write);
  const before = await pagesOf(folder);
  const said: string[] = [];
  expect(await fold([folder], (line) => said.push(line))).toBe(true);
  expect(said).toHaveLength(1);
  expect(said[0]).toMatch(/^6 sheets folded, into [\d.]+ KB\.$/);
  const text = readFileSync(join(folder, recipe), 'utf8');
  expect(text).not.toContain('.png');
  expect(text.match(/0-\d-0-0\.folded/g)).toHaveLength(6);
  expect(text.match(/0-\d-0-0-times\.folded/g)).toHaveLength(6);
  expect(await pagesOf(folder)).toEqual(before);
  // There is nothing left to do.
  expect(await fold([folder], (line) => said.push(line))).toBe(true);
  expect(said[1]).toBe('0 sheets folded, into 0 bytes.');
  expect(readFileSync(join(folder, recipe), 'utf8')).toBe(text);
});

test('what changes with the date is folded alone where the ground beside it is folded already', async () => {
  const folder = worldIn(inYaml(', ', ['{ ', ' }']));
  const recipe = join(folder, 'map.yaml');
  expect(await fold([folder], () => {})).toBe(true);
  const [text, before] = [readFileSync(recipe, 'utf8'), await pagesOf(folder)];
  const [first] = drawSheets(folder, (way) => ({ ...ground(way), dated: [255, 128, 128, 0] }), FACES_WHOLE);
  const { times, timesHash } = first as Required<DrawnSheet>;
  const named = /times: 0-0-0-0-times\.folded, times hash: \w+/;
  expect(text).toMatch(named);
  const drawnAgain = text.replace(named, `times: ${times}, times hash: ${timesHash}`);
  writeFileSync(recipe, drawnAgain);
  const said: string[] = [];
  expect(await fold([folder], (line) => said.push(line))).toBe(true);
  expect(said[0]).toMatch(/^1 sheet folded, into /);
  // Nothing in the recipe is another, but the hash of that one file.
  const hash = /(0-0-0-0-times\.folded, times hash: )\w+/;
  const after = readFileSync(recipe, 'utf8');
  expect(after).not.toBe(text);
  expect(after.replace(hash, '$1')).toBe(text.replace(hash, '$1'));
  const pages = await pagesOf(folder);
  expect(pages.filter((page) => !before.includes(page))).toHaveLength(1);
});

test('nothing is changed where a drawn file is missing', async () => {
  const folder = worldIn((folder, sheets) => {
    inJson(folder, [{ ...(sheets[0] as DrawnSheet), colour: 'nowhere.png' }, ...sheets.slice(1)]);
  });
  const before = readFileSync(join(folder, 'from-above.json'), 'utf8');
  const said: string[] = [];
  expect(await fold([folder], (line) => said.push(line))).toBe(false);
  expect(said[0]).toContain('Nothing was folded. There is no file "');
  expect(readFileSync(join(folder, 'from-above.json'), 'utf8')).toBe(before);
});
