import { type Bridge, bridge } from './bridges.ts';
import { type Building, building, withStyles } from './buildings.ts';
import { type Evidence, moreEvidenceFor } from './evidence.ts';
import type { Held } from './fit/records.ts';
import { type Ground, type GroundLayer, groundShape, inMetres, withinReach } from './ground.ts';
import { type GroundCrowd, group } from './ground-crowds.ts';
import { type Id, id } from './names.ts';
import type { Part } from './parts.ts';
import {
  andThen,
  eachNamed,
  type Given,
  inside,
  list,
  name,
  optional,
  type Reader,
  record,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';

/*
 * More of a piece of ground, in a recipe of its own.
 *
 * The ground of a whole city is too much for one file. So further recipes may add to it: shapes to the layers that it
 * names, buildings in the styles that it gives, bridges, and groups to its crowds, and say where they are known from. All else
 * is told once, in the recipe of the ground itself. Once the recipes have been read, the ground is whole, and nothing says any
 * more which of them a building came from.
 */
export interface MoreGround {
  /** The thing whose ground this adds to. */
  readonly of: Id;
  readonly layers: readonly MoreOfLayer[];
  readonly buildings: readonly Building[];
  readonly bridges: readonly Bridge[];
  readonly crowds: readonly MoreOfCrowd[];
  readonly evidence: readonly Evidence[];
}

/** Further shapes of a layer that the ground describes. */
export type MoreOfLayer = Pick<GroundLayer, 'name' | 'shapes'>;

/** Further groups of a crowd that the ground describes. */
export type MoreOfCrowd = Pick<GroundCrowd, 'name' | 'groups'>;

/** `groundOf` finds the ground of a thing, for only that says which layers and styles there are, and how far it reaches. */
export function moreGround(terms: Terms, groundOf: (thing: Id) => Ground | undefined): Reader<MoreGround> {
  const fields = record<MoreGround>({
    of: { field: 'more ground', reader: id },
    layers: optional(eachNamed(record<MoreOfLayer>({ name, shapes: list(groundShape(terms)) }), 0), []),
    buildings: optional(list(building(terms), 0), []),
    bridges: optional(eachNamed(bridge(terms), 0), []),
    crowds: optional(eachNamed(record<MoreOfCrowd>({ name, groups: list(group(terms)) }), 0), []),
    evidence: optional(moreEvidenceFor('layers', 'buildings', 'bridges', 'crowds'), []),
  });
  return andThen(fields, (more, given) => {
    const ground = groundOf(more.of);
    if (!ground) {
      return say(
        inside(given, 'more ground'),
        `"${more.of}" has no ground that this could add to. Name a thing that has one, or give it a part of the kind "ground".`,
      );
    }
    areThere(more, ground, 'layers', 'layer', given);
    areThere(more, ground, 'crowds', 'crowd', given);
    withStyles(more.buildings, ground.styles, given);
    inMetres(ground.detail, more, given);
    withinReach(ground.across, more, given);
    return more;
  });
}

/** Refuses more of a layer or of a crowd that the ground does not describe. */
function areThere(
  more: MoreGround,
  ground: Ground,
  field: 'layers' | 'crowds',
  what: string,
  given: Given,
): void {
  const there = new Set(ground[field].map(({ name }) => name));
  const strange = more[field].findIndex(({ name }) => !there.has(name));
  if (strange < 0) return;
  say(
    inside(given, field, strange, 'name'),
    `This ground has no ${what} "${more[field][strange]?.name}". Correct the name, or add it to the "${field}" of the ground, with its look.`,
  );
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
  const layers = ground.value.layers.map((layer) => {
    return { ...layer, shapes: told.flatMap(({ value }) => entriesIn(value.layers, layer.name, 'shapes')) };
  });
  const crowds = ground.value.crowds.map((crowd) => {
    return { ...crowd, groups: told.flatMap(({ value }) => entriesIn(value.crowds, crowd.name, 'groups')) };
  });
  return {
    value: {
      ...ground.value,
      layers,
      buildings: told.flatMap(({ value }) => value.buildings),
      bridges: told.flatMap(({ value }) => value.bridges),
      crowds,
      evidence: told.flatMap(({ value }) => value.evidence),
    },
    given: ground.given,
    // What is wrong is told in the file that says it, and at its place there.
    wrong(path, said) {
      const [field, at, inner, place] = path;
      if ((field === 'buildings' || field === 'bridges' || field === 'evidence') && typeof at === 'number') {
        const { held, own } = whose(told, (value) => value[field].length, at);
        return held.wrong([field, own, ...path.slice(2)], said);
      }
      if (typeof at !== 'number' || typeof place !== 'number') return ground.wrong(path, said);
      if (field === 'layers' && inner === 'shapes') {
        const name = layers[at]?.name as string;
        const { held, own } = whose(told, ({ layers }) => entriesIn(layers, name, inner).length, place);
        return held.wrong([field, placeOf(held.value.layers, name), inner, own, ...path.slice(4)], said);
      }
      if (field === 'crowds' && inner === 'groups') {
        const name = crowds[at]?.name as string;
        const { held, own } = whose(told, ({ crowds }) => entriesIn(crowds, name, inner).length, place);
        return held.wrong([field, placeOf(held.value.crowds, name), inner, own, ...path.slice(4)], said);
      }
      return ground.wrong(path, said);
    },
  };
}

function placeOf(all: readonly { readonly name: string }[], name: string): number {
  return all.findIndex((one) => one.name === name);
}

/** What a recipe lists under a name: the shapes of a layer, or the groups of a crowd. None, where it does not name it. */
function entriesIn<
  Field extends string,
  Told extends { readonly name: string } & Readonly<Record<Field, readonly unknown[]>>,
>(all: readonly Told[], name: string, field: Field): Told[Field] | readonly never[] {
  return all[placeOf(all, name)]?.[field] ?? [];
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
