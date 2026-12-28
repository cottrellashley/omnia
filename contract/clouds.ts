import { kelvin, type ShareByDate, share, sharesByDate, watts } from './amounts.ts';
import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import type { Light } from './parts.ts';
import { andThen, name, optional, type Reader, record, refuse, say } from './reading.ts';
import type { Terms } from './release.ts';
import { type Spread, spread } from './spreads.ts';
import { seed } from './swarms.ts';

/**
 * Gas, dust, or the light of what is too small and too many to be told apart. It has no surface, and what lies behind it
 * shows through. It is laid out by rule, from the seed and the date alone, so that every visit shows the same.
 */
export interface Cloud extends OfAnyKind<'cloud'> {
  readonly look: string;
  readonly material: string;
  /** What the rule starts from. Another seed tears it otherwise. */
  readonly seed: number;
  readonly spread: Spread;
  /** How torn it is: 0 for an even haze, and 1 for threads with nothing between them. */
  readonly rags: number;
  /** All the light that it gives out by itself. */
  readonly light?: Light | PureLight;
  /** The share of the light from behind that is lost on the straight way through its middle, from above to below. */
  readonly dims?: number;
  /** The share of it that is there. Without this, all of it is. */
  readonly there?: readonly ShareByDate[];
}

/** The light of a thin gas that hot stars shine on. It comes in a few pure colours only. */
export interface PureLight {
  readonly watts: number;
  readonly lines: readonly Line[];
}

export interface Line {
  /** The length of its waves. */
  readonly metres: number;
  /** Which share of the light comes in it. */
  readonly share: number;
}

export function cloud(terms: Terms): Reader<Cloud> {
  const fields = record<Cloud>({
    ...ofAnyKind('cloud', terms, 'material', 'spread', 'rags', 'light', 'dims', 'there'),
    look: name,
    material: substance('Say what the cloud is made of.'),
    seed,
    spread: spread(terms),
    rags: optional(share, 0),
    light: optional(record<Light>({ watts, kelvin })),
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
