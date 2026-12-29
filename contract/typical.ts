import { type Range, range, share } from './amounts.ts';
import { substance } from './any-part.ts';
import { type Evidence, evidenceFor } from './evidence.ts';
import { type PartMadeOf, partMadeOf } from './ground.ts';
import { coversOfLand, type WorkedLand, workedLand } from './land.ts';
import { type Id, id } from './names.ts';
import { perhaps } from './nearest.ts';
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
  refuse,
  repeatIn,
  say,
} from './reading.ts';
import type { Terms } from './release.ts';
import { type Suits, suits } from './suits.ts';
import { type Life, lifeOnGround } from './time/life.ts';
import type { TypicalTowns } from './towns.ts';

/*
 * The ground of a whole globe where nobody has told of any: typical ground.
 *
 * No recipe can tell of every dune and every tree. So one record for a globe says which kinds of ground it can have, what
 * each of them is like, and what can stand on it. A rule (`kit/typical.ts`) then says which kinds lie at a place on a
 * date. It goes by what the maps of the globe show there and by the climate, and by nothing else, so the same place on
 * the same date always has the same ground. Where a recipe tells of a ground, that one counts.
 *
 * Few pieces give many grounds. A kind asks for a tree, and not for an oak. Which trees are meant follows from the date
 * and from the climate. So a wood is made of tree ferns long before there is any oak.
 */
export interface TypicalGround {
  /** The thing whose globe it covers. */
  readonly of: Id;
  /** What the rule starts from. Another seed lays out other ground, of the same kinds. */
  readonly seed: number;
  /** What the layers of the maps on this globe mean for the ground. Of those at a place, the one that lies highest counts. */
  readonly under: readonly UnderLayers[];
  /** What a place is where none of those layers lies. */
  readonly otherwise: Surface;
  /** Everything that can cover the ground. */
  readonly covers: readonly TypicalCover[];
  /** Everything that can stand on it. */
  readonly things: readonly TypicalThing[];
  /** What the parts of those things are made of, such as the leaves of any tree, as a piece of ground says it. */
  readonly parts: readonly PartMadeOf[];
  /** What lies along the line between land and water. */
  readonly shores: readonly Shore[];
  readonly kinds: readonly KindOfGround[];
  /** How people work the land, where known ground says that they did. Without it their fields are kinds as all others are. */
  readonly land?: WorkedLand;
  /** What the towns on it are like. A recipe of their own says it. */
  readonly towns?: TypicalTowns;
  readonly evidence: readonly Evidence[];
}

/** What a map of a globe can show at a place. */
export const SURFACES = ['land', 'sea', 'ice on land', 'ice on the sea', 'loose ice on the sea'] as const;
export type Surface = (typeof SURFACES)[number];

/**
 * What some layers of the maps mean. The picture of a map (`pictures.ts`) needs none of this: it tells land from water by
 * itself.
 */
export interface UnderLayers {
  /** Layers of the maps on the globe, by their names. */
  readonly layers: readonly string[];
  readonly is: Surface;
}

export interface TypicalCover {
  readonly name: string;
  readonly look: string;
  readonly material: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
}

/** A part of a globe, told as the globe lies when none of its plates has turned. So the land carries it along. */
export interface PartOfGlobe {
  /** Between which longitudes and between which latitudes it lies, in degrees. Without one of the two, all of them count. */
  readonly east?: Range;
  readonly north?: Range;
}

/** A plant, a stone or anything else that stands on typical ground by the many. */
export interface TypicalThing extends Suits {
  readonly name: string;
  /** What it is, by the name of a crowd that the kit knows. */
  readonly look: string;
  readonly material: string;
  /** What a kind of ground asks for, such as a `tree` or a `stone`. */
  readonly sort: string;
  /** When there are any. Without this, always. */
  readonly life?: Life;
  /** The parts of the globe that have any. Without this, the climate alone says where they are. */
  readonly onlyIn?: readonly PartOfGlobe[];
  /** From the lowest to the highest, and from the narrowest to the widest, in metres. */
  readonly high: Range;
  readonly wide: Range;
  /** How often it is there beside others of its sort that suit a place as well. Without this, as often as they are. */
  readonly often: number;
}

