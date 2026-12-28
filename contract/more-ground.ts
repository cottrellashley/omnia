import { type Building, building, withStyles } from './buildings.ts';
import type { Held } from './fit/records.ts';
import { type Ground, type GroundLayer, groundShape, inMetres, withinReach } from './ground.ts';
import { type Id, id } from './names.ts';
import type { Part } from './parts.ts';
import { andThen, eachNamed, inside, list, name, optional, type Reader, record, say } from './reading.ts';
import type { Terms } from './release.ts';

/*
 * More of a piece of ground, in a recipe of its own.
 *
 * The ground of a whole city is too much for one file. So further recipes may add to it: shapes to the layers that it
 * names, and buildings in the styles that it gives. All else is told once, in the recipe of the ground itself. Once the
 * recipes have been read, the ground is whole, and nothing says any more which of them a building came from.
 */
export interface MoreGround {
  /** The thing whose ground this adds to. */
  readonly of: Id;
  readonly layers: readonly MoreOfLayer[];
  readonly buildings: readonly Building[];
}

/** Further shapes of a layer that the ground describes. */
export type MoreOfLayer = Pick<GroundLayer, 'name' | 'shapes'>;

/** `groundOf` finds the ground of a thing, for only that says which layers and styles there are, and how far it reaches. */
export function moreGround(terms: Terms, groundOf: (thing: Id) => Ground | undefined): Reader<MoreGround> {
  const fields = record<MoreGround>({
    of: { field: 'more ground', reader: id },
    layers: optional(eachNamed(record<MoreOfLayer>({ name, shapes: list(groundShape(terms)) }), 0), []),
    buildings: optional(list(building(terms), 0), []),
  });
  return andThen(fields, (more, given) => {
    const ground = groundOf(more.of);
    if (!ground) {
      return say(
        inside(given, 'more ground'),
        `"${more.of}" has no ground that this could add to. Name a thing that has one, or give it a part of the kind "ground".`,
      );
    }
    const strange = more.layers.findIndex(({ name }) => !ground.layers.some((layer) => layer.name === name));
    if (strange >= 0) {
      say(
        inside(given, 'layers', strange, 'name'),
        `This ground has no layer "${more.layers[strange]?.name}". Correct the name, or add it to the "layers" of the ground, with its look.`,
      );
    }
    withStyles(more.buildings, ground.styles, given);
    inMetres(ground.detail, more, given);
    withinReach(ground.across, more, given);
    return more;
  });
}

/** Adds to each piece of ground what further recipes tell of it, in the order in which they were given. */
export function withMore(
  parts: readonly Held<Part>[],
  more: readonly Held<MoreGround>[],
): readonly Held<Part>[] {
  if (more.length === 0) return parts;
  const byThing = Map.groupBy(more, ({ value }) => value.of);
  return parts.map((held) => {
    const its = isGround(held) ? byThing.get(held.value.of) : undefined;
    return its ? wholeOf(held as Held<Ground>, its) : held;
  });
}

function isGround(held: Held<Part>): held is Held<Ground> {
  return held.value.kind === 'ground';
}

function wholeOf(ground: Held<Ground>, more: readonly Held<MoreGround>[]): Held<Ground> {
  const told: readonly Held<Ground | MoreGround>[] = [ground, ...more];
  const placeIn = ({ layers }: Ground | MoreGround, name: string) => {
    return layers.findIndex((layer) => layer.name === name);
  };
  const shapesIn = (value: Ground | MoreGround, name: string) =>
    value.layers[placeIn(value, name)]?.shapes ?? [];
  const layers = ground.value.layers.map((layer) => {
    return { ...layer, shapes: told.flatMap(({ value }) => shapesIn(value, layer.name)) };
  });
  return {
    value: { ...ground.value, layers, buildings: told.flatMap(({ value }) => value.buildings) },
    given: ground.given,
    // What is wrong is told in the file that says it, and at its place there.
    wrong(path, said) {
      const [field, at, inner, place] = path;
      if (field === 'buildings' && typeof at === 'number') {
        const { held, own } = whose(told, ({ buildings }) => buildings.length, at);
        return held.wrong([field, own, ...path.slice(2)], said);
      }
      const layer = field === 'layers' && typeof at === 'number' ? layers[at]?.name : undefined;
      if (layer !== undefined && inner === 'shapes' && typeof place === 'number') {
        const { held, own } = whose(told, (value) => shapesIn(value, layer).length, place);
        return held.wrong([field as string, placeIn(held.value, layer), inner, own, ...path.slice(4)], said);
      }
      return ground.wrong(path, said);
    },
  };
}

/** Which recipe an entry of a whole list stands in, and at which place there. */
function whose<Value>(
  told: readonly Held<Value>[],
  countIn: (value: Value) => number,
  at: number,
): { readonly held: Held<Value>; readonly own: number } {
  let before = 0;
  for (const held of told) {
    const count = countIn(held.value);
    if (at < before + count) return { held, own: at - before };
    before += count;
  }
  throw new Error(`The recipes of this ground hold ${before} entries, and number ${at + 1} was asked for.`);
}
