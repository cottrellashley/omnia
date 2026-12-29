import { type Id, id } from '../../contract/names.ts';
import {
  andThen,
  type Given,
  inside,
  optional,
  type Reader,
  read,
  record,
  say,
  text,
  words,
} from '../../contract/reading.ts';
import type { RecipeFile } from '../../contract/world.ts';
import { recipesOf, type Told } from './recipes.ts';

/**
 * Where the packs of a ground are to be had. It lies beside the recipes of that ground, in a file that ends in ".pack".
 *
 * A pack holds pages that were made earlier, and it is of use only where the cook of today would make the same ones. A
 * number for the form of a page would say so for as long as nobody forgets to raise it. So the cook makes the pages of a
 * small piece of ground instead, which holds one of nearly everything, and lays it where the real one lies. What comes of
 * that is the key of the pack that fits. A pack is asked for by its key, so one that does not fit is never even fetched.
 */
export interface Pointer {
  readonly of: Id;
  /** The address of the folder that the packs lie in. */
  readonly address: string;
  /** The key of the pack that was made last. Without it, nobody has made one yet. */
  readonly made: string | undefined;
  /** The terms on which anybody may take and use a pack. */
  readonly licence: string;
  /** The recipe of that small piece of ground. */
  readonly sample: Told;
}

const recipe: Reader<Told> = (given) => {
  const isRecord = given.value !== null && typeof given.value === 'object' && !Array.isArray(given.value);
  return isRecord ? (given.value as Told) : say(given, 'Give the recipe of a small piece of ground.');
};

const pointer: Reader<Pointer> = andThen(
  record<Pointer>({
    of: { field: 'packs of', reader: id },
    address: {
      field: 'lie at',
      reader: words('a web address that ends in "/", as in https://example.org/packs/', /^https:\/\/\S+\/$/),
    },
    made: {
      field: 'the one made last',
      reader: optional(words('the key of a pack, as in 0123456789abcdef', /^[\da-f]{16}$/)),
    },
    licence: text,
    sample: recipe,
  }),
  (pointer: Pointer, given: Given) => {
    const { part, of } = pointer.sample;
    if (part === 'ground' && of === pointer.of) return pointer;
    return say(
      inside(given, 'sample'),
      `This has to be a "part: ground" of "${pointer.of}", as the packs are.`,
    );
  },
);

/** Reads a file that points to packs, or says what is wrong with it. */
export function pointerIn(file: RecipeFile): Pointer | { readonly fault: string } {
  const [given, ...more] = recipesOf(file);
  if (given === undefined || more.length > 0) {
    return {
      fault: `${file.path} points to the packs of one ground. It has to hold one record, and it holds ${more.length + (given ? 1 : 0)}.`,
    };
  }
  const { value, faults } = read(pointer, given);
  if (value) return value;
  return { fault: `${file.path} is wrong. ${faults.map(({ said }) => said).join(' ')}` };
}
