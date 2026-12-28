import { type Evidence, evidenceFor } from './evidence.ts';
import { type Id, id } from './names.ts';
import {
  andThen,
  inside,
  list,
  name,
  optional,
  type Path,
  type Reader,
  read,
  record,
  refuse,
  repeatIn,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';
import { type NameByDate, NOTHING, names } from './things.ts';
import { type Life, life } from './time/life.ts';

/*
 * What things are made of. A thing says it by a name, as in `material: water`, and so do the pieces of its parts, such as
 * a phase of a ball, a layer of a map or of a ground, a swarm, a cloud, a wall and a roof. Beside it may stand which state
 * that is in, as in `state: frozen`. Each name has a record here.
 *
 * The record leads from the surface into the matter. For each state it names the first sample on the way down, and each
 * sample names the next (`specimens.ts`).
 */

export interface Material {
  /** What the recipes of others call it. Capital letters count. */
  readonly name: string;
  /** What a visitor reads. */
  readonly names: readonly NameByDate[];
  /** From when to when there is any of it at all, where that is known. Without this there always is. */
  readonly life?: Life;
  /** The states that it can be in. Where nobody says which, it is in the first of them. */
  readonly states: readonly State[];
  readonly evidence: readonly Evidence[];
  readonly account: string;
}

export interface State {
  readonly name: string;
  /** What a visitor reads, where this state has names of its own. Water that is frozen is called ice. */
  readonly names?: readonly NameByDate[];
  /** The first sample on the way down. Without one, nobody has made it yet. */
  readonly sample?: Id;
}

export function material(terms: Terms): Reader<Material> {
  const states = andThen(
    list(
      record<State>({
        name: { field: 'state', reader: name },
        names: optional(names(terms)),
        sample: optional(id),
      }),
    ),
    (states, given) => {
      const twice = repeatIn(states.map(({ name }) => name));
      if (twice < 0) return states;
      return say(
        inside(given, twice, 'state'),
        `The state "${states[twice]?.name}" is in this list already. Keep one of the two.`,
      );
    },
  );
  const ownName = andThen(name, (name, given) => {
    if (name !== NOTHING) return name;
    return refuse(given, 'That word says that nothing is there, and needs no record. Take this recipe out.');
  });
  return record<Material>({
    name: { field: 'material', reader: ownName },
    names: names(terms),
    life: optional(life(terms)),
    states,
    evidence: evidenceFor('names', 'life', 'states'),
    account: optional(name, terms.account),
  });
}

/** A material that a recipe names, or a state that it says a material is in, with the way to those words. */
export interface MadeOf {
  /** It is missing where a state is given, and nothing says of what. */
  readonly material?: string;
  readonly state?: string;
  readonly path: Path;
}

/**
 * Every material and every state that a recipe names, wherever it stands. No field is listed here, so none can be
 * forgotten. What a record says of its material holds for all that is inside it, until something there says otherwise. So
 * a key of a layer can give the state alone.
 */
export function* madeOfIn(given: unknown, path: Path = [], around?: string): Generator<MadeOf> {
  if (!isRecord(given)) return;
  const { material: own, state } = given as { readonly material?: unknown; readonly state?: unknown };
  const material = nameIn(own) ?? around;
  if (own !== undefined && material !== undefined) yield { material, path: [...path, 'material'] };
  const named = nameIn(state);
  if (named !== undefined) {
    yield { ...(material !== undefined && { material }), state: named, path: [...path, 'state'] };
  }
  // A city has millions of corners, and nothing is made of a number. So those are passed by without a step to each.
  const steps = Array.isArray(given) ? given.entries() : Object.entries(given);
  for (const [step, held] of steps) if (isRecord(held)) yield* madeOfIn(held, [...path, step], material);
}

function isRecord(given: unknown): given is object {
  return typeof given === 'object' && given !== null;
}

function nameIn(given: unknown): string | undefined {
  return given === undefined ? undefined : read(name, given).value;
}
