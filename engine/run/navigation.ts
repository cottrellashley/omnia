import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Navigation } from '../../contract/release.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { widthOfArrival } from '../brain/arrival.ts';
import { altered, type Going, movedTo } from './going.ts';
import type { Parts } from './parts.ts';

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
export function isWaiting(navigation: Navigation | undefined, id: Id, { date }: View): boolean {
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

/** A whole on its own can still turn, and its time can run either way. */
export function onlyWhole(navigation: Navigation | undefined, { date }: View): boolean {
  return navigation !== undefined && compareDates(date, navigation.wholeUntil) < 0;
}

/** Each branch immediately under the root opens at its own start, possibly later than the first one. */
export function beforeBranch(way: readonly Outside[], { date }: View): boolean {
  const branch = way[1];
  return branch !== undefined && compareDates(date, branch.life.start.date) < 0;
}

/** The first group on the way that is open, looking out from a waiting destination.
 * A direct child of the root always waits in the whole. A nested one can wait in its own cluster. */
export function waitingIn(navigation: Navigation, view: View, way: readonly Outside[]) {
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

/**
 * A visit crosses the boundary both in a single jump and in a run of pictures. Keep the requested view aside while
 * the eye travels with the whole. Coming back, go straight from that request to the new date by the usual rules for
 * pins and widths. A turn of the whole changes the side from which we return. No old flight or zoom resumes.
 */
export function atBoundary(
  going: Going,
  {
    release,
    moves,
    wayTo,
  }: Pick<Parts, 'moves' | 'wayTo'> & { readonly release: NonNullable<Parts['release']> },
  before?: Going,
): Going | undefined {
  const { navigation, ruler } = release;
  if (!navigation || before?.view.date === going.view.date) return going;
  const { view, run, dormant } = going;
  const id = (dormant?.view ?? view).chosen;
  const way = onlyWhole(navigation, view) || id === navigation.root ? [] : wayTo(id);
  if (!way) return undefined;
  const wait = waitingIn(navigation, view, way);
  if (!wait && !dormant) return going;
  // An address for the early whole has no closer destination. Clamp once, then let the camera follow
  // the expansion. A narrower width visited before rewinding from an open branch is a real choice.
  if (wait && !dormant && id === navigation.root) {
    if (!before) return moves.widened({ ...view, width: ruler.largest }, view.date);
    if (onlyWhole(navigation, before.view)) return going;
  }
  if (wait && dormant && wait.chosen === view.chosen) return going;
  const {
    date,
    pace,
    angles: { stars },
  } = view;
  const now = { view, ...(run && { run }) };
  if (wait) {
    const { view: requested, inFull, place, tracking } = before ?? going;
    const surroundings: View = {
      release: view.release,
      chosen: wait.chosen,
      pin: { follows: 'body' },
      angles: { stars },
      date,
      pace,
      width: Math.max(ruler.smallest, Math.min(wait.width ?? ruler.largest, ruler.largest)),
      layers: view.layers,
      marks: [],
    };
    const wide = moves.widened(surroundings, date);
    return (
      wide && {
        ...altered(now, wide.view, moves),
        ...wide,
        dormant: dormant ?? {
          view: requested,
          ...(inFull !== undefined && { inFull }),
          ...(place && { place }),
          ...(tracking && { tracking }),
        },
      }
    );
  }
  if (!dormant) return going;
  const from = { ...dormant.view, pace, angles: { ...dormant.view.angles, stars } };
  const dated = moves.dated(from, date);
  const awake = dated && movedTo({ ...dormant, view: from }, dated, moves);
  return awake && { ...altered(now, awake.view, moves), ...awake };
}
