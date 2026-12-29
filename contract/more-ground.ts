import { type Bridge, bridge } from './bridges.ts';
import { type Building, building, type Style, styles, withStyles } from './buildings.ts';
import { type Evidence, moreEvidenceFor } from './evidence.ts';
import type { Held } from './fit/records.ts';
import { type Corners, holdsNothing, isInside, middleOfArea } from './footprints.ts';
import { type Ground, type GroundLayer, groundShape, inMetres, withinReach } from './ground.ts';
import { type GroundCrowd, group } from './ground-crowds.ts';
import { type Id, id } from './names.ts';
import type { Part } from './parts.ts';
import { offset } from './plane.ts';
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
import { type Life, standTogether } from './time/life.ts';

/*
 * More of a piece of ground, in a recipe of its own.
 *
 * The ground of a whole city is too much for one file. So further recipes may add to it: shapes to the layers that it
 * names, buildings in the styles that it gives, bridges, and groups to its crowds, and say where they are known from. One that
 * tells of a building like no other may bring a style for it, and clear the ground that it stands on: what the others have
 * there gives way, for as long as it stands. All else is told once, in the recipe of the ground itself. Once the recipes have
 * been read, the ground is whole, and nothing says any more which of them a building came from.
 */
export interface MoreGround {
  /** The thing whose ground this adds to. */
  readonly of: Id;
  readonly layers: readonly MoreOfLayer[];
  /** Styles that the ground has not, for the buildings of this recipe alone. */
  readonly styles: readonly Style[];
  /**
   * Pieces of the ground on which no other recipe builds. A building gives way whose middle lies inside such a line, and that
   * stands at the same time as one of the buildings that this recipe has there. If it has none there, nothing stands there ever.
   */
  readonly clears: readonly Corners[];
  readonly buildings: readonly Building[];
  readonly bridges: readonly Bridge[];
  readonly crowds: readonly MoreOfCrowd[];
  readonly evidence: readonly Evidence[];
}

/** Further shapes of a layer that the ground describes. */
export type MoreOfLayer = Pick<GroundLayer, 'name' | 'shapes'>;

/** Further groups of a crowd that the ground describes. */
export type MoreOfCrowd = Pick<GroundCrowd, 'name' | 'groups'>;

const cleared: Reader<Corners> = andThen(list(offset, 3), (line, given) => {
  if (!holdsNothing(line)) return line;
  return say(given, 'Nothing lies inside this line, so it would clear nothing. Give its corners in order.');
});

/** `groundOf` finds the ground of a thing, for only that says which layers and styles there are, and how far it reaches. */
export function moreGround(terms: Terms, groundOf: (thing: Id) => Ground | undefined): Reader<MoreGround> {
  const fields = record<MoreGround>({
    of: { field: 'more ground', reader: id },
    layers: optional(eachNamed(record<MoreOfLayer>({ name, shapes: list(groundShape(terms)) }), 0), []),
    styles: optional(styles, []),
    clears: optional(list(cleared), []),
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
    withStyles(more.buildings, [...ground.styles, ...more.styles], given);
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
  const clearings = more.map(({ value }) => clearingsOf(value));
  const standing = told.map(({ value }, recipe) => {
    // The ground itself comes first, and clears nothing. No recipe clears away what is its own.
    return standingOf(value.buildings, clearings.filter((_, its) => its !== recipe - 1).flat());
  });
  return {
    value: {
      ...ground.value,
      layers,
      styles: told.flatMap(({ value }) => value.styles),
      buildings: told.flatMap(({ value }, recipe) => {
        return (standing[recipe] as readonly number[]).map((at) => value.buildings[at] as Building);
      }),
      bridges: told.flatMap(({ value }) => value.bridges),
      crowds,
      evidence: told.flatMap(({ value }) => value.evidence),
    },
    given: ground.given,
    // What is wrong is told in the file that says it, and at its place there.
    wrong(path, said) {
      const [field, at, inner, place] = path;
      if (isListed(field) && typeof at === 'number') {
        const { held, own } = whose(told, (value) => value[field].length, at);
        return held.wrong([field, own, ...path.slice(2)], said);
      }
      if (field === 'buildings' && typeof at === 'number') {
        const { held, own } = whose(told, (_, recipe) => (standing[recipe] as readonly number[]).length, at);
        const itsOwn = (standing[told.indexOf(held)] as readonly number[])[own] as number;
        return held.wrong([field, itsOwn, ...path.slice(2)], said);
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

/** A piece of ground that one recipe keeps for itself, and when each thing is there that it builds on it. */
interface Clearing {
  readonly line: Corners;
  readonly lives: readonly (Life | undefined)[];
}

function clearingsOf({ clears, buildings }: MoreGround): readonly Clearing[] {
  return clears.map((line) => {
    const lives = buildings
      .filter((its) => isInside(line, middleOfArea(its.outline)))
      .map(({ life }) => life);
    return { line, lives: lives.length === 0 ? [undefined] : lives };
  });
}

/** The buildings that give way to no clearing, as places in their list. */
function standingOf(buildings: readonly Building[], clearings: readonly Clearing[]): readonly number[] {
  const all = [...buildings.keys()];
  if (clearings.length === 0) return all;
  return all.filter((at) => {
    const { outline, life } = buildings[at] as Building;
    const middle = middleOfArea(outline);
    return !clearings.some(({ line, lives }) => {
      return isInside(line, middle) && lives.some((its) => standTogether(life, its));
    });
  });
}

/** What every recipe of a ground may tell in a list of its own. The whole ground has all of them, one after the other. */
const LISTED = ['styles', 'bridges', 'evidence'] as const;

function isListed(field: string | number | undefined): field is (typeof LISTED)[number] {
  return LISTED.some((listed) => listed === field);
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
  countIn: (value: Value, recipe: number) => number,
  at: number,
): { readonly held: Held<Value>; readonly own: number } {
  let before = 0;
  for (const [recipe, held] of told.entries()) {
    const count = countIn(held.value, recipe);
    if (at < before + count) return { held, own: at - before };
    before += count;
  }
  throw new Error(`The recipes of this ground hold ${before} entries, and number ${at + 1} was asked for.`);
}
