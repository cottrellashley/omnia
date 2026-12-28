import { type Evidence, evidenceFor } from './evidence.ts';
import { type Id, id } from './names.ts';
import { metres, type Point, three } from './places.ts';
import { name, oneOf, optional, type Reader, record } from './reading.ts';
import type { Terms } from './release.ts';
import { type NameByDate, names } from './things.ts';

/*
 * A sample of matter: a cube of rock, a drop of a pond, a molecule, an atom. It is made once, and serves wherever a
 * material leads to it. It stands for many of its kind, and is never the very matter of one place. So it belongs to no
 * thing, and has a record of its own beside them.
 *
 * Below what has been measured there is nothing to take a sample of. A specimen is a labelled diagram there.
 */

export interface Specimen {
  readonly id: Id;
  /** What a visitor reads. */
  readonly names: readonly NameByDate[];
  /** A true picture, or a labelled diagram. */
  readonly shows: 'picture' | 'diagram';
  /** How far everything in it lies from its middle at most, in metres. */
  readonly reach: number;
  /** Where the way goes on. Without this, nobody has made what lies further down, or the way ends here. */
  readonly next?: Next;
  readonly evidence: readonly Evidence[];
  readonly account: string;
}

/** The sample that opens inside another one. */
export interface Next {
  readonly specimen: Id;
  /** Where its middle lies, in metres from the middle of the outer one. Its axes lie as those of the outer one do. */
  readonly at: Point;
}

/**
 * A sample opens inside one that reaches at least so many times as far. So the outer one has left the picture before the
 * next but one comes in, and no picture shows more than two of them.
 */
export const TIMES_SMALLER = 8;

export function specimen(terms: Terms): Reader<Specimen> {
  return record<Specimen>({
    id: { field: 'specimen', reader: id },
    names: names(terms),
    shows: optional(oneOf('picture', 'diagram'), 'picture'),
    reach: metres,
    next: optional(
      record<Next>({
        specimen: id,
        at: optional(three('three distances [x, y, z], in metres from the middle'), [0, 0, 0]),
      }),
    ),
    evidence: evidenceFor('names', 'shows', 'reach', 'next'),
    account: optional(name, terms.account),
  });
}