/** What lies along one side of the line between land and water, such as a beach, or the foam of the waves. */
export interface Shore {
  readonly name: string;
  /** Strips along that line, from the lowest to the highest. Each lies over those before it. */
  readonly strips: readonly Strip[];
}

export interface Strip {
  /** The name of one of the covers. */
  readonly cover: string;
  /** How much of the shore has it, from 0 to 1. Wherever a strip with a smaller share lies, one with a larger share lies too. */
  readonly share: number;
  /** How far it reaches from that line, in metres. That is the mean. */
  readonly wide: number;
}

export interface KindOfGround extends Suits {
  readonly name: string;
  readonly on: readonly Surface[];
  /** Whether it lies only where somebody knows of it, as a field does. The climate alone never brings it. */
  readonly onlyKnown: boolean;
  /** When there is such ground. Without this, always. */
  readonly life?: Life;
  /** How it rises and falls. Without any it is flat. All of them add up. */
  readonly waves: readonly Wave[];
  /** What covers it. The first lies everywhere, and each of the others over those before it. */
  readonly covers: readonly CoverHere[];
  /** What lies along its shores, by name. Without this its covers go on up to the line. */
  readonly shore?: string;
  readonly stands: readonly StandsHere[];
}

export interface Wave {
  /** How far it is from one top to the next, in metres. That is the mean. */
  readonly across: number;
  /** How high a top lies over the lowest places beside it, in metres. */
  readonly high: number;
  /**
   * `hills` are round. `ridges` run to an edge on top, as mountains do. `dunes` rise gently on one side and fall steeply
   * on the other, and lie in rows. `steps` are flat with steep edges between them, as broken ice and layered rock are.
   */
  readonly form: 'hills' | 'ridges' | 'dunes' | 'steps';
}

export interface CoverHere {
  /** The name of one of the covers. */
  readonly cover: string;
  /** How much of the ground it lies on, from 0 to 1. The first lies on all of it. */
  readonly share: number;
  /** How wide a patch of it is, in metres. That is the mean. */
  readonly across: number;
  /** Where its patches lie first: in the hollows, on the tops, on the steep places, or anywhere. */
  readonly where: 'anywhere' | 'low' | 'high' | 'steep';
}

export interface StandsHere {
  readonly sort: string;
  /** How far one is from the next, in metres. That is the mean. */
  readonly apart: number;
  /** The covers that they stand on, by name. Without this they stand on all of them, and on no strip along a shore. */
  readonly on?: readonly string[];
}

const yes: Reader<boolean> = (given) => {
  if (typeof given.value === 'boolean') return given.value;
  return refuse(given, 'Give true or false.');
};

/** Typical ground as its own recipe tells of it. */
export type TypicalGroundInRecipe = Omit<TypicalGround, 'towns'>;

/** Longitudes or latitudes, up to so many degrees to either side. */
const upTo = (most: number) => {
  return optional(range(number(`degrees, from -${most} to ${most}`, (angle) => Math.abs(angle) <= most)));
};
const partOfGlobe = andThen(
  record<PartOfGlobe>({ east: upTo(180), north: upTo(90) }),
  (part, given): PartOfGlobe => {
    if (part.east || part.north) return part;
    return say(
      given,
      'This is the whole globe. Give its longitudes, its latitudes or both, or leave it out.',
    );
  },
);

