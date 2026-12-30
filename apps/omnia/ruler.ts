import type { Ruler } from '../../contract/release.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Around, Shown } from '../../engine/act/notices.ts';
import { byId, fitted, write } from './by-id.ts';
import { LIGHT_YEAR, lengthInWords } from './words.ts';

/*
 * The ruler at the side of the page: all widths, from the observable universe at the top down to the Planck length. A click
 * flies to a width, and a drag takes the picture along.
 */

/** Where a width stands on the ruler: 0 at its top, where the widest is, and 1 at its foot. */
export function shareOfWidth({ smallest, largest }: Ruler, width: number): number {
  const share = Math.log(largest / width) / Math.log(largest / smallest);
  return Math.min(1, Math.max(0, share));
}

export function widthAtShare({ smallest, largest }: Ruler, share: number): number {
  return largest * (smallest / largest) ** Math.min(1, Math.max(0, share));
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
const UNDER = 19;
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
  const marks = byId('ruler-marks');
  const divisions = byId('ruler-divisions');
  const valueOnLine = byId('ruler-value');
  const target = byId('width-target');
  const destinations = byId('steps-around');
  let around: readonly Around[] = [];
  // Show where a destination lies before taking the flight. A user can also tab through the list.
  const preview = ({ target: button }: Event) => {
    if (!ruler || !(button instanceof HTMLButtonElement)) return;
    const step = around[[...destinations.children].indexOf(button)];
    if (!step) return;
    place(target, step.width);
    target.hidden = false;
  };
  for (const event of ['pointerover', 'focusin']) destinations.addEventListener(event, preview);
  for (const event of ['pointerleave', 'focusout', 'click']) {
    destinations.addEventListener(event, () => {
      target.hidden = true;
    });
  }

  /** Where each length that is named stands. */
  let shares: readonly number[] = [];
  let ruler: Ruler | undefined;
  /** Where the hand was that holds the ruler, and whether it has moved. */
  let hand: { y: number; readonly from: number; hasMoved: boolean } | undefined;

  // Opening Scale can give the ruler its height while the picture is completely still.
  let share = 0;
  let height = 0;
  const fitLabels = () => {
    if (!height) return;
    let previous = -Infinity;
    for (const [at, mark] of [...marks.children].entries()) {
      const row = (shares[at] ?? 0) * height;
      const crowded = row - previous < UNDER || Math.abs(row - share * height) < UNDER;
      mark.classList.toggle('under', crowded);
      if (!crowded) previous = row;
    }
  };
  new ResizeObserver(() => {
    height = line.clientHeight;
    fitLabels();
  }).observe(line);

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
    if (ruler && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      act({ fly: { width: event.key === 'Home' ? ruler.smallest : ruler.largest } });
      return;
    }
    const times = {
      ArrowUp: A_KEY,
      ArrowRight: A_KEY,
      ArrowDown: 1 / A_KEY,
      ArrowLeft: 1 / A_KEY,
      PageUp: A_PAGE,
      PageDown: 1 / A_PAGE,
    }[event.key];
    if (times === undefined) return;
    event.preventDefault();
    act({ glide: { zoom: times } });
  });

  return {
    opened(given) {
      ruler = given;
      const { smallest, largest } = given;
      // The slider counts powers of ten. Its spoken value gives the actual length.
      line.setAttribute('aria-valuemin', String(Math.log10(smallest)));
      line.setAttribute('aria-valuemax', String(Math.log10(largest)));
      const first = Math.floor(Math.log10(largest));
      const count = first - Math.ceil(Math.log10(smallest)) + 1;
      for (const [at, mark] of fitted(divisions, count, () => document.createElement('i')).entries()) {
        place(mark, 10 ** (first - at));
      }
      const lengths = NAMED.filter((length) => length >= smallest && length <= largest);
      shares = lengths.map((length) => shareOfWidth(given, length));
      const all = fitted(marks, lengths.length, () => document.createElement('span'));
      for (const [at, mark] of all.entries()) {
        const length = lengths[at] ?? largest;
        write(mark, shortLength(length));
        place(mark, length);
      }
    },
    shown({ view: { width }, around: next }) {
      around = next;
      if (!ruler) return;
      place(here, width);
      const value = String(Math.log10(Math.min(ruler.largest, Math.max(ruler.smallest, width))));
      if (line.getAttribute('aria-valuenow') !== value) line.setAttribute('aria-valuenow', value);
      const words = lengthInWords(width);
      if (readout.textContent !== words) {
        line.setAttribute('aria-valuetext', words);
        write(readout, words);
        write(valueOnLine, shortLength(width));
      }
      share = shareOfWidth(ruler, width);
      fitLabels();
      const under = underMiddle(around);
      for (const [at, notch] of fitted(steps, under.length, () => document.createElement('i')).entries()) {
        place(notch, under[at]?.width ?? width);
      }
    },
  };

  function place(mark: HTMLElement, width: number): void {
    const top = `${(100 * shareOfWidth(ruler as Ruler, width)).toFixed(3)}%`;
    if (mark.style.top !== top) mark.style.top = top;
  }
}

/** Only the narrow axis uses abbreviations. The headline and slider always give the full length. */
function shortLength(width: number) {
  return lengthInWords(width)
    .replace(/light years?$/, 'ly')
    .replace(' billion ', 'B ')
    .replace(' million ', 'M ');
}
