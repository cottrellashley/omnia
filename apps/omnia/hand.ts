import type { Action } from '../../engine/act/actions.ts';

/* From what a hand does to actions: a drag, a pinch, a wheel and the keys. */

export interface Hands {
  act(action: Action): void;
  /** The space bar lets time stand still, and run on again. */
  stopOrGoOn(): void;
}

/** Follows every hand on the picture, and the keys while no field has them. */
export function followHands(place: HTMLElement, { act, stopOrGoOn }: Hands): void {
  const glide = makeGlide(act);
  // Whoever goes from field to field with the Tab key comes to the picture as well, and leaves the fields by it.
  place.tabIndex = 0;
  followPointers(place, act);
  place.addEventListener(
    'wheel',
    (event) => {
      // The browser would make its own page larger.
      event.preventDefault();
      glide({ doublings: doublingsOf(event, place.clientHeight) });
    },
    { passive: false },
  );
  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isOnControl(event.target)) return;
    const way = KEYS.get(event.key);
    if (way) glide(way);
    else if (event.key !== ' ') return;
    else if (!event.repeat) stopOrGoOn();
    event.preventDefault();
  });
}

/** What a hand has still to do to the picture. */
interface Way {
  /** How many times the picture doubles its width. Less than none goes in. */
  readonly doublings?: number;
  /** How far the hand goes, in widths of the picture. */
  readonly right?: number;
  readonly up?: number;
}

const [ZOOM_STEP, TURN_STEP] = [0.5, 0.08];

/** What one press of a key does. An arrow takes the eye that way, so the picture goes the other way. */
const KEYS: ReadonlyMap<string, Way> = new Map([
  ['+', { doublings: -ZOOM_STEP }],
  ['=', { doublings: -ZOOM_STEP }],
  ['-', { doublings: ZOOM_STEP }],
  ['_', { doublings: ZOOM_STEP }],
  ['ArrowRight', { right: -TURN_STEP }],
  ['ArrowLeft', { right: TURN_STEP }],
  ['ArrowUp', { up: -TURN_STEP }],
  ['ArrowDown', { up: TURN_STEP }],
]);

function isOnControl(target: EventTarget | null): boolean {
  const control = 'input, select, textarea, button, a, summary';
  return target !== null && 'closest' in target && (target as Element).closest(control) !== null;
}

/** For each pixel of a wheel the picture gets e to this power times as wide. A notch of a mouse is 100, and makes 4.9%. */
const WHEEL = 0.000477;
/** A pinch on a trackpad comes as a wheel too. It counts in hundredths, so that the picture goes with the fingers. */
const PINCH = 0.01;
/** Where a wheel counts in lines, a notch is three of them. */
const LINE = 33;

/** How many times a turn of the wheel doubles the width of the picture. */
export function doublingsOf(
  { deltaY, deltaMode, ctrlKey }: Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'ctrlKey'>,
  aPage: number,
): number {
  const pixels = deltaY * ([1, LINE, aPage][deltaMode] ?? 1);
  return (pixels * (ctrlKey ? PINCH : WHEEL)) / Math.LN2;
}

/** Where a pointer is, in pixels. */
interface Spot {
  readonly x: number;
  readonly y: number;
}

/** One pointer that is down turns the picture. Two pinch it. */
function followPointers(place: HTMLElement, act: Hands['act']): void {
  const down = new Map<number, Spot>();
  place.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    down.set(event.pointerId, spotOf(event));
    place.setPointerCapture(event.pointerId);
  });
  place.addEventListener('pointermove', (event) => {
    const before = down.get(event.pointerId);
    if (!before) return;
    const now = spotOf(event);
    down.set(event.pointerId, now);
    const other = [...down].find(([id]) => id !== event.pointerId)?.[1];
    const action = other
      ? pinched(apart(before, other), apart(now, other))
      : dragged(before, now, Math.min(place.clientWidth, place.clientHeight));
    if (action) act(action);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    place.addEventListener(end, ({ pointerId }) => down.delete(pointerId));
  }
}

function spotOf({ clientX, clientY }: PointerEvent): Spot {
  return { x: clientX, y: clientY };
}

function apart(one: Spot, other: Spot): number {
  return Math.hypot(one.x - other.x, one.y - other.y);
}

/** The width of a picture is its short side. On a screen, down counts as more. */
function dragged(from: Spot, to: Spot, width: number): Action | undefined {
  if (width === 0 || apart(from, to) === 0) return undefined;
  return { turn: [(to.x - from.x) / width, (from.y - to.y) / width] };
}

/** What lies between two fingers stays between them. */
function pinched(before: number, now: number): Action | undefined {
  return before > 0 && now > 0 && before !== now ? { zoom: before / now } : undefined;
}

/** How long it takes to do two thirds of what is left, in milliseconds. */
const GLIDE = 50;
/** What is this small is done at once. Nobody sees it. */
const LAST = 1e-3;

/**
 * Spreads steps over the next few refreshes. A notch of a wheel or the press of a key would make the picture jump if it
 * were done at once.
 */
function makeGlide(act: Hands['act']): (way: Way) => void {
  let toGo = { doublings: 0, right: 0, up: 0 };
  let isUnderWay = false;
  let last: number | undefined;
  return ({ doublings = 0, right = 0, up = 0 }) => {
    toGo = { doublings: toGo.doublings + doublings, right: toGo.right + right, up: toGo.up + up };
    if (isUnderWay) return;
    isUnderWay = true;
    requestAnimationFrame(step);
  };

  function step(now: number): void {
    // The first refresh has none before it to count from.
    const gone = now - (last ?? now - 1000 / 60);
    const isLast = Math.max(...Object.values(toGo).map(Math.abs)) < LAST;
    const share = isLast ? 1 : 1 - Math.exp(-gone / GLIDE);
    const { doublings, right, up } = toGo;
    if (doublings !== 0) act({ zoom: 2 ** (doublings * share) });
    if (right !== 0 || up !== 0) act({ turn: [right * share, up * share] });
    toGo = { doublings: doublings * (1 - share), right: right * (1 - share), up: up * (1 - share) };
    last = isLast ? undefined : now;
    isUnderWay = !isLast;
    if (isUnderWay) requestAnimationFrame(step);
  }
}