export function typicalGround(terms: Terms): Reader<TypicalGroundInRecipe> {
  const thing = record<TypicalThing>({
    name,
    look: name,
    material: substance('Say what it is made of.'),
    sort: name,
    life: optional(lifeOnGround(terms)),
    onlyIn: { field: 'only in', reader: optional(list(partOfGlobe)) },
    high: range(metres),
    wide: range(metres),
    often: optional(
      number('a number, more than 0', (often) => often > 0),
      1,
    ),
    ...suits,
  });
  const kind = record<KindOfGround>({
    name,
    on: list(oneOf(...SURFACES)),
    onlyKnown: { field: 'only known', reader: optional(yes, false) },
    life: optional(lifeOnGround(terms)),
    waves: optional(
      list(
        record<Wave>({ across: metres, high: metres, form: oneOf('hills', 'ridges', 'dunes', 'steps') }),
        0,
      ),
      [],
    ),
    covers: list(
      record<CoverHere>({
        cover: name,
        share: optional(share, 1),
        across: optional(metres, 30),
        where: optional(oneOf('anywhere', 'low', 'high', 'steep'), 'anywhere'),
      }),
    ),
    shore: optional(name),
    stands: optional(
      list(record<StandsHere>({ sort: name, apart: metres, on: optional(list(name)) }), 0),
      [],
    ),
    ...suits,
  });
  const fields = record<TypicalGroundInRecipe>({
    of: { field: 'typical ground', reader: id },
    seed: optional(
      number('a whole number from 0', (seed) => Number.isSafeInteger(seed) && seed >= 0),
      0,
    ),
    under: optional(list(record<UnderLayers>({ layers: list(name), is: oneOf(...SURFACES) }), 0), []),
    otherwise: oneOf(...SURFACES),
    covers: eachNamed(
      record<TypicalCover>({
        name,
        look: name,
        material: substance('Say what it is made of.'),
        state: optional(name),
      }),
    ),
    things: optional(eachNamed(thing, 0), []),
    parts: optional(eachNamed(partMadeOf, 0), []),
    shores: optional(
      eachNamed(
        record<Shore>({
          name,
          strips: list(record<Strip>({ cover: name, share: optional(share, 1), wide: metres })),
        }),
        0,
      ),
      [],
    ),
    kinds: eachNamed(kind),
    land: optional(workedLand),
    evidence: evidenceFor('covers', 'things', 'kinds', 'land'),
  });
  return andThen(fields, itsOwnNames);
}

/** Refuses a kind that asks for what the record does not have, and a layer that is named twice. */
function itsOwnNames(ground: TypicalGroundInRecipe, given: Given): TypicalGroundInRecipe {
  const covers = ground.covers.map(({ name }) => name);
  const sorts = [...new Set(ground.things.map(({ sort }) => sort))];
  const layers = ground.under.flatMap(({ layers }) => layers);
  const twice = repeatIn(layers);
  if (twice >= 0)
    say(inside(given, 'under'), `The layer "${layers[twice]}" stands here twice. Name it once.`);
  const shores = ground.shores.map(({ name }) => name);
  for (const [s, { strips }] of ground.shores.entries()) {
    for (const [nth, { cover }] of strips.entries()) {
      if (covers.includes(cover)) continue;
      say(
        inside(given, 'shores', s, 'strips', nth, 'cover'),
        `There is no cover "${cover}" here.${perhaps(cover, covers)}`,
      );
    }
  }
  for (const [k, { covers: laid, shore, stands }] of ground.kinds.entries()) {
    const at = (...path: (string | number)[]) => inside(given, 'kinds', k, ...path);
    const along = ground.shores.find(({ name }) => name === shore);
    if (shore !== undefined && !along) {
      say(at('shore'), `There is no shore "${shore}" here.${perhaps(shore, shores)}`);
    }
    for (const [c, { cover, share }] of laid.entries()) {
      if (!covers.includes(cover)) {
        say(at('covers', c, 'cover'), `There is no cover "${cover}" here.${perhaps(cover, covers)}`);
      }
      if (c === 0 && share < 1)
        say(at('covers', c, 'share'), 'The first cover lies everywhere. Leave this out.');
    }
    const here = [...laid, ...(along?.strips ?? [])].map(({ cover }) => cover);
    for (const [s, { sort, on = [] }] of stands.entries()) {
      if (!sorts.includes(sort)) {
        say(at('stands', s, 'sort'), `Nothing here is of the sort "${sort}".${perhaps(sort, sorts)}`);
      }
      const strange = on.findIndex((cover) => !here.includes(cover));
      if (strange < 0) continue;
      say(at('stands', s, 'on', strange), `The cover "${on[strange]}" does not lie on this kind of ground.`);
    }
  }
  for (const { cover, path } of ground.land ? coversOfLand(ground.land) : []) {
    if (covers.includes(cover)) continue;
    say(inside(given, 'land', ...path), `There is no cover "${cover}" here.${perhaps(cover, covers)}`);
  }
  return ground;
}
