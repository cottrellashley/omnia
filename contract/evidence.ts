import { type Id, id } from './names.ts';
import { andThen, list, oneOf, optional, type Reader, record, say, text, words } from './reading.ts';

/** Where facts are known from, and on what terms they may be used. */
export interface Source {
  readonly id: Id;
  readonly title: string;
  /** Who made it. */
  readonly by?: string;
  readonly link?: string;
  /** The terms on which it may be used: the name of a licence, or the terms in words. */
  readonly licence: string;
  /** The line of credit that is owed wherever its facts are shown. */
  readonly credit: string;
  /** What has to stand on the picture itself, where its makers ask for more than a line in a list. */
  readonly onPicture?: string;
}

export const source = record<Source>({
  id: { field: 'source', reader: id },
  title: text,
  by: optional(text),
  link: optional(words('a web address, as in https://example.org/page', /^https?:\/\/\S+$/)),
  licence: text,
  credit: text,
  onPicture: optional(text),
});

/**
 * How sure a fact is. An example shows one of many of its sort, and is not the very one that was there. What is made up
 * is no fact at all, and serves only for tests.
 */
export type Sureness = 'measured' | 'worked out' | 'disputed' | 'untested' | 'example' | 'made up';

export const sureness: Reader<Sureness> = oneOf(
  'measured',
  'worked out',
  'disputed',
  'untested',
  'example',
  'made up',
);

/** One line of evidence for the facts of a record. */
export interface Evidence {
  readonly source: Id;
  readonly sure: Sureness;
  /** The fields that this line speaks for. Without any, it speaks for each one that no other line names. */
  readonly facts?: readonly string[];
}

/** Reads the evidence for a record that holds these fields. */
export function evidenceFor(...fields: readonly string[]): Reader<readonly Evidence[]> {
  const line = record<Evidence>({
    source: id,
    sure: sureness,
    facts: optional(list(oneOf(...fields))),
  });
  return andThen(list(line), (lines, given) => {
    if (lines.some(({ facts }) => facts === undefined)) return lines;
    return say(
      given,
      'Every line names its "facts". Leave them out of one line, which then speaks for the rest.',
    );
  });
}
