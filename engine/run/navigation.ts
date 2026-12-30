import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Navigation } from '../../contract/release.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { widthOfArrival } from '../brain/arrival.ts';
import { acrossSky } from '../brain/sky.ts';
import { goesAlong } from '../brain/whole.ts';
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

type Visit = Pick<Parts, 'moves' | 'wayTo'> & { readonly release: NonNullable<Parts['release']> };

/** A parent is a minimum framing for a close destination. A view already looking out over it
 * keeps its own width. Always date that width from the request, never from a temporary parent. */
export function waitingFrame(
  view: View,
  request: Pick<Going, 'view' | 'inFull'>,
  minimum: number | undefined,
  { moves, release: { ruler } }: Visit,
) {
  const wanted = moves.widened({ ...view, width: request.view.width }, request.view.date, request.inFull);
  if (!wanted) return;
  if (minimum !== undefined && wanted.view.width >= minimum) return wanted;
  const width = Math.max(ruler.smallest, Math.min(minimum ?? ruler.largest, ruler.largest));
  const parent = moves.widened({ ...view, width }, view.date);
  if (!parent || minimum !== undefined) return parent;
  // Only a view following the expansion can stay as it is in the early whole. A view in
  // metres can be clipped to the very same width. Its full width distinguishes the two.
  const follows =
    goesAlong(wanted.view.width, parent.view.width) &&
    (wanted.inFull === undefined || goesAlong(wanted.inFull, ruler.largest));
  return follows ? wanted : parent;
}

/** A hand can explore the surrounding group while the destination waits. Zooming all
 * the way out sets the scale for the journey too. Express it at the saved date, so the
 * next crossing and a shared link both carry the new zoom with the original destination. */
export function afterZoom(before: Going, next: Going, { release, moves }: Visit): Going {
  const { dormant, view } = next;
  if (!dormant || view.width === before.view.width || view.chosen !== before.view.chosen) return next;
  const end = moves.widened({ ...view, width: release.ruler.largest }, view.date);
  if (!end || !goesAlong(view.width, end.view.width)) return next;
  const saved = moves.widened({ ...view, date: dormant.view.date }, view.date);
  if (!saved) return next;
  const { inFull: _, ...target } = dormant;
  return {
    ...next,
    dormant: {
      ...target,
      view: { ...target.view, width: saved.view.width },
      ...(saved.inFull !== undefined && { inFull: saved.inFull }),
    },
  };
}

/** For a request already looking out over its branch, preserve the direction in space.
 * A local visit instead inherits the angles of the surrounding view, including any turn. */
function lookingOut(way: readonly Outside[], request: Going, moves: Parts['moves']) {
  const branch = way[1];
  if (!branch) return false;
  // Compare at the opening, so stopping on a different date as the branch grows cannot
  // change the reference frame used for the same physical width.
  const opens = (way[2] ?? branch).life.start.date;
  const at = moves.widened({ ...request.view, date: opens }, request.view.date, request.inFull);
  return at && at.view.width >= widthOfArrival(way.slice(0, 2), opens);
}

/**
 * A visit crosses the boundary both in a single jump and in a run of pictures. Keep the requested view aside while
 * the eye travels with the whole. Coming back, go straight from that request to the new date by the usual rules for
 * pins and widths. A turn of the whole changes the side from which we return. No old flight or zoom resumes.
 */
export function atBoundary(going: Going, visit: Visit, before?: Going): Going | undefined {
  const { release, moves, wayTo } = visit;
  const { navigation } = release;
  if (!navigation || before?.view.date === going.view.date) return going;
  const { view, run, dormant } = going;
  const id = (dormant?.view ?? view).chosen;
  const alone = onlyWhole(navigation, view);
  const way = alone || id === navigation.root ? [] : wayTo(id);
  if (!way) return undefined;
  const wait = waitingIn(navigation, view, way);
  if (!wait && !dormant) return going;
  // An address for the early whole has no closer destination. A narrower width actually
  // visited before rewinding from an open branch is a real choice.
  if (wait && !dormant && id === navigation.root) {
    if (!before) return waitingFrame(view, going, undefined, visit);
    if (onlyWhole(navigation, before.view)) return going;
  }
  if (
    wait &&
    dormant &&
    wait.chosen === view.chosen &&
    (!alone || (before && onlyWhole(navigation, before.view)))
  )
    return going;
  const { date, pace } = view;
  const now = { view, ...(run && { run }) };
  const request = dormant ?? before ?? going;
  const chosen = wait?.chosen ?? id;
  const route = alone && chosen !== view.chosen ? wayTo(id) : way;
  if (!route) return;
  const { stars } = view.angles;
  const wideSky = chosen !== view.chosen && lookingOut(route, request, moves);
  if (wideSky === undefined) return;
  const arrival = (next: Going): Going => {
    const seen = wideSky ? acrossSky(route, view, next.view) : next.view;
    return { ...altered(now, seen, moves), ...next, view: seen };
  };
  if (wait) {
    const { view: requested, inFull, place, tracking } = request;
    const surroundings: View = {
      release: view.release,
      chosen,
      pin: { follows: 'body' },
      angles: { stars },
      date,
      pace,
      width: requested.width,
      layers: view.layers,
      marks: [],
    };
    const wide = waitingFrame(surroundings, request, wait.width, visit);
    return (
      wide &&
      arrival({
        ...wide,
        dormant: dormant ?? {
          view: requested,
          ...(inFull !== undefined && { inFull }),
          ...(place && { place }),
          ...(tracking && { tracking }),
        },
      })
    );
  }
  if (!dormant) return going;
  const from = { ...dormant.view, pace, angles: { ...dormant.view.angles, stars } };
  const dated = moves.dated(from, date);
  const awake = dated && movedTo({ ...dormant, view: from }, dated, moves);
  return awake && arrival(awake);
}
