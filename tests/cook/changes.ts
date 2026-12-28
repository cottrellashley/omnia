import { parseAllDocuments, stringify } from 'yaml';
import { type RecipeFile, readWorld, type World } from '../../contract/world.ts';
import type { Random } from './shapes.ts';

/** A world that differs from another in one place of one recipe, and in words what differs. */
export interface Change {
  readonly said: string;
  readonly world: World;
}

type Json = null | boolean | number | string | Json[] | { [field: string]: Json };
type Path = readonly (string | number)[];

/** What the recipes of a world describe: things, happenings, each kind of part, and so on. */
export function sortsOfRecipe(files: readonly RecipeFile[]): string[] {
  return [...new Set(recipesIn(files).map(sortOfRecipe))];
}

/** Which of the fields are changed, where several tests share them out: the first of 2, say, is { share: 0, of: 2 }. */
export interface ShareOfChanges {
  readonly share: number;
  readonly of: number;
}

/**
 * Everything that somebody can change in the recipes of one sort, once: each number and each word made another, each
 * field left out, a recipe taken away, and each list given one entry less, one more, and the other order. Which recipe
 * it is made in is left to chance. What the check of the recipes refuses is no change that can be cooked, and is passed
 * over.
 */
export function* everyChangeOf(
  files: readonly RecipeFile[],
  sort: string,
  random: Random,
  { share, of }: ShareOfChanges,
): Generator<Change> {
  const recipes = recipesIn(files);
  const ofSort = [...pathsIn(recipes)].filter(([recipe = 0]) => sortOfRecipe(at(recipes, [recipe])) === sort);
  const fields = [...Map.groupBy(ofSort, fieldOf)].filter((_, at) => at % of === share);
  for (const [field, paths] of fields) {
    const path = paths[random(0, paths.length)] as Path;
    const others = paths.map((path) => at(recipes, path));
    for (const [how, value] of changesOf(at(recipes, path), others, random)) {
      const changed = structuredClone(recipes);
      put(changed, path, value);
      const text = changed.map((recipe) => stringify(recipe)).join('---\n');
      const { world } = readWorld([{ path: 'changed.yaml', text }]);
      if (world) yield { said: `${field || 'the recipe'} ${how}, at ${path.join(' ')}`, world };
    }
  }
}

/** The same world without any one key of a layer that has more than one. */
export function withoutOneKey(world: World): Change[] {
  return world.parts.flatMap((part) => {
    if (part.kind !== 'map on a globe') return [];
    return part.layers.flatMap((layer, at) => {
      const places = layer.keys.length > 1 ? [...layer.keys.keys()] : [];
      return places.map((place): Change => {
        const layers = part.layers.with(at, { ...layer, keys: layer.keys.toSpliced(place, 1) });
        const parts = world.parts.map((other) => (other === part ? { ...part, layers } : other));
        return { said: `layer "${layer.name}" without its key ${place}`, world: { ...world, parts } };
      });
    });
  });
}

function recipesIn(files: readonly RecipeFile[]): Json[] {
  return files.flatMap(({ text }) => parseAllDocuments(text).map((recipe) => recipe.toJS() as Json));
}

/** The first field of a recipe says what it describes, and each kind of part has fields of its own. */
function sortOfRecipe(recipe: Json): string {
  const [[sort = '', kind] = []] = Object.entries(recipe as Record<string, Json>);
  return sort === 'part' ? String(kind) : sort;
}

/** The way to everything in some recipes, from the outside in. */
function* pathsIn(value: Json, path: Path = []): Generator<Path> {
  if (path.length > 0) yield path;
  if (typeof value !== 'object' || value === null) return;
  const entries = Array.isArray(value) ? [...value.entries()] : Object.entries(value);
  for (const [field, inside] of entries) yield* pathsIn(inside, [...path, field]);
}

/** What a way leads to, whichever recipe and whichever entry of a list that is. */
function fieldOf(path: Path): string {
  return path.filter((step) => typeof step === 'string').join(' ');
}

function at(value: Json, path: Path): Json {
  return path.reduce((held: Json, step) => (held as Record<string | number, Json>)[step] as Json, value);
}

/** Puts something else in a place, or nothing. */
function put(recipes: Json, path: Path, value: Json | undefined): void {
  const holder = at(recipes, path.slice(0, -1)) as Record<string | number, Json>;
  const last = path.at(-1) as string | number;
  if (value !== undefined) holder[last] = value;
  else if (Array.isArray(holder)) holder.splice(Number(last), 1);
  else delete holder[last];
}

/** What could stand in a place instead, each with words for how it differs. `others` stand in places like it. */
function* changesOf(
  value: Json,
  others: readonly Json[],
  random: Random,
): Generator<[string, Json | undefined]> {
  yield ['left out', undefined];
  if (typeof value === 'number') yield ['changed', random(0, 2) === 0 ? value + 1 : value * 1.5];
  if (typeof value === 'string') {
    const known = others.filter((other) => other !== value);
    yield ['changed', known[random(0, Math.max(1, known.length))] ?? `${value} x`];
    // A date is written in words as well, and another last digit makes another date.
    const last = value.replace(/\d(?=\D*$)/, (digit) => `${(Number(digit) + 1) % 10}`);
    if (last !== value) yield ['with another last digit', last];
  }
  if (!Array.isArray(value) || value.length === 0) return;
  const entry = random(0, value.length);
  yield ['with one entry twice', value.toSpliced(entry, 0, value[entry] as Json)];
  yield ['the other way round', value.toReversed()];
}
