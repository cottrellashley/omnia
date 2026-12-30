import type { Action, Glided, Zoom } from '../../engine/act/actions.ts';

/*
 * From what a hand does to actions: a drag, a pinch, a wheel, a click and the keys. Whatever moves the picture is asked for
 * as a glide, and the engine spreads it over the next pictures. So nothing jumps under a hand.
 */

export interface Hands {
  act(action: Action): void;
  /** The space bar lets time stand still, and run on again. */
  stopOrGoOn(): void;
  /**
   * A hand has gone down on the picture and come up again in the same place, in pixels of the page. It answers whether that
   * leads somewhere.
   */
  click(x: number, y: number): boolean;
  /** A hand has clicked twice, one right after the other. It answers the same. */
  doubleClick(x: number, y: number): boolean;
  /** Where in the picture a place on the page is. */
  spotAt(x: number, y: number): readonly [right: number, up: number];
  /** A hand that is not down goes over the picture. */
  pointAt(x: number, y: number): void;
  /** Enter flies to what is picked, and Escape lets go of it. */
  flyOrLetGo(what: 'fly' | 'let go'): void;
  /** A slash asks for a place or a moment by its name, and so does K with the key that a machine has for its commands. */
  find(): void;
}

/**
 * Follows every hand on the picture, the wheel all over the page, and the keys while no field has them. In a small window
 * what is written over the picture covers much of it, and the wheel zooms there as well.
 */
export function followHands(place: HTMLElement, hands: Hands): void {
  const { act, stopOrGoOn, flyOrLetGo } = hands;
  const glide = (glided: Glided) => act({ glide: glided });
  // Whoever goes from field to field with the Tab key comes to the picture as well, and leaves the fields by it.
  place.tabIndex = 0;
  const aim = aimOfWheel(hands);
  followPointers(place, { ...hands, ...aim.told }, glide);
  addEventListener(
    'wheel',
    (event) => {
      if (event.deltaY === 0 || (event.target !== place && isOnList(event))) return;
      // The browser would make its own page larger.
      event.preventDefault();
      glide({ zoom: 2 ** doublingsOf(event, place.clientHeight), ...aim.at(spotOf(event)) });
    },
    { passive: false },
  );
  addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    if (asksToFind(event)) {
      event.preventDefault();
      hands.find();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || isOnControl(event.target)) return;
    const way = KEYS.get(event.key);
    if (way) glide(way);
    else if (event.key === 'Enter') flyOrLetGo('fly');
    else if (event.key === 'Escape') flyOrLetGo('let go');
    else if (event.key !== ' ') return;
    else if (!event.repeat) stopOrGoOn();
    event.preventDefault();
  });
}

/**
 * Where a wheel zooms: at what the pointer is on. A hand that trembles goes on at the same spot, so that what lies there
 * stays the same.
 *
 * After a click that leads somewhere the wheel goes on into the middle, because what was clicked comes there. It does so until
 * the pointer goes elsewhere.
 */
function aimOfWheel({ spotAt, click, doubleClick }: Hands) {
  let [last, led]: [Spot | undefined, Spot | undefined] = [undefined, undefined];
  const leading = (click: Hands['click']) => (x: number, y: number) => {
    const leads = click(x, y);
    led = leads ? { x, y } : undefined;
    return leads;
  };
  return {
    told: { click: leading(click), doubleClick: leading(doubleClick) },
    at(now: Spot): Pick<Zoom, 'at'> {
      if (led && apart(led, now) <= TREMBLE) return {};
      led = undefined;
      if (!last || apart(last, now) > TREMBLE) last = now;
      return { at: spotAt(last.x, last.y) };
    },
  };
}

/** How many times wider one press of a key makes the picture, and how far it turns it, in widths of the picture. */
const [ZOOM_STEP, TURN_STEP] = [Math.SQRT2, 0.08];

/** What one press of a key does. An arrow takes the eye that way, so the picture goes the other way. */
const KEYS: ReadonlyMap<string, Glided> = new Map<string, Glided>([
  ['+', { zoom: 1 / ZOOM_STEP }],
  ['=', { zoom: 1 / ZOOM_STEP }],
  ['-', { zoom: ZOOM_STEP }],
  ['_', { zoom: ZOOM_STEP }],
  ['ArrowRight', { turn: [-TURN_STEP, 0] }],
  ['ArrowLeft', { turn: [TURN_STEP, 0] }],
  ['ArrowUp', { turn: [0, -TURN_STEP] }],
  ['ArrowDown', { turn: [0, TURN_STEP] }],
]);

