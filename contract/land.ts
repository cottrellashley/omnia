import { type Range, range, share } from './amounts.ts';
import { metres } from './places.ts';
import {
  andThen,
  eachNamed,
  type Given,
  inside,
  list,
  name,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  say,
} from './reading.ts';
import { type Suits, suits } from './suits.ts';

/*
 * The land that people work, on ground that no recipe tells of.
 *
 * Known ground (`known-ground.ts`) says how much of the land round a place was farmed and grazed on a date. Nobody can say
 * which spot was a field. So a rule lays them out (`kit/templates/typical/land`). It puts villages into the land, gives each
 * the ground round it, and cuts that into fields. What is told here is how far apart the villages lie, how large the fields
 * are, what grows on them and what lies between two of them, for each part of the world and each age.
 */
export interface WorkedLand {
  /** The kinds of ground that known ground tells the shares of: the one that is farmed, and the one that is grazed. */
  readonly farmed: string;
  readonly grazed: string;
  readonly villages: readonly Villages[];
  readonly uses: readonly LandUse[];
}

/** How the villages lie in some parts of the world. */
export interface Villages {
  /** The parts of the world, as known ground names them where it tells of the towns. */
  readonly parts: readonly string[];
  /** So many metres lie between two, in the mean. */
  readonly apart: number;
  /** From 0, for a net of squares with a village in the middle of each, to 1, for no order at all. */
  readonly strays: number;
  /** How far the bounds of the land bend: from 0, for straight ones, to 1, for those of old land. */
  readonly bends: number;
  /** How far a village reaches from its middle, in metres. */
  readonly reach: Range;
  /** What covers the ground of a village. */
  readonly ground: string;
}

/** How people work the land round their villages, in some parts of the world and in some climates. */
export interface LandUse extends Suits {
  readonly name: string;
  readonly parts: readonly string[];
  /** The years in which it is known there. Without them it always was, or it still is. */
  readonly from?: number;
  readonly until?: number;
  /** How often it is taken where others go as well. Without this, as often as they are. */
  readonly often: number;
  /** How large a field is, in square metres. */
  readonly field: Range;
  /** By what land is cut into fields: by the longest side of a piece, or by the points of the compass. */
  readonly cuts: 'by its sides' | 'by the compass';
  /** How far a cut strays from the middle of a piece, as a share of its length. */
  readonly strays: number;
  /** What grows there, each with its share of the fields. */
  readonly crops: readonly CropHere[];
  /** Whether each field has a crop of its own, or all those that lie together have the same one. */
  readonly cropsBy: 'field' | 'sector';
  /** What covers the ground that is grazed and not farmed. */
  readonly grazed: string;
  /** What lies between two fields, each with the share of all bounds that have it. */
  readonly between: readonly BetweenFields[];
  /** The ways from village to village. */
  readonly lane: WayThere;
}

export interface CropHere {
  /** The name of one of the covers of the same record. */
  readonly cover: string;
  readonly share: number;
}

/** A way through the land, with its width in metres. */
export interface WayThere {
  readonly cover: string;
  readonly wide: number;
}

export interface BetweenFields extends WayThere {
  readonly share: number;
}

const year = number('a whole year, as in 1850, or -752 for 753 BC', Number.isSafeInteger);
const way = { cover: name, wide: metres };

export const workedLand: Reader<WorkedLand> = record<WorkedLand>({
  farmed: name,
  grazed: name,
  villages: list(
    record<Villages>({
      parts: list(name),
      apart: metres,
      strays: optional(share, 1),
      bends: optional(share, 1),
      reach: range(metres),
      ground: name,
    }),
  ),
  uses: eachNamed(
    andThen(
      record<LandUse>({
        name,
        parts: list(name),
        from: optional(year),
        until: optional(year),
        often: optional(
          number('a number, more than 0', (often) => often > 0),
          1,
        ),
        field: range(number('square metres, more than 0', (ground) => ground > 0)),
        cuts: optional(oneOf('by its sides', 'by the compass'), 'by its sides'),
        strays: optional(share, 0.15),
        crops: list(record<CropHere>({ cover: name, share: optional(share, 1) })),
        cropsBy: optional(oneOf('field', 'sector'), 'field'),
        grazed: name,
        between: optional(list(record<BetweenFields>({ ...way, share: optional(share, 1) }), 0), []),
        lane: record<WayThere>(way),
        ...suits,
      }),
      endsLater,
    ),
  ),
});

function endsLater(use: LandUse, given: Given): LandUse {
  const { from, until, between } = use;
  if (from !== undefined && until !== undefined && from >= until) {
    say(inside(given, 'until'), 'This is no later than the year from which it is known. Give a later one.');
  }
  const all = between.reduce((sum, { share }) => sum + share, 0);
  if (all > 1) {
    say(inside(given, 'between'), `These shares add up to ${Number(all.toFixed(6))}. Give no more than 1.`);
  }
  return use;
}

/** Every cover that the rules name, with the way to it in the record. */
export function* coversOfLand({
  villages,
  uses,
}: WorkedLand): Generator<{ readonly cover: string; readonly path: readonly (string | number)[] }> {
  for (const [v, { ground }] of villages.entries()) yield { cover: ground, path: ['villages', v, 'ground'] };
  for (const [u, { crops, grazed, between, lane }] of uses.entries()) {
    const path = ['uses', u] as const;
    for (const [c, { cover }] of crops.entries()) yield { cover, path: [...path, 'crops', c, 'cover'] };
    yield { cover: grazed, path: [...path, 'grazed'] };
    for (const [b, { cover }] of between.entries()) yield { cover, path: [...path, 'between', b, 'cover'] };
    yield { cover: lane.cover, path: [...path, 'lane', 'cover'] };
  }
}
