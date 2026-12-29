import type { Building } from '../../contract/buildings.ts';
import { type Ground, type GroundShape, type Heights, heightAt } from '../../contract/ground.ts';
import { readRecords } from '../../contract/json.ts';
import type { Id } from '../../contract/names.ts';
import { readRecipes } from '../../contract/recipes.ts';
import type { RecipeFile } from '../../contract/world.ts';
import { needsOnMap } from '../ground/cover.ts';
import { countedIn, highestOn } from '../outside/outside.ts';

/* Recipes as plain data, for a pack that brings some of its own in the place of those that a world tells. */

/** A recipe as its file gives it. */
export type Told = Readonly<Record<string, unknown>>;

/**
 * What a recipe is about, in words. Two recipes about one thing cannot stand in one world, but a ground is told in as many
 * as it takes. Nothing else that is a part can be in a pack.
 */
export function subjectOf(recipe: Told): string {
  const [[sort, value] = ['nothing', '']] = Object.entries(recipe);
  if (sort === 'more ground') return groundOf(value as Id);
  if (sort !== 'part') return `the ${sort} "${value}"`;
  const { of, name = '' } = recipe;
  return value === 'ground' ? groundOf(of as Id) : `the part "${name}" of "${of}", which is a ${value}`;
}

/** A word without which no file tells of the same as a recipe. */
function wordOf(recipe: Told): string {
  return `${recipe.part === undefined ? Object.values(recipe)[0] : recipe.of}`;
}

export function groundOf(of: Id): string {
  return `the ground of "${of}"`;
}

/** The recipes in a file. What is wrong with one is told by whoever reads the world. */
export function recipesOf({ path, text }: RecipeFile): Told[] {
  const { recipes } = path.endsWith('.json') ? readRecords(text) : readRecipes(text);
  return recipes.map(({ given }) => (given ?? {}) as Told);
}

/**
 * The files of a world, with others in the place of all the recipes that are about the same as any in those. A thing keeps
 * what only the world tells of it, for the world may have learned to tell more since the others were written.
 */
export function withOthers(files: readonly RecipeFile[], others: readonly RecipeFile[]): RecipeFile[] {
  // The others may hold a whole city, so no more than its subjects are kept of what was taken apart.
  const about = others.map((file) => {
    return recipesOf(file).map((recipe) => ({ subject: subjectOf(recipe), word: wordOf(recipe) }));
  });
  const subjects = new Set(about.flat().map(({ subject }) => subject));
  const words = [...new Set(about.flat().map(({ word }) => word))];
  const things = new Map<string, Told>();
  const kept = files.flatMap((file): RecipeFile[] => {
    // To take apart a file takes time, and most of them never speak of any of these.
    if (!words.some((word) => file.text.includes(word))) return [file];
    const recipes = recipesOf(file);
    const left = recipes.filter((recipe) => !subjects.has(subjectOf(recipe)));
    if (left.length === recipes.length) return [file];
    for (const recipe of recipes) if (recipe.thing !== undefined) things.set(subjectOf(recipe), recipe);
    return left.length === 0 ? [] : [fileOf(file.path, left)];
  });
  const filled = others.map((file, at) => {
    if (!about[at]?.some(({ subject }) => things.has(subject))) return file;
    const recipes = recipesOf(file).map((recipe) => ({ ...things.get(subjectOf(recipe)), ...recipe }));
    return fileOf(file.path, recipes);
  });
  return [...kept, ...filled];
}

/**
 * The recipe of a ground with all of it raised or lowered, so that its middle lies as high as its thing stands in a world.
 * So whoever moves the thing need not think of a sample of its ground.
 */
