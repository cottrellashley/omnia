import type { ContentHeader, PageAddress, PageLink, PageName } from '../../contract/pages.ts';
import { changedPieces, hashOf } from '../pieces.ts';
import type { Shelf } from '../shelf.ts';
import type { Crew } from './crew.ts';
import type { Gave, Given, StepName } from './steps.ts';

/** What a cook leaves behind for the next one: what everything was made from, and what the long steps gave. */
export interface CookRecord {
  /** Which cook it was. What another one made may differ, so nothing of it is used again. */
  readonly cook: string;
  /** A hash of every piece of the recipes. */
  readonly pieces: Readonly<Record<string, string>>;
  /** Every page, in an order in which each stands after all that it was made from. */
  readonly makings: readonly Making[];
  /** What each long step gave, by the hash of what it was given. */
  readonly steps: Readonly<Record<string, unknown>>;
}

/** Some pages of one sort, and what they were made from: pieces of recipes, and other pages. */
export interface Making {
  readonly sort: ContentHeader['holds'] | PageAddress['holds'];
  readonly pages: readonly PageName[];
  readonly from: readonly string[];
}

/** The pieces of the recipes that another cook was made from, or that have changed since it. */
export function changesSince(before: CookRecord, now: CookRecord): readonly string[] {
  return changedPieces(before.pieces, now.pieces);
}

/** Every page that a change in these pieces can reach. No other page of the cook differs from what it was before. */
export function reachedFrom({ makings }: CookRecord, changed: readonly string[]): ReadonlySet<PageName> {
  const reached = new Set(changed);
  const pages = new Set<PageName>();
  for (const { pages: made, from } of makings) {
    if (!from.some((source) => reached.has(source))) continue;
    for (const page of made) {
      reached.add(page);
      pages.add(page);
    }
  }
  return pages;
}

/** Does a long step, or remembers what it gave. */
export interface Memory {
  work<Name extends StepName>(name: Name, given: Given<Name>): Promise<Gave<Name>>;
  /** What was done or remembered since the start, for the next cook to remember. */
  steps(): Readonly<Record<string, unknown>>;
}

/**
 * A crew that does no step twice, neither in this cook nor after an earlier one. A step is remembered only while all of
 * every page that it made is still on the shelf.
 */
export function rememberedBy(crew: Crew, shelf: Shelf, before: CookRecord | undefined): Memory {
  const asked = new Map<string, Promise<unknown>>();
  const gave = new Map<string, unknown>();

  async function doOnce<Name extends StepName>(name: Name, given: Given<Name>, key: string) {
    const known = before?.steps[key] as Gave<Name> | undefined;
    if (known !== undefined && isOnShelf(known, shelf)) return known;
    const done = await crew.work(name, given);
    for (const file of done.files) shelf.put(file);
    return done.gave;
  }

  return {
    async work<Name extends StepName>(name: Name, given: Given<Name>) {
      const key = hashOf([name, given]);
      const answer = (asked.get(key) as Promise<Gave<Name>> | undefined) ?? doOnce(name, given, key);
      asked.set(key, answer);
      gave.set(key, await answer);
      return answer;
    },
    // The steps are done in no fixed order, and the same cook leaves the same record.
    steps: () => Object.fromEntries([...gave].sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}

/** Whether the pages that a step made are there, and none was cut short. */
function isOnShelf(gave: Gave<StepName>, shelf: Shelf): boolean {
  return madeBy(gave).every(({ page, bytes }) => shelf.bytes(page) === bytes);
}

/** The pages that a step made. One that gives only an answer, or that found a fault, has made none. */
function madeBy(gave: Gave<StepName>): readonly PageLink[] {
  if (typeof gave === 'number') return [];
  if ('tiles' in gave) return gave.tiles;
  if ('inside' in gave) return gave.earlier?.levels.flat() ?? [];
  return 'page' in gave ? [gave] : [];
}
