import { dirname, join, relative } from 'node:path';
import type { DrawnSheet } from '../../contract/pictures.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../cannot.ts';
import type { SheetToFold } from '../map/pictures.ts';
import type { PageFile } from '../page.ts';
import { writeWhole } from '../shelf.ts';
import { bytesInWords } from '../words.ts';
import { gatherCrew } from '../work/crew.ts';
import type { Say } from './cook.ts';
import { recipesIn, worldAsked } from './recipes.ts';
import { counted } from './summary.ts';

/**
 * Folds every sheet that the recipes of a world give as two drawn files, each into one file beside them, and has the
 * recipes name that one from then on. The drawn files stay where they are. It answers whether all went well.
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
  for (const [at, { sheet }] of sheets.entries()) {
    const { name, file } = folded[at] as PageFile;
    const path = sheet.colour.replace(/(?:-colour)?\.png$/, '.folded');
    const naming = recipes.flatMap((recipe) => {
      const text = renamed(recipe, sheet, path, name);
      return text === undefined ? [] : [{ recipe, text }];
    });
    if (naming.length === 0) {
      say(`The sheet with "${sheet.colour}" was not folded. Its recipe has to give "colour", "colour hash",`);
      say('"ground" and "ground hash" one after another, with nothing between them.');
      return false;
    }
    for (const { recipe, text } of naming) Object.assign(recipe, { text, isChanged: true });
    writeWhole(path, file);
  }
  for (const { path, text, isChanged } of recipes) if (isChanged) writeWhole(path, text);
  const bytes = folded.reduce((sum, { file }) => sum + file.length, 0);
  say(`${counted(sheets.length, 'sheet')} folded, into ${bytesInWords(bytes)}.`);
  return true;
}

async function allFolded(sheets: readonly SheetToFold[], say: Say): Promise<readonly PageFile[] | undefined> {
  const crew = gatherCrew();
  try {
    const done = await Promise.all(sheets.map((sheet) => crew.work('fold a sheet', sheet)));
    return done.flatMap(({ files }) => files);
  } catch (error) {
    if (!(error instanceof CannotCook)) throw error;
    say(`Nothing was folded. ${error.message}`);
    return undefined;
  } finally {
    await crew.dismiss();
  }
}

function drawnSheetsOf({ parts }: World): readonly SheetToFold[] {
  return parts.flatMap((part) => {
    if (part.kind !== 'map on a globe') return [];
    return (part.picture?.sheets ?? []).flatMap((sheet) => {
      if ('folded' in sheet) return [];
      return [{ of: part.of, part: part.name, sheet, ...(sheet.before && { isBefore: true as const }) }];
    });
  });
}

/** The text of a recipe that names the folded file in the place of the two drawn ones, or nothing if it names neither. */
function renamed(recipe: { path: string; text: string }, sheet: DrawnSheet, path: string, hash: string) {
  const from = dirname(recipe.path);
  const own = (file: string) => relative(from, join(file)).replaceAll('\\', '/');
  const field = (name: string, value: string) => `"?${name}"?\\s*:\\s*"?${value.replaceAll('.', '\\.')}"?`;
  const four = [
    field('colour', own(sheet.colour)),
    field('colour hash', sheet.colourHash),
    field('ground', own(sheet.ground)),
    field('ground hash', sheet.groundHash),
  ];
  // They stand one after another, in whatever order.
  const one = `(?:${four.join('|')})`;
  const found = new RegExp(`${one}(?:(\\s*,\\s*|\\s+)${one}){3}`).exec(recipe.text);
  if (!found) return undefined;
  const quote = recipe.path.endsWith('.json') ? '"' : '';
  const written = (name: string, value: string) => `${quote}${name}${quote}: ${quote}${value}${quote}`;
  const two = [written('folded', own(path)), written('folded hash', hash)].join(found[1]);
  return recipe.text.slice(0, found.index) + two + recipe.text.slice(found.index + found[0].length);
}
