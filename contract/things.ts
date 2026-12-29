import { type Effect, effect } from './effects.ts';
import { type Evidence, evidenceFor } from './evidence.ts';
import { type FillsFrom, type FillsInRecipe, fillsInRecipe, fillsOf, madeOfOnce } from './filled.ts';
import { type Growth, type GrowthInRecipe, growthInRecipe, growthOf } from './growth.ts';
import { type Id, id } from './names.ts';
import { type OwnFrame, type OwnFrameInRecipe, ownFrame, type Place, place } from './places.ts';
import { andThen, list, name, number, optional, type Reader, record, text, under, words } from './reading.ts';
import type { Terms } from './release.ts';
import { compareDates, type ExactDate } from './time/dates.ts';
import { type Flow, flowOf, type StepInRecipe, stepsInRecipe } from './time/flow.ts';
import type { DateWithDoubt } from './time/given.ts';
import { date, endsLater, type Life, life } from './time/life.ts';

/** What a recipe gives as the material of a thing where nothing is. So nothing that shows can be made of it. */
export const NOTHING = 'nothing';

/** Something that can be in the block: a galaxy, a planet, a town, a building. */
export interface Thing {
  readonly id: Id;
  readonly names: readonly NameByDate[];
  readonly life: Life;
  /** The thing that it lies inside. Only the root of the tree has none. */
  readonly parent?: Id;
  /** Where it is in its parent. Without this, it lies at the middle. */
  readonly place?: Place;
  /**
   * How far from its middle it reaches, by date. All that lies in it in space lies within that. A ball gives none, because
   * its phases say how large it is. Without one, it reaches as far as what lies in it.
   */
  readonly reach?: Growth;
  readonly frame: OwnFrame;
  /**
   * What it is made of, wherever none of its parts says otherwise. The word `nothing` says that nothing is there. Left
   * out, there is something, and nobody has said yet what.
   */
  readonly material?: string;
  /** Which of its states that is in. Without this, it is in the first one of its record. */
  readonly state?: string;
  /**
   * What fills it wherever none of its parts lies, in order of date: the young universe is a glow of plasma, and later it is
   * thin gas. It stands in the place of `material` where that changes.
   */
  readonly filledWith?: readonly FillsFrom[];
  /**
   * What it turned into when it ended. From then on, a view of it shows that in its place. Without this, the view stays
   * where the thing was, and shows what lies round it.
   */
  readonly becomes?: Id;
  readonly rank: number;
  /**
   * How fast time runs for it at each date of its life, while nobody has set a pace. A thing without a flow has that of
   * what it lies in. It says how the thing is best watched, and is no fact about it.
   */
  readonly flow?: Flow;
  /** What it changes in its parent, or in another thing in the same parent. */
  readonly effects: readonly Effect[];
  readonly evidence: readonly Evidence[];
  /** The telling of the past that it belongs to, so that rival ones can be held side by side. */
  readonly account: string;
}

/** What the recipe of a thing says. How a day turns the ground against the stars follows from other recipes too. */
export interface ThingInRecipe extends Omit<Thing, 'frame'> {
  readonly frame: OwnFrameInRecipe;
}

export function thing(terms: Terms): Reader<ThingInRecipe> {
  const fields = record<Omit<ThingInRecipe, keyof CountedFromTheStart> & CountedFromTheStart>({
    id: { field: 'thing', reader: id },
    names: names(terms),
    life: life(terms),
    parent: optional(id),
    place: optional(place(terms)),
    reach: optional(growthInRecipe(terms)),
    frame: optional(ownFrame(terms), {}),
    material: optional(name),
    state: optional(name),
    filledWith: optional(fillsInRecipe(terms)),
    becomes: optional(id),
    rank,
    flow: optional(stepsInRecipe(terms)),
    effects: optional(list(effect(terms), 0), []),
    evidence: evidenceFor(
      'names',
      'life',
      'parent',
      'place',
      'reach',
      'frame',
      'material',
      'state',
      'filled with',
      'becomes',
      'effects',
    ),
    account: optional(name, terms.account),
  });
  return andThen(fields, ({ flow, reach, filledWith, ...thing }, given) => {
    const { start } = thing.life;
    madeOfOnce({ ...thing, filledWith }, given);
    return {
      ...thing,
      ...(reach && { reach: growthOf(start, reach, under(given, 'reach')) }),
      ...(filledWith && { filledWith: fillsOf(start, filledWith, under(given, 'filled with')) }),
      ...(flow && { flow: flowOf(start, flow, under(given, 'flow')) }),
    };
  });
}

/** What a recipe may count from the start of the thing. */
interface CountedFromTheStart {
  readonly reach?: GrowthInRecipe;
  readonly filledWith?: FillsInRecipe;
  readonly flow?: readonly StepInRecipe[];
}

/** What something is called in one language, and from when to when it was called so. */
export interface NameByDate {
  readonly name: string;
  /** The short tag of the language. */
  readonly language: string;
  readonly start?: DateWithDoubt;
  readonly end?: DateWithDoubt;
}

/** What something is called on a date. Where no name of it holds then, it goes by the first that it has. */
export function nameOn(date: ExactDate, names: readonly NameByDate[]): string | undefined {
  const holds = names.find(({ start, end }) => {
    return (!start || compareDates(start.date, date) <= 0) && (!end || compareDates(date, end.date) < 0);
  });
  return (holds ?? names[0])?.name;
}

export function names(terms: Terms): Reader<readonly NameByDate[]> {
  return list(
    endsLater(
      record<NameByDate>({
        name: text,
        language: words(
          'the short tag of a language, as in en, la or zh-Hant',
          /^[a-z]{2,3}(?:-[A-Za-z\d]{2,8})*$/,
        ),
        start: optional(date(terms)),
        end: optional(date(terms)),
      }),
    ),
  );
}

/** How much a thing or a happening matters. */
export const rank = number('a whole number from 1 to 100, where 100 matters most', (rank) => {
  return Number.isInteger(rank) && rank >= 1 && rank <= 100;
});
