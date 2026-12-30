import { faultsOnWay, openedIn } from '../../contract/opened.ts';
import type { Reading } from '../../contract/reading.ts';
import type { Release } from '../../contract/release.ts';
import type { View } from '../../contract/view.ts';
import type { OpenView } from '../act/actions.ts';
import { beforeBranch, isDistant, isWaiting, onlyWhole, waitingIn } from '../brain/access.ts';
import { widthOfArrival } from '../brain/arrival.ts';
import type { Going } from './going.ts';
import { atBoundary, waitingFrame } from './navigation.ts';
import type { Parts } from './parts.ts';

type Known = Pick<Parts, 'wayTo' | 'moves'> & { readonly release: Omit<Release, 'clocks'> };

export const DISTANT = [
  { path: [], said: 'This body can only be seen from a distance. Choose another destination.' },
];
export const UNBORN = [{ path: [], said: 'This part of the release has not begun yet. Try a later date.' }];

const BAD_INTENT = [
  {
    path: ['intent'],
    said: 'Save a waiting destination with its visible surroundings while the way to it is closed.',
  },
];

/** A former stellar destination can open on its parent. No direct command or hidden target gets this exception. */
export function linkChange({ open, source }: OpenView, { navigation }: Known['release']) {
  if (source !== 'link' || !navigation) return;
  if (isDistant(navigation, open.chosen)) return 'parent';
  if (
    (open.picked && isDistant(navigation, open.picked)) ||
    (open.kept && isDistant(navigation, open.kept.thing))
  )
    return 'selection';
  return undefined;
}

/** Only the enclosing frame survives a change of subject. A surface pin or a click offset belongs to the old body. */
function redirected(action: OpenView, { release, wayTo }: Known): View | undefined {
  const { open } = action;
  const change = linkChange(action, release);
  if (!change) return open;
  const { picked, kept, ...rest } = open;
  const { navigation, ruler } = release;
  if (change === 'selection') {
    return {
      ...rest,
      ...(picked && !isDistant(navigation, picked) && { picked }),
      ...(kept && !isDistant(navigation, kept.thing) && { kept }),
    };
  }
  const way = wayTo(open.chosen);
  if (!way) return undefined;
  const parent = way.findLastIndex(({ id }) => !isDistant(navigation, id));
  if (parent < 0) return open;
  const id = way[parent]?.id;
  if (id === undefined) return open;
  const width = widthOfArrival(way.slice(0, parent + 1), open.date);
  return {
    release: open.release,
    chosen: id,
    pin: { follows: 'body' },
    angles: { stars: open.angles.stars },
    width: Math.min(ruler.largest, Math.max(width, open.width)),
    date: open.date,
    pace: open.pace,
    layers: open.layers,
    marks: open.marks,
  };
}

/** Both halves of a saved visit pass the same release, pin and access checks. Wait for their pages together. */
export function opened(action: OpenView, known: Known): Reading<Going> | undefined {
  const { release, wayTo } = known;
  const { navigation } = release;
  if (linkChange(action, release)) {
    const initial = openedIn(action.open, release);
    if (initial.faults) return initial;
  }
  const view = redirected(action, known);
  if (!view) return;
  const visible = checked(view, known);
  const { intent } = action;
  if (!intent || visible?.faults) {
    if (!visible || visible.faults) return visible;
    const value = atBoundary(visible.value, known);
    return value && { value };
  }
  const { full, view: target } = intent;
  if (
    !navigation ||
    target.release !== view.release ||
    (full !== undefined && (full < release.ruler.smallest || full > release.ruler.largest))
  )
    return { faults: BAD_INTENT };
  const requested = checked(target, known);
  if (!requested || requested.faults) return requested;
  const way = wayTo(target.chosen);
  if (!visible || !way) return;
  const wait = waitingIn(navigation, view, way);
  if (!wait || view.chosen !== wait.chosen) return { faults: BAD_INTENT };
  const dormant = { ...requested.value, ...(full !== undefined && { inFull: full }) };
  const frame = waitingFrame(visible.value.view, dormant, wait.width, known);
  if (!frame) return;
  // A visitor can zoom the surrounding view independently. Recover the width in metres
  // only when the saved picture agrees with the one obtained from the request.
  if (onlyWhole(navigation, view) && visible.value.view.width < known.moves.wholeRuler(view).smallest) {
    return { value: { ...frame, dormant } };
  }
  const same = frame.view.width === visible.value.view.width;
  return {
    value: { ...visible.value, ...(same && frame.inFull !== undefined && { inFull: frame.inFull }), dormant },
  };
}

/** No pages are needed to refuse an individual star. Other choices wait for the appropriate branch. */
function checked(view: View, { release, wayTo, moves }: Known): Reading<Going> | undefined {
  const { navigation } = release;
  if (
    isDistant(navigation, view.chosen) ||
    (view.picked && isDistant(navigation, view.picked)) ||
    (view.kept && isDistant(navigation, view.kept.thing))
  )
    return { faults: DISTANT };
  const reading = openedIn(view, release);
  if (reading.faults) return reading;
  const way = wayTo(view.chosen);
  const wayToKept = view.kept ? wayTo(view.kept.thing) : [];
  const wayToPicked = navigation && view.picked ? wayTo(view.picked) : [];
  if (!way || !wayToKept || !wayToPicked) return undefined;
  if (navigation && view.picked && !wayToPicked.length)
    return { faults: [{ path: ['picked'], said: 'Choose a selection in this release.' }] };
  if (
    navigation &&
    (beforeBranch(wayToPicked, view) ||
      beforeBranch(wayToKept, view) ||
      (view.picked && isWaiting(navigation, view.picked, view)) ||
      (view.kept && isWaiting(navigation, view.kept.thing, view)))
  ) {
    return { faults: UNBORN };
  }
  const faults = faultsOnWay(view, way, wayToKept);
  if (faults.length > 0) return { faults };
  const value = moves.widened(reading.value, view.date);
  return value && { value };
}
