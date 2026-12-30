import { kelvin, type ShareByDate, share, sharesByDate, watts } from './amounts.ts';
import { type OfAnyKind, ofAnyKind, substance } from './any-part.ts';
import { fields as cloudFields, type Field } from './fields.ts';
import type { Light } from './parts.ts';
import {
  andThen,
  type Given,
  inside,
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
import { type Spread, spread } from './spreads.ts';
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
  /** What the rule starts from. Another seed tears it otherwise, and lays a web out otherwise. */
  readonly seed: number;
  /** In a web it lies along the same threads as the members of a swarm with the same seed and the same web. */
  readonly spread: Spread;
  /** How torn it is: 0 for an even haze, and 1 for threads with nothing between them. In a web, each thread is so torn. */
  readonly rags: number;
  /** All the light that it gives out by itself. */
  readonly light?: HeatLight | PureLight;
  /**
   * The share of the light from behind that is lost on the way through it from above to below, as far from its axis as half
   * of it lies. It is thicker further in, and thinner further out. In a disc with arms, this is the mean of all round.
   */
  readonly dims?: number;
  /** The share of its light at a date, by default all. A web with a gathering history moves independently of this.
   * Other webs follow the original rule and come together as they light up. */
  readonly there?: readonly ShareByDate[];
  /** Progress of a young luminous disc from infalling groups to settled gas. Independent of its total power. */
  readonly assembly?: readonly ShareByDate[];
  /** A dated temperature and a prepared pattern in the co-moving volume of a ball. */
  readonly field?: readonly Field[];
}

/** The light of something hot. In a web, the knots where its threads meet may have a colour of their own. */
export interface HeatLight extends Light {
  readonly knots?: number;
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
    ...ofAnyKind(
      'cloud',
      terms,
      'material',
      'state',
      'spread',
      'rags',
      'light',
      'dims',
      'there',
      'assembly',
      'field',
    ),
    look: name,
    material: substance('Say what the cloud is made of.'),
    state: optional(name),
    seed,
    spread: spread(terms),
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
    assembly: optional(sharesByDate(terms)),
    field: optional(cloudFields(terms)),
  });
  return andThen(fields, (cloud, given) => {
    const { spread, light, dims } = cloud;
    if (cloud.field) {
      if (!('ball' in spread) || !light || !('kelvin' in light) || dims) {
        return say(inside(given, 'field'), 'A field belongs to a ball glowing by its heat alone.');
      }
      if (light.kelvin !== cloud.field[0]?.kelvin) {
        return say(inside(given, 'field'), 'Start the field at the temperature of its light.');
      }
    }
    if (cloud.assembly) {
      const field = inside(given, 'assembly');
      if (!('disc' in spread) || spread.disc.hole || spread.disc.arms || !light || dims) {
        return say(field, 'Give "assembly" to a glowing disc without a hole, arms or dimming.');
      }
      if (cloud.assembly.some(({ share }, at, keys) => share < (keys[at - 1]?.share ?? 0))) {
        return say(
          field,
          'The share of assembly goes up with the date. Put changes of brightness in "there".',
        );
      }
    }
    if ('web' in spread) return gasOfWeb(cloud, given);
    if (light && 'knots' in light && light.knots) {
      return say(
        inside(given, 'light', 'knots'),
        'Only the gas of a web has knots. Leave them out, or give a "web" in "spread".',
      );
    }
    if (light || dims) return cloud;
    return say(
      given,
      'Nothing here says how this cloud can be seen. Give the "light" that it gives out, what it "dims", or both.',
    );
  });
}

function gasOfWeb(cloud: Cloud, given: Given): Cloud {
  const { light, dims } = cloud;
  if (dims) {
    return say(inside(given, 'dims'), 'The gas of a web is too thin to dim anything. Leave "dims" out.');
  }
  if (light && 'kelvin' in light) return cloud;
  return say(
    light ? inside(given, 'light') : given,
    'The gas of a web shines by its heat. Give "watts" and "kelvin".',
  );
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

const light = oneForm<HeatLight | PureLight>({
  kelvin: record<HeatLight>({ watts, kelvin, knots: optional(kelvin) }),
  lines: record<PureLight>({ watts, lines }),
});
