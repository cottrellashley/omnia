import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Navigation } from '../../contract/release.ts';
import { compareDates } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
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

/** A whole on its own can still turn, and its time can run either way. */
export function onlyWhole(navigation: Navigation | undefined, { date }: View): boolean {
  return navigation !== undefined && compareDates(date, navigation.wholeUntil) < 0;
}

/** Each branch immediately under the root opens at its own start, possibly later than the first one. */
export function beforeBranch(way: readonly Outside[], { date }: View): boolean {
  const branch = way[1];
  return branch !== undefined && compareDates(date, branch.life.start.date) < 0;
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
  let closed = onlyWhole(navigation, view);
  const id = (dormant?.view ?? view).chosen;
  if (!closed && id !== navigation.root) {
    const way = wayTo(id);
    if (!way) return undefined;
    closed = beforeBranch(way, view);
  }
  if (closed === Boolean(dormant)) return going;
  const {
    date,
    pace,
    angles: { stars },
  } = view;
  const now = { view, ...(run && { run }) };
  if (!dormant) {
    const { view: requested, inFull, place } = before ?? going;
    const whole: View = {
      release: view.release,
      chosen: navigation.root,
      pin: { follows: 'body' },
      angles: { stars },
      date,
      pace,
      width: ruler.largest,
      layers: view.layers,
      marks: [],
    };
    const wide = moves.widened(whole, date);
    return (
      wide && {
        ...altered(now, wide.view, moves),
        ...wide,
        dormant: { view: requested, ...(inFull !== undefined && { inFull }), ...(place && { place }) },
      }
    );
  }
  const from = { ...dormant.view, pace, angles: { ...dormant.view.angles, stars } };
  const dated = moves.dated(from, date);
  const awake = dated && movedTo({ ...dormant, view: from }, dated, moves);
  return awake && { ...altered(now, awake.view, moves), ...awake };
}
