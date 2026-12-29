import { type Id, id } from './names.ts';
import {
  andThen,
  inside,
  list,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  repeatIn,
  say,
  text,
  words,
} from './reading.ts';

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
  /** The rules that worked its facts out from others, where nobody had seen them. */
  readonly rules?: Rules;
}

/**
 * Rules that work facts out from other facts, by decision note D-0240. One version gives the same from the same for ever,
 * so rules that are changed get the next number.
 */
export interface Rules {
  readonly name: string;
  readonly version: number;
  /** Where the facts are known from that they worked with. */
  readonly from: readonly Id[];
}

const rules = record<Rules>({
  name: text,
  version: number('a whole number, 1 or more', (count) => Number.isSafeInteger(count) && count >= 1),
  from: andThen(list(id), (facts, given) => {
    const twice = repeatIn(facts);
    if (twice < 0) return facts;
    return say(inside(given, twice), `"${facts[twice]}" stands in this list already. Name each source once.`);
  }),
});

export const source = record<Source>({
  id: { field: 'source', reader: id },
  title: text,
  by: optional(text),
  link: optional(words('a web address, as in https://example.org/page', /^https?:\/\/\S+$/)),
  licence: text,
  credit: text,
  onPicture: optional(text),
  rules: optional(rules),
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

function lineFor(fields: readonly string[]): Reader<Evidence> {
  return record<Evidence>({ source: id, sure: sureness, facts: optional(list(oneOf(...fields))) });
}

/** Reads the evidence for a record that holds these fields. */
export function evidenceFor(...fields: readonly string[]): Reader<readonly Evidence[]> {
  return andThen(list(lineFor(fields)), (lines, given) => {
    if (lines.some(({ facts }) => facts === undefined)) return lines;
    return say(
      given,
      'Every line names its "facts". Leave them out of one line, which then speaks for the rest.',
    );
  });
}

/** Reads what another recipe adds to the evidence for such a record. The record itself has the line that speaks for the rest. */
export function moreEvidenceFor(...fields: readonly string[]): Reader<readonly Evidence[]> {
  return andThen(list(lineFor(fields), 0), (lines, given) => {
    const at = lines.findIndex(({ facts }) => facts === undefined);
    if (at < 0) return lines;
    return say(
      inside(given, at),
      `Say what this speaks for, as in "facts: [${fields[0]}]". The recipe that this adds to speaks for the rest.`,
    );
  });
}
