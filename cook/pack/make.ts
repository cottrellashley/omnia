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
 * The light recipe of the ground of a thing, and all that any of the others in `brought` tells: such as the place of a thing
 * that lies in one of the walls. The world was read from `brought`, which nobody needs any more after this.
 */
export function lightRecipes(world: World, of: Id, brought: readonly RecipeFile[]): readonly Told[] {
  const told = brought.flatMap(recipesOf);
  const isOfGround = (recipe: Told) => subjectOf(recipe) === groundOf(of);
  const others = told.filter((recipe) => !isOfGround(recipe));
  return [thinned(groundIn(world, of), told.filter(isOfGround)), ...others];
}

/**
 * Cooks all that stands on the ground of a thing, for a pack with these light recipes. It lets go of the world as soon as
 * it can, by `pagesOfGround`.
 */
export function packOf(world: World, of: Id, recipes: readonly Told[], memory: Memory): Promise<Packed> {
  const sources = sourcesOf(world, groundIn(world, of));
  return pagesOfGround(world, of, memory).then(({ files, ...lives }) => {
    return { of, recipes, lives, files, sources };
  });
}

function groundIn({ parts }: World, of: Id): Ground {
  return parts.find((part) => part.kind === 'ground' && part.of === of) as Ground;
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
