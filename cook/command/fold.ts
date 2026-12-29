import { dirname, relative } from 'node:path';
import type { PictureSheet } from '../../contract/pictures.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../cannot.ts';
import { type FoldedNow, hasDrawn, type SheetToCut } from '../map/pictures.ts';
import type { PageFile } from '../page.ts';
import { writeWhole } from '../shelf.ts';
import { bytesInWords } from '../words.ts';
import { gatherCrew } from '../work/crew.ts';
import type { Say } from './cook.ts';
import { recipesIn, worldAsked } from './recipes.ts';
import { counted } from './summary.ts';

/**
 * Folds every sheet that the recipes of a world give as drawn files, and has the recipes name what comes of it from then
 * on: one file for the ground of a sheet, and one for what changes in it. The drawn files stay where they are. What is
 * folded already is left as it is. It answers whether all went well.
 */
export async function fold(given: readonly string[], say: Say): Promise<boolean> {
  const asked = worldAsked('fold', given);
  if ('fault' in asked) {
    say(asked.fault);
    return false;
  }
  const sheets = drawnSheetsOf(asked.world);
  const folded = await allFolded(sheets, say);
  if (!folded) return false;
  const recipes = recipesIn(asked.folder).map((recipe) => ({ ...recipe, isChanged: false }));
  let bytes = 0;
  for (const [at, { sheet }] of sheets.entries()) {
    const { gave, files } = folded[at] as (typeof folded)[number];
    for (const { was, now, hash } of changedFiles(sheet, gave)) {
      const naming = recipes.flatMap((recipe) => {
        const text = renamed(recipe, was, { ...now, value: ownPath(recipe.path, now.value) }, hash);
        return text === undefined ? [] : [{ recipe, text }];
      });
      if (naming.length === 0) {
        const fields = was.map(({ name }) => `"${name}"`);
        say(
          `The sheet with "${now.value.replace(/\.folded$/, '.png')}" was not folded. Its recipe has to give`,
        );
        say(
          `${fields.slice(0, -1).join(', ')} and ${fields.at(-1)} one after another, with nothing between them.`,
        );
        return false;
      }
      for (const { recipe, text } of naming) Object.assign(recipe, { text, isChanged: true });
      const { file } = files.find(({ name }) => name === hash.value) as PageFile;
      writeWhole(now.value, file);
      bytes += file.length;
    }
  }
  for (const { path, text, isChanged } of recipes) if (isChanged) writeWhole(path, text);
  say(`${counted(sheets.length, 'sheet')} folded, into ${bytesInWords(bytes)}.`);
  return true;
}

async function allFolded(sheets: readonly SheetToCut[], say: Say) {
  const crew = gatherCrew();
  try {
    return await Promise.all(sheets.map((sheet) => crew.work('fold a sheet', sheet)));
  } catch (error) {
    if (!(error instanceof CannotCook)) throw error;
    say(`Nothing was folded. ${error.message}`);
    return undefined;
  } finally {
    await crew.dismiss();
  }
}

function drawnSheetsOf({ parts }: World): readonly SheetToCut[] {
  return parts.flatMap((part) => {
    if (part.kind !== 'map on a globe') return [];
    const sheets = (part.picture?.sheets ?? []).filter(hasDrawn);
    return sheets.map((sheet) => {
      return { of: part.of, part: part.name, sheet, ...(sheet.before && { isBefore: true as const }) };
    });
  });
}

/** A field of a recipe. A file is named from where the recipes are read. */
interface Field {
  readonly name: string;
  readonly value: string;
}

/** What of a sheet is named in another way once it is folded: the fields that go, and the two that come in their place. */
function changedFiles(sheet: PictureSheet, { ground, times }: FoldedNow) {
  const changed: { was: readonly Field[]; now: Field; hash: Field }[] = [];
  if ('colour' in sheet && ground) {
    const was = [
      { name: 'colour', value: sheet.colour },
      { name: 'colour hash', value: sheet.colourHash },
      { name: 'ground', value: sheet.ground },
      { name: 'ground hash', value: sheet.groundHash },
    ];
    const now = { name: 'folded', value: sheet.colour.replace(/(?:-colour)?\.png$/, '.folded') };
    changed.push({ was, now, hash: { name: 'folded hash', value: ground } });
  }
  if (sheet.times && sheet.timesHash && times) {
    const was = [
      { name: 'times', value: sheet.times },
      { name: 'times hash', value: sheet.timesHash },
    ];
    const now = { name: 'times', value: sheet.times.replace(/\.png$/, '.folded') };
    changed.push({ was, now, hash: { name: 'times hash', value: times } });
  }
  return changed;
}

/** How a recipe names a file. */
function ownPath(recipe: string, file: string): string {
  return relative(dirname(recipe), file).replaceAll('\\', '/');
}

/** The text of a recipe that names two fields in the place of others, or nothing if those are not in it. */
function renamed(recipe: { path: string; text: string }, was: readonly Field[], now: Field, hash: Field) {
  const fields = was.map(({ name, value }) => {
    const said = value.endsWith('.png') ? ownPath(recipe.path, value) : value;
    return `"?${name}"?\\s*:\\s*"?${said.replaceAll('.', '\\.')}"?`;
  });
  // They stand one after another, in whatever order.
  const one = `(?:${fields.join('|')})`;
  const found = new RegExp(`${one}(?:(\\s*,\\s*|\\s+)${one}){${was.length - 1}}`).exec(recipe.text);
  if (!found) return undefined;
  const quote = recipe.path.endsWith('.json') ? '"' : '';
  const written = ({ name, value }: Field) => `${quote}${name}${quote}: ${quote}${value}${quote}`;
  const two = [written(now), written(hash)].join(found[1]);
  return recipe.text.slice(0, found.index) + two + recipe.text.slice(found.index + found[0].length);
}
