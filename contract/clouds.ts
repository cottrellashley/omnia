import { kelvin, type ShareByDate, share, sharesByDate, watts } from './amounts.ts';
import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import type { Light } from './parts.ts';
import {
  andThen,
  list,
  name,
  number,
  oneForm,
  optional,
  type Reader,
  record,
  refuse,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';
import { type SpreadRound, spreadRound } from './spreads.ts';
import { seed } from './swarms.ts';

/**
 * Gas or dust. It has no surface, and what lies behind it shows through. It is laid out by rule, from the seed and the date
 * alone, so that every visit shows the same. The light of stars comes from their swarm, also where they are too faint to be
 * told apart. So no cloud stands in for them.
 */
export interface Cloud extends OfAnyKind<'cloud'> {
  readonly look: string;
  readonly material: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
  /** What the rule starts from. Another seed tears it otherwise. */
  readonly seed: number;
  readonly spread: SpreadRound;
  /** How torn it is: 0 for an even haze, and 1 for threads with nothing between them. */
  readonly rags: number;
  /** All the light that it gives out by itself. */
  readonly light?: Light | PureLight;
  /**
   * The share of the light from behind that is lost on the way through it from above to below, as far from its axis as half
   * of it lies. It is thicker further in, and thinner further out. In a disc with arms, this is the mean of all round.
   */
  readonly dims?: number;
  /** The share of it that is there. Without this, all of it is. */
  readonly there?: readonly ShareByDate[];
}

/** The light of a thin gas that hot stars shine on. It comes in a few pure colours only. */
export interface PureLight {
  readonly watts: number;
  readonly lines: readonly Line[];
}

/** One pure colour. */
export interface Line {
  /** How long its waves are, in metres. */
  readonly wave: number;
  /** Which share of the light comes in it. */
  readonly share: number;
}

export function cloud(terms: Terms): Reader<Cloud> {
  const fields = record<Cloud>({
    ...ofAnyKind('cloud', terms, 'material', 'state', 'spread', 'rags', 'light', 'dims', 'there'),
    look: name,
    material: substance('Say what the cloud is made of.'),
    state: optional(name),
    seed,
    spread: spreadRound(terms),
    rags: optional(share, 0),
    light: optional(light),
    dims: optional(
      andThen(share, (share, given) => {
        if (share > 0 && share < 1) return share;
        return refuse(
          given,
          'Give a share between 0 and 1. Leave "dims" out for a cloud that takes no light.',
        );
      }),
    ),
    there: optional(sharesByDate(terms)),
  });
  return andThen(fields, (cloud, given) => {
    if (cloud.light || cloud.dims) return cloud;
    return say(
      given,
      'Nothing here says how this cloud can be seen. Give the "light" that it gives out, what it "dims", or both.',
    );
  });
}

const lines = andThen(
  list(
    record<Line>({
      wave: number('metres, from 3.8e-7 to 7.5e-7, which is as far as an eye can see', (metres) => {
        return metres >= 3.8e-7 && metres <= 7.5e-7;
      }),
      share,
    }),
  ),
  (lines, given) => {
    const all = lines.reduce((sum, { share }) => sum + share, 0);
    if (Math.abs(all - 1) <= 0.01) return lines;
    return say(given, `The shares of these lines come to ${Number(all.toPrecision(3))}. Let them come to 1.`);
  },
);

const light = oneForm<Light | PureLight>({
  kelvin: record<Light>({ watts, kelvin }),
  lines: record<PureLight>({ watts, lines }),
});
