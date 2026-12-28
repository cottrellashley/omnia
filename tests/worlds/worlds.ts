import { readdirSync, readFileSync } from 'node:fs';
import { type RecipeFile, readWorld, type World } from '../../contract/world.ts';

/** The two tiny worlds. Every test that knows a world runs in both of them. */
export const WORLDS = ['one', 'two'] as const;
export type TinyWorld = (typeof WORLDS)[number];

export function filesOf(world: TinyWorld): RecipeFile[] {
  const folder = new URL(`./${world}/`, import.meta.url);
  return readdirSync(folder)
    .sort()
    .map((path) => ({ path, text: readFileSync(new URL(path, folder), 'utf8') }));
}

export function tinyWorld(name: TinyWorld): World {
  return worldIn(filesOf(name));
}

/** The world that some recipes describe, which have to be sound. */
export function worldIn(files: readonly RecipeFile[]): World {
  const { world, faults } = readWorld(files);
  if (world) return world;
  throw new Error(faults.map(({ path, line, said }) => `${path}:${line} ${said}`).join('\n'));
}
