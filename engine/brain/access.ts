import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Navigation } from '../../contract/release.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { widthOfArrival } from './arrival.ts';

/** Only a release that names distant bodies needs the index. */
const DISTANT = new WeakMap<Navigation, ReadonlySet<Id>>();

export function isDistant(navigation: Navigation | undefined, id: Id): boolean {
  if (!navigation) return false;
  let bodies = DISTANT.get(navigation);
  if (!bodies) {
    bodies = new Set(navigation.distantBodies);
    DISTANT.set(navigation, bodies);
  }
  return bodies.has(id);
}

const LATER = new WeakMap<Navigation, ReadonlyMap<Id, ExactDate>>();

/** Searches and clicks must agree before a child page is resident and after it arrives. */
export function isWaiting(navigation: Navigation | undefined, id: Id, { date }: Pick<View, 'date'>): boolean {
  if (!navigation?.later) return false;
  let starts = LATER.get(navigation);
  if (!starts) {
    const index = new Map<Id, ExactDate>();
    for (const { ids, from } of navigation.later) for (const id of ids) index.set(id, from);
    starts = index;
    LATER.set(navigation, starts);
  }
  const from = starts.get(id);
  return from !== undefined && compareDates(date, from) < 0;
}

/** Only the growing whole can be framed before the first branch opens. */
export function onlyWhole(navigation: Navigation | undefined, { date }: Pick<View, 'date'>): boolean {
  return navigation !== undefined && compareDates(date, navigation.wholeUntil) < 0;
}

/** Each branch immediately under the root opens at its own start, possibly later than the first one. */
export function beforeBranch(way: readonly Outside[], { date }: Pick<View, 'date'>): boolean {
  const branch = way[1];
  return branch !== undefined && compareDates(date, branch.life.start.date) < 0;
}

/** The first group on the way that is open, looking out from a waiting destination.
 * A direct child of the root always waits in the whole. A nested one can wait in its own cluster. */
export function waitingIn(navigation: Navigation, view: Pick<View, 'date'>, way: readonly Outside[]) {
  if (onlyWhole(navigation, view) || beforeBranch(way, view)) return { chosen: navigation.root };
  const target = way.at(-1);
  if (!target || !isWaiting(navigation, target.id, view)) return undefined;
  const first = way.findIndex(({ id }) => isWaiting(navigation, id, view));
  const ancestors = way.slice(0, first);
  const parent = ancestors.findLastIndex(({ id }) => !isDistant(navigation, id));
  const chosen = ancestors[parent]?.id;
  if (!chosen || chosen === navigation.root) return { chosen: navigation.root };
  return { chosen, width: widthOfArrival(ancestors.slice(0, parent + 1), view.date) };
}
