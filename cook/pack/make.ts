import type { Source } from '../../contract/evidence.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Id } from '../../contract/names.ts';
import type { RecipeFile, World } from '../../contract/world.ts';
import type { Memory } from '../work/record.ts';
import { type PagesOfGround, pagesOfGround } from './key.ts';
import type { Pack } from './pack.ts';
import { groundOf, recipesOf, subjectOf, type Told, thinned } from './recipes.ts';

/** All that a pack is written from, but for its key. */
export interface Packed extends Omit<Pack, 'key' | 'pages'> {
  readonly files: PagesOfGround['files'];
  /** Whose work it is made from. */
  readonly sources: readonly Source[];
}

/**
 * Cooks all that stands on the ground of a thing, and thins its recipe. The world was read from `files`. What any of the
 * others in `brought` tells goes into the pack too: such as the place of a thing that lies in one of the walls.
 */
export async function packOf(
  world: World,
  of: Id,
  brought: readonly RecipeFile[],
  memory: Memory,
): Promise<Packed> {
  const told = brought.flatMap(recipesOf);
  const isOfGround = (recipe: Told) => subjectOf(recipe) === groundOf(of);
  const others = told.filter((recipe) => !isOfGround(recipe));
  const ground = world.parts.find((part) => part.kind === 'ground' && part.of === of) as Ground;
  const { files, ...lives } = await pagesOfGround(world, of, memory);
  const recipes = [thinned(ground, told.filter(isOfGround)), ...others];
  return { of, recipes, lives, files, sources: sourcesOf(world, ground) };
}

/** Where the ground of a thing is known from, and the thing itself. */
function sourcesOf({ sources, things }: World, { of, evidence }: Ground): Source[] {
  const lines = [...evidence, ...things.flatMap((thing) => (thing.id === of ? thing.evidence : []))];
  const named = new Set(lines.map(({ source }) => source));
  return sources.filter(({ id }) => named.has(id));
}

/** What a pack says of itself to whoever finds it. `licence` are the terms on which it is offered. */
export function readmeOf({ of, lives, sources }: Packed, licence: string): string {
  const owed = sources.map(({ title, by, link, licence, credit }) => {
    return [
      title,
      ...(by === undefined ? [] : [`  Made by: ${by}`]),
      ...(link === undefined ? [] : [`  Found at: ${link}`]),
      `  Terms: ${licence}`,
      `  To be named as: ${credit}`,
    ].join('\n');
  });
  return `${[
    `A piece of ground, as the engine Omnia draws it: that of "${of}".`,
    `It holds the finished pages of all that stands and lies there, ${lives.list.pages.length} of them, and a light recipe of the ground. A program made both out of the works below. No part of the engine is in here, and no artwork.`,
    `Anybody may take and use this whole pack on these terms: ${licence}`,
    `Made from\n\n${owed.join('\n\n')}`,
  ].join('\n\n')}\n`;
}
