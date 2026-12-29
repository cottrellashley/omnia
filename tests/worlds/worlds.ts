import { readdirSync, readFileSync } from 'node:fs';
import type { Id } from '../../contract/names.ts';
import type { Orbit } from '../../contract/places.ts';
import { type RecipeFile, readWorld, type World } from '../../contract/world.ts';
import { recipesSharedBy } from '../../cook/command/recipes.ts';

/** The two tiny worlds. Every test that knows a world runs in both of them. */
export const WORLDS = ['one', 'two'] as const;
export type TinyWorld = (typeof WORLDS)[number];

/**
 * Small worlds with samples of matter in them: lumps that float in space, a place on a ground, a street, and a young universe
 * full of light. The samples are those of the block itself.
 */
export type WorldOfMatter = 'matter' | 'wall' | 'street' | 'young';

/** The files of a small world, and after them those in the folders that it shares with other worlds. */
export function filesOf(world: TinyWorld | WorldOfMatter): RecipeFile[] {
  const folder = new URL(`./${world}/`, import.meta.url);
  const own = readdirSync(folder)
    .sort()
    .map((path) => ({ path, text: readFileSync(new URL(path, folder), 'utf8') }));
  const { files, faults } = recipesSharedBy(own);
  if (faults.length > 0) throw new Error(faults.map(({ said }) => said).join('\n'));
  return [...own, ...files];
}

export function tinyWorld(name: TinyWorld): World {
  return worldIn(filesOf(name));
}

/** The first of them, with rules for the ground of its planet wherever nobody has described any. */
export function worldWithMadeGround(...more: readonly RecipeFile[]): World {
  const text = readFileSync(new URL('./made/typical.yaml', import.meta.url), 'utf8');
  return worldIn([...filesOf('one'), { path: 'typical.yaml', text }, ...more]);
}

export function worldOfMatter(name: WorldOfMatter): World {
  return worldIn(filesOf(name));
}

/** The same world with a thing that says how far it reaches, as a town does. A picture so close to it is about it. */
export function withReach(world: World, id: Id, metres: number): World {
  const things = world.things.map((thing) => {
    return thing.id === id ? { ...thing, reach: { sizes: [{ metres }] } } : thing;
  });
  return { ...world, things };
}

/** A file with a record for each material that a small world names, as plain as they can be. */
export function materialsOf(source: Id, ...names: readonly string[]): RecipeFile {
  const records = names.map((name) => {
    return `
material: ${name}
names: [{ name: ${name}, language: en }]
states: [{ state: plain }]
evidence: [{ source: ${source}, sure: made up }]
`;
  });
  return { path: 'materials.yaml', text: records.join('---') };
}

/** An orbit that leans as another does, and is always so large. One round takes a month. */
export function alwaysAt(radius: number, { zero, lean }: Orbit): Orbit {
  return { radius, period: { days: 30, nanoseconds: 0 }, zero, ...(lean && { lean }) };
}

/** The world that some recipes describe, which have to be sound. */
export function worldIn(files: readonly RecipeFile[]): World {
  const { world, faults } = readWorld(files);
  if (world) return world;
  throw new Error(faults.map(({ path, line, said }) => `${path}:${line} ${said}`).join('\n'));
}
