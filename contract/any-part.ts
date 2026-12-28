import { type Evidence, evidenceFor } from './evidence.ts';
import { type Id, id } from './names.ts';
import { andThen, type Fields, name, oneOf, optional, type Reader, refuse } from './reading.ts';
import type { Terms } from './release.ts';
import { NOTHING } from './things.ts';
import { type Life, life } from './time/life.ts';

/** What a part says, whatever its kind. */
export interface OfAnyKind<Kind extends string> {
  readonly kind: Kind;
  /** The thing or the happening that it shows. */
  readonly of: Id;
  /** What tells it from the other parts of the same thing. Without a name of its own it goes by its kind. */
  readonly name: string;
  /** When it is there. Without this, it is there for as long as what it shows. */
  readonly life?: Life;
  /** Its look when time runs too fast to show it as it is. Without this, one is made by the rule of its kind. */
  readonly fastLook?: string;
  readonly evidence: readonly Evidence[];
  readonly account: string;
}

/** The readers of what every part says. The facts are the fields of its kind that its evidence may speak for. */
export function ofAnyKind<Kind extends string>(
  kind: Kind,
  terms: Terms,
  ...facts: readonly string[]
): Fields<OfAnyKind<Kind>> {
  return {
    kind: { field: 'part', reader: oneOf(kind) },
    of: id,
    name: optional(name, kind),
    life: optional(life(terms)),
    fastLook: optional(name),
    evidence: evidenceFor('life', ...facts),
    account: optional(name, terms.account),
  };
}

/** What something that shows is made of. */
export function substance(advice: string): Reader<string> {
  return andThen(name, (name, given) => {
    if (name !== NOTHING) return name;
    return refuse(given, `That word says that nothing is there. ${advice}`);
  });
}