export function laidUnder(thing: Id, ground: Told, files: readonly RecipeFile[]): Told {
  const { heights, bridges } = ground as { heights?: Heights; bridges?: unknown };
  const place = files
    .filter(({ text }) => text.includes('thing') && text.includes(thing))
    .flatMap(recipesOf)
    .find((recipe) => recipe.thing === thing)?.place as { height?: number } | undefined;
  // What is wrong with its heights is told by whoever reads it.
  if (!place || !Array.isArray(heights?.rows)) return ground;
  const { apart, rows } = heights as Heights;
  const up = (place.height ?? 0) - heightAt({ apart, rows }, [0, 0]);
  return {
    ...ground,
    heights: { apart, rows: rows.map((row) => row.map((high) => high + up)) },
    // A bridge is told by heights over the ball as well, and has to stay over its ground.
    ...(Array.isArray(bridges) && { bridges: bridges.map((bridge) => raised(bridge, up)) }),
  };
}

function raised(bridge: Told, up: number): Told {
  const along = listIn(bridge.along).map((place) => {
    const highs = ['height', 'tower', 'arch'].flatMap((field) => {
      const high = place[field];
      return typeof high === 'number' ? [[field, high + up]] : [];
    });
    return { ...place, ...Object.fromEntries(highs) };
  });
  return { ...bridge, along };
}

/** Writes recipes into a file. What is JSON can be read as YAML as well. */
export function fileOf(path: string, recipes: readonly Told[]): RecipeFile {
  if (path.endsWith('.json')) return { path, text: JSON.stringify(recipes) };
  return { path, text: recipes.map((recipe) => JSON.stringify(recipe)).join('\n---\n') };
}

/**
 * The recipe of a ground, with no more of it than the wide pictures are made from: its heights, the shapes that its map
 * shows, and of all its buildings the highest. So each style says how many there were. It keeps the evidence for all of it,
 * because the pages are made from the same sources. `told` are the recipes that it was read from, in the order of their files.
 */
export function thinned(ground: Ground, told: readonly Told[]): Told {
  // The recipe of the ground itself was read before those that add to it, wherever its file lies.
  const read = told.toSorted((one, other) => Number('more ground' in one) - Number('more ground' in other));
  const [own = {}] = read;
  const layers = ground.layers.map((layer, at) => {
    const isNeeded = needsOnMap(ground, layer);
    const shapes = read.flatMap((recipe) => {
      return listIn(recipe.layers).flatMap(({ name, shapes }) => (name === layer.name ? listIn(shapes) : []));
    });
    const needed = shapes.filter((_, place) => isNeeded(layer.shapes[place] as GroundShape));
    // A layer without a shape is refused, so one of them stays even where the map shows none.
    return { ...listIn(own.layers)[at], shapes: needed.length > 0 ? needed : shapes.slice(0, 1) };
  });
  const buildings = highestIn(
    ground,
    read.flatMap(({ buildings }) => listIn(buildings)),
  );
  const counts = countedIn(ground);
  const styles = read
    .flatMap(({ styles }) => listIn(styles))
    .map((style) => ({ ...style, many: counts.get(`${style.name}`) ?? 0 }));
  const { crowds: _, bridges: __, ...rest } = own;
  const evidence = read.flatMap(({ evidence }) => listIn(evidence));
  return { ...rest, layers, ...(styles.length > 0 && { styles }), buildings, evidence };
}

/**
 * The highest building of a ground, as its recipe tells it. Where a further recipe has cleared others away, its place among
 * those that stand is not its place among those that were told. So it is known by its shape.
 */
function highestIn(ground: Ground, told: readonly Told[]): readonly Told[] {
  const { at } = highestOn(ground);
  if (at === undefined) return [];
  const { style, outline, height, from, roofHeight, roofTop } = ground.buildings[at] as Building;
  const shape = JSON.stringify([style, height, from, roofHeight, roofTop]);
  const corners = JSON.stringify(outline);
  const its = told.find((one) => {
    if (JSON.stringify([one.style, one.height, one.from, one['roof height'], one['roof top']]) !== shape)
      return false;
    return one.outline === undefined || JSON.stringify(one.outline) === corners;
  });
  if (its) return [its];
  throw new Error(`None of the recipes of ${groundOf(ground.of)} tells of its highest building.`);
}

function listIn(field: unknown): readonly Told[] {
  return Array.isArray(field) ? field : [];
}
