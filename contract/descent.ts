import { type Evidence, evidenceFor } from './evidence.ts';
import { type Id, id } from './names.ts';
import {
  andThen,
  inside,
  list,
  name,
  number,
  optional,
  type Reader,
  record,
  repeatIn,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';

/** What came from what. It stands without any happening, so it holds when a happening is taken out of the block. */
export interface Descent {
  /** The thing that came of the others. */
  readonly of: Id;
  readonly from: readonly Origin[];
  readonly evidence: readonly Evidence[];
  readonly account: string;
}

export interface Origin {
  readonly thing: Id;
  /** How much of the new thing came from this one: 1 for all of it. Left out where no source says. */
  readonly share?: number;
}

export function descent({ account }: Terms): Reader<Descent> {
  const share = number('a share more than 0 and up to 1, as in 0.25', (share) => share > 0 && share <= 1);
  return record<Descent>({
    of: { field: 'descent', reader: id },
    from: andThen(list(record<Origin>({ thing: id, share: optional(share) })), (origins, given) => {
      const twice = repeatIn(origins.map(({ thing }) => thing));
      if (twice >= 0) {
        const said = `"${origins[twice]?.thing}" stands in this list already. Name each thing once, with its whole share.`;
        return say(inside(given, twice, 'thing'), said);
      }
      const all = origins.reduce((sum, { share = 0 }) => sum + share, 0);
      // Shares written in tenths or hundredths do not add up to exactly 1 in a decimal number.
      return all < 1.000001 ? origins : say(given, `The shares add up to ${all}. All of a thing is 1.`);
    }),
    evidence: evidenceFor('from'),
    account: optional(name, account),
  });
}
