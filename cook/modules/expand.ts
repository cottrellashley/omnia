import { sureness } from '../../contract/evidence.ts';
import { readRecords } from '../../contract/json.ts';
import { id } from '../../contract/names.ts';
import { read } from '../../contract/reading.ts';
import type { RecipeFile } from '../../contract/world.ts';
import { installed } from './installed.ts';
import { fields, items, keyOf, words } from './kind.ts';

/** Only the installed, reviewed implementations may run. No paths, scripts or network requests come from a module. */
export class ModuleFault extends Error {}

/** Retain the namespace until the shared folders have been joined. It is never sent to the viewer. */
export interface Expanded extends RecipeFile {
  readonly namespace?: string;
}

function unique(seen: Set<string>, key: string) {
  if (seen.has(key)) throw new Error(`Duplicate key "${key}".`);
  seen.add(key);
}

function manifest(text: string) {
  // Use the contract's JSON walk: JSON.parse alone silently takes the last of two identical fields.
  const { recipes, faults } = readRecords(`[${text}]`);
  if (faults[0]) throw new Error(`Line ${faults[0].line}. ${faults[0].said}`);
  if (recipes.length !== 1) throw new Error('Give one module per file.');
  return recipes[0]?.given;
}

type Library = ReadonlyMap<string, unknown>;

/** Resolve only named assets in this release folder. Expanding one part cannot mutate a sibling's palette. */
export function expandedRecipes(files: readonly RecipeFile[]): Expanded[] {
  const assets = new Map<string, unknown>();
  const libraries = new Set<string>();
  const recipes: RecipeFile[] = [];
  for (const file of files) {
    if (!file.path.endsWith('.assets.json')) {
      recipes.push(file);
      continue;
    }
    try {
      const {
        assets: name,
        version,
        entries,
      } = fields(manifest(file.text), ['assets', 'version', 'entries']);
      const library = keyOf(name);
      unique(libraries, library);
      if (version !== 1) throw new Error('Expected asset library version 1.');
      if (!entries || typeof entries !== 'object' || Array.isArray(entries) || !Object.keys(entries).length)
        throw new Error('Give a non-empty dictionary of assets.');
      for (const [key, entry] of Object.entries(entries)) {
        assets.set(`${library}/${keyOf(key)}`, entry);
      }
    } catch (error) {
      throw new ModuleFault(`${file.path} — ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const result = recipes.map((file) => expanded(file, assets));
  distinctModules(result);
  return result;
}

function expand(text: string, assets: Library) {
  const file = fields(manifest(text), ['module', 'version', 'of', 'sources', 'parts']);
  if (file.version !== 1) throw new Error('Expected module version 1.');
  const namespace = keyOf(file.module);
  const of = read(id, file.of).value;
  if (!of) throw new Error('Name the parent with its full id in "of".');
  const root = of.slice(0, of.indexOf(':') + 1) + namespace;
  const sources = new Set<string>();
  const sourceId = (key: string) => `${root}/source/${key}`;
  const records: object[] = items(file.sources).map((entry) => {
    const { key, onPicture, ...rest } = fields(entry, [
      'key',
      'title',
      'by',
      'link',
      'licence',
      'credit',
      'onPicture',
    ]);
    const name = keyOf(key);
    unique(sources, name);
    return { source: sourceId(name), ...rest, ...(onPicture !== undefined && { 'on picture': onPicture }) };
  });
  const parts = new Set<string>();
  for (const piece of items(file.parts)) {
    const part = fields(piece, ['key', 'use', 'evidence', 'data']);
    const key = keyOf(part.key);
    unique(parts, key);
    try {
      const use = words(part.use);
      const kind = Object.hasOwn(installed, use) ? installed[use] : undefined;
      if (!kind) throw new Error(`Unknown kind "${use}". Installed: ${Object.keys(installed).join(', ')}.`);
      const proof = fields(part.evidence, [...sources]);
      const evidence = Object.keys(proof)
        .sort()
        .map((name) => {
          const sure = read(sureness, proof[name]).value;
          if (!sure) throw new Error(`Unknown degree of certainty for "${name}".`);
          return { source: sourceId(name), sure };
        });
      if (!evidence.length) throw new Error('Name at least one source in evidence.');
      const made = kind({
        asset(name) {
          if (!assets.has(name))
            throw new Error(`Unknown asset "${name}". Use library/key from the same folder tree.`);
          return structuredClone(assets.get(name));
        },
        of,
        id: (local) => `${root}/${key}/${keyOf(local)}`,
        evidence,
        data: part.data,
      });
      if (!made.length) throw new Error('This part gave no recipes.');
      for (const record of made) records.push(record);
    } catch (error) {
      throw new Error(`Part "${key}". ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (!parts.size) throw new Error('Give at least one part.');
  return { namespace, text: JSON.stringify(records) };
}

export function expanded(file: RecipeFile, assets: Library = new Map()): Expanded {
  if (!file.path.endsWith('.module.json')) return file;
  try {
    return { path: file.path, ...expand(file.text, assets) };
  } catch (error) {
    throw new ModuleFault(`${file.path} — ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function distinctModules(files: readonly Expanded[]) {
  const paths = new Map<string, string>();
  for (const { namespace, path } of files) {
    if (!namespace) continue;
    const other = paths.get(namespace);
    if (other) throw new ModuleFault(`Module "${namespace}" is given in both ${other} and ${path}.`);
    paths.set(namespace, path);
  }
}
