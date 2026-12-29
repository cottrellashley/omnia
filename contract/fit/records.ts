import type { Climate } from '../climates.ts';
import type { Descent } from '../descent.ts';
import type { Source } from '../evidence.ts';
import type { Happening } from '../happenings.ts';
import type { Journey } from '../journeys.ts';
import type { KnownGround } from '../known-ground.ts';
import type { Material } from '../materials.ts';
import type { Id } from '../names.ts';
import type { Part } from '../parts.ts';
import type { Path } from '../reading.ts';
import type { ReleaseInRecipe } from '../release.ts';
import type { Specimen } from '../specimens.ts';
import type { ThingInRecipe } from '../things.ts';
import type { ExactDate } from '../time/dates.ts';
import type { TypicalTowns } from '../towns.ts';
import type { TypicalGroundInRecipe } from '../typical.ts';
import type { View } from '../view.ts';

/** What is wrong in a file of recipes, in plain words, and on which line. */
export interface FaultInFile {
  readonly path: string;
  readonly line: number;
  readonly said: string;
}

export type Faults = Iterable<FaultInFile>;

/** A sound record, with the recipe that gave it. */
export interface Held<Value> {
  readonly value: Value;
  readonly given: unknown;
  /** Says what is wrong at a place in the recipe. */
  wrong(path: Path, said: string): FaultInFile;
}

/** The sound records of a world, before it is known whether they fit together. */
export interface Records {
  readonly release: Held<ReleaseInRecipe>;
  readonly sources: readonly Held<Source>[];
  readonly things: readonly Held<ThingInRecipe>[];
  readonly happenings: readonly Held<Happening>[];
  readonly parts: readonly Held<Part>[];
  readonly materials: readonly Held<Material>[];
  readonly specimens: readonly Held<Specimen>[];
  readonly descents: readonly Held<Descent>[];
  readonly journeys: readonly Held<Journey>[];
  readonly typicalGrounds: readonly Held<TypicalGroundInRecipe>[];
  readonly typicalTowns: readonly Held<TypicalTowns>[];
  readonly climates: readonly Held<Climate>[];
  readonly knownGrounds: readonly Held<KnownGround>[];
}

export function thingsById({ things }: Pick<Records, 'things'>): ReadonlyMap<Id, ThingInRecipe> {
  return new Map(things.map(({ value }) => [value.id, value]));
}

/** When a release starts: with the root of the tree, which all the rest lies in. */
export function startOf({ release, things }: Pick<Records, 'release' | 'things'>): ExactDate {
  const root = things.find(({ value }) => value.parent === undefined);
  return root?.value.life.start.date ?? release.value.present;
}

/** The names of the layers that are shown only when a view asks for them, each once and in order. */
export function layersToAsk({ parts }: Pick<Records, 'parts'>): readonly string[] {
  const names = parts.flatMap(({ value }) => {
    if (value.kind !== 'map on a globe' && value.kind !== 'ground') return [];
    return value.layers.flatMap(({ name, shown }) => (shown === 'when asked' ? [name] : []));
  });
  return [...new Set(names)].sort();
}

/** Every view that a recipe gives, with the way to it. */
export function* viewsIn({
  release,
  journeys,
}: Records): Generator<{ held: Held<unknown>; path: Path; view: View }> {
  yield { held: release, path: ['first view'], view: release.value.firstView };
  for (const held of journeys) {
    for (const [at, { view }] of held.value.stops.entries())
      yield { held, path: ['stops', at, 'view'], view };
  }
}
