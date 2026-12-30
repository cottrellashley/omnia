import type { Ruler } from '../../contract/release.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Around, Shown } from '../../engine/act/notices.ts';
import { byId, fitted, write } from './by-id.ts';
import { LIGHT_YEAR, lengthInWords } from './words.ts';

/*
 * A click on the ruler flies to a width, and a drag takes the picture along. While only the whole is
 * open, mark the available magnifications. Their positions stay still as the whole expands.
 */

/** Where a width stands on the ruler: 0 at its top, where the widest is, and 1 at its foot. */
export function shareOfWidth({ smallest, largest }: Ruler, width: number): number {
  if (largest === smallest) return 0;
  const share = Math.log(largest / width) / Math.log(largest / smallest);
  return Math.min(1, Math.max(0, share));
}

export function widthAtShare({ smallest, largest }: Ruler, share: number): number {
  if (share <= 0) return largest;
  if (share >= 1) return smallest;
  return largest * (smallest / largest) ** share;
}

/** The lengths that the ruler names, in metres. */
const NAMED = [
  ...[1e9, 1e6, 1e3, 1].map((count) => count * LIGHT_YEAR),
  ...[1e12, 1e9, 1e6, 1e3, 1, 1e-3, 1e-6, 1e-9, 1e-12, 1e-15, 1e-20, 1e-25, 1e-30, 1e-35],
];

/** A step on the way that the picture has come: the one that shows as wide a stretch as the picture, or nearly. */
export function stepAt(around: readonly Around[], width: number): Around | undefined {
  const farFrom = (step: Around) => Math.abs(Math.log(step.width / width));
  return underMiddle(around).sort((one, other) => farFrom(one) - farFrom(other))[0];
}

/** The steps that a zoom comes to, without the one that lies elsewhere on the globe. */
function underMiddle(around: readonly Around[]): Around[] {
  return around.filter(({ isElsewhere }) => !isElsewhere);
}

/** A length that is named so close to the width that the picture has makes room for that, in pixels. */
const UNDER = 15;
/** How far a hand may tremble on a click, in pixels. */
const TREMBLE = 3;
/** How much one press of a key goes along the ruler, as a factor of the width. */
const [A_KEY, A_PAGE] = [Math.SQRT2, 1000];

export interface RulerShown {
  opened(ruler: Ruler): void;
  shown(shown: Shown): void;
}

export function makeRuler(act: (action: Action) => void): RulerShown {
  const [line, here, readout, steps] = [
    byId('ruler'),
    byId('width-here'),
    byId('width-now'),
    byId('ruler-steps'),
  ];
  const side = byId('side');
  const marks = byId('ruler-marks');
  const closer = byId<HTMLButtonElement>('closer');
  const further = byId<HTMLButtonElement>('further');
  let full: Ruler | undefined;
  let range: number | undefined;
  /** Where each length that is named stands. */
  let shares: readonly number[] = [];
  let ruler: Ruler | undefined;
  /** Where the hand was that holds the ruler, and whether it has moved. */
  let hand: { y: number; readonly from: number; hasMoved: boolean } | undefined;

  const shareAt = (y: number) => {
    const { top, height } = line.getBoundingClientRect();
    return (y - top) / height;
  };
  line.addEventListener('pointerdown', ({ button, pointerId, clientY }) => {
    if (button !== 0) return;
    hand = { y: clientY, from: clientY, hasMoved: false };
    line.setPointerCapture(pointerId);
  });
  line.addEventListener('pointermove', ({ clientY }) => {
    if (!hand || !ruler || (!hand.hasMoved && Math.abs(clientY - hand.from) <= TREMBLE)) return;
    const [before, now] = [hand.y, clientY].map((y) => widthAtShare(ruler as Ruler, shareAt(y)));
    if (before && now && before !== now) act({ glide: { zoom: now / before } });
    hand = { ...hand, y: clientY, hasMoved: true };
  });
  line.addEventListener('pointerup', ({ clientY }) => {
    if (hand && !hand.hasMoved && ruler) act({ fly: { width: widthAtShare(ruler, shareAt(clientY)) } });
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    line.addEventListener(end, () => {
      hand = undefined;
    });
  }
  line.addEventListener('keydown', (event) => {
    if (ruler && range && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      act({ fly: { width: event.key === 'Home' ? ruler.largest : ruler.smallest } });
      return;
    }
    const times = {
      ArrowUp: A_KEY,
      ArrowDown: 1 / A_KEY,
      PageUp: A_PAGE,
      PageDown: 1 / A_PAGE,
    }[event.key];
    if (times === undefined) return;
    event.preventDefault();
    act({ glide: { zoom: times } });
  });

  return {
    opened(given) {
      full = given;
      ruler = undefined;
      hand = undefined;
    },
    shown({ view: { width }, around, wholeRuler }) {
      if (!full) return;
      const current = wholeRuler ?? full;
      const { smallest, largest } = current;
      const times = wholeRuler && largest / smallest;
      if (!ruler || times !== range) {
        hand = undefined;
        range = times;
        side.setAttribute('data-whole', String(!!wholeRuler));
        markLengths(current);
      }
      ruler = current;
      // A moving clock can round the final width a few ulps away from an end.
      const isClose = !!wholeRuler && width / smallest <= 1 + 1e-12;
      const isFar = !!wholeRuler && width / largest >= 1 - 1e-12;
      if (closer.disabled !== isClose) closer.disabled = isClose;
      if (further.disabled !== isFar) further.disabled = isFar;
      place(here, width, current);
      const share = shareOfWidth(ruler, width);
      const length = lengthInWords(width);
      const words = wholeRuler ? `${Number((largest / width).toFixed(2))}× · ${length}` : length;
      if (readout.textContent !== words) line.setAttribute('aria-valuetext', words);
      const value = (100 * (1 - share)).toFixed(2);
      if (line.getAttribute('aria-valuenow') !== value) line.setAttribute('aria-valuenow', value);
      write(readout, words);
      for (const [at, mark] of [...marks.children].entries()) {
        mark.classList.toggle('under', Math.abs((shares[at] ?? 0) - share) * line.clientHeight < UNDER);
      }
      const under = wholeRuler ? [] : underMiddle(around);
      for (const [at, notch] of fitted(steps, under.length, () => document.createElement('i')).entries()) {
        place(notch, under[at]?.width ?? width, current);
      }
    },
  };

  function markLengths(bounds: Ruler) {
    const { smallest, largest } = bounds;
    const lengths = range
      ? Array.from({ length: Math.ceil(Math.log2(range)) + 1 }, (_, index) =>
          Math.max(smallest, largest / 2 ** index),
        )
      : NAMED.filter((length) => length >= smallest && length <= largest);
    shares = lengths.map((length) => shareOfWidth(bounds, length));
    const all = fitted(marks, lengths.length, () => document.createElement('span'));
    for (const [at, mark] of all.entries()) {
      const length = lengths[at] ?? largest;
      write(mark, range ? `${Number((largest / length).toFixed(2))}×` : lengthInWords(length));
      place(mark, length, bounds);
    }
  }

  function place(mark: HTMLElement, width: number, bounds: Ruler): void {
    const top = `${(100 * shareOfWidth(bounds, width)).toFixed(3)}%`;
    if (mark.style.top !== top) mark.style.top = top;
  }
}