/** A slash means itself in a field. */
function asksToFind({ key, ctrlKey, metaKey, altKey, target }: KeyboardEvent): boolean {
  if (altKey) return false;
  if (ctrlKey || metaKey) return key === 'k';
  const isInField =
    target !== null &&
    'closest' in target &&
    (target as Element).closest('input, select, textarea, [contenteditable]') !== null;
  return key === '/' && !isInField;
}

function isOnControl(target: EventTarget | null): boolean {
  const control = 'input, select, textarea, [contenteditable], button, a, summary, [role=slider]';
  return target !== null && 'closest' in target && (target as Element).closest(control) !== null;
}

/** Whether a wheel turns over a list that goes on beyond what is seen of it. That scrolls then, and the picture stays. */
function isOnList({ target, deltaX, deltaY }: WheelEvent): boolean {
  const isAcross = Math.abs(deltaX) > Math.abs(deltaY);
  for (let part = target instanceof Element ? target : null; part; part = part.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(part);
    const goesOn = isAcross ? part.scrollWidth > part.clientWidth : part.scrollHeight > part.clientHeight;
    if (goesOn && /auto|scroll/.test(isAcross ? overflowX : overflowY)) return true;
  }
  return false;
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

/** A hand that trembles no further than this, in pixels, clicks and does not drag. */
const TREMBLE = 4;

/** One pointer that is down turns the picture. Two pinch it. One that goes nowhere is a click. */
function followPointers(place: HTMLElement, hands: Hands, glide: (glided: Glided) => void): void {
  const down = new Map<number, Spot>();
  /** Where a pointer went down that has not moved yet. With a second one down there is no click. */
  let still: Spot | undefined;
  /** Where one came up again just now that had not moved. */
  let clicked: Spot | undefined;
  let firstWasClick = false;
  place.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    still = down.size === 0 ? spotOf(event) : undefined;
    down.set(event.pointerId, spotOf(event));
    place.setPointerCapture(event.pointerId);
  });
  place.addEventListener('pointermove', (event) => {
    const [before, now] = [down.get(event.pointerId), spotOf(event)];
    if (!before) {
      if (down.size === 0) hands.pointAt(now.x, now.y);
      return;
    }
    if (still && apart(still, now) <= TREMBLE) return;
    still = undefined;
    down.set(event.pointerId, now);
    const other = [...down].find(([id]) => id !== event.pointerId)?.[1];
    const glided = other
      ? pinched(apart(before, other), apart(now, other), hands.spotAt(...between(now, other)))
      : dragged(before, now, Math.min(place.clientWidth, place.clientHeight));
    if (glided) glide(glided);
  });
  place.addEventListener('pointerup', () => {
    clicked = still;
  });
  // A drag that returns to its origin can still count as a click to the browser.
  // Fly only when both releases were stationary. A drag followed by a tap picks once.
  place.addEventListener('click', ({ detail }) => {
    if (clicked && detail === 2 && firstWasClick) hands.doubleClick(clicked.x, clicked.y);
    else if (clicked && detail <= 2) hands.click(clicked.x, clicked.y);
    firstWasClick = detail === 1 && clicked !== undefined;
    clicked = undefined;
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    place.addEventListener(end, ({ pointerId }) => {
      still = undefined;
      down.delete(pointerId);
    });
  }
}

function spotOf({ clientX, clientY }: MouseEvent): Spot {
  return { x: clientX, y: clientY };
}

function apart(one: Spot, other: Spot): number {
  return Math.hypot(one.x - other.x, one.y - other.y);
}

/** The width of a picture is its short side. On a screen, down counts as more. */
function dragged(from: Spot, to: Spot, width: number): Glided | undefined {
  if (width === 0 || apart(from, to) === 0) return undefined;
  return { turn: [(to.x - from.x) / width, (from.y - to.y) / width] };
}

/** What lies in the middle between two fingers stays there. */
function pinched(before: number, now: number, at: readonly [number, number]): Glided | undefined {
  return before > 0 && now > 0 && before !== now ? { zoom: before / now, at } : undefined;
}

function between(one: Spot, other: Spot): [x: number, y: number] {
  return [(one.x + other.x) / 2, (one.y + other.y) / 2];
}
