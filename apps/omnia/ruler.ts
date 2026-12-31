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
  const outside = document.getElementById('world-zoom-slider');
  const notches = outside ? [steps, byId('world-zoom-steps')] : [steps];
  const tracks = [{ axis: line, marks: byId('ruler-marks'), divisions: byId('ruler-divisions'), height: 0 }];
  if (outside) {
    tracks.push({
      axis: outside,
      marks: byId('world-zoom-marks'),
      divisions: byId('world-zoom-divisions'),
      height: 0,
    });
  }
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
  let share = 0;
  const fitLabels = ({ marks, height }: (typeof tracks)[number]) => {
    if (!height) return;
    let previous = -Infinity;
    for (const [at, mark] of [...marks.children].entries()) {
      const row = (shares[at] ?? 0) * height;
      const crowded = row - previous < UNDER || Math.abs(row - share * height) < UNDER;
      mark.classList.toggle('under', crowded);
      if (!crowded) previous = row;
    }
  };

  for (const track of tracks) {
    const { axis } = track;
    // Opening an instrument may change its height without the picture moving.
    new ResizeObserver(() => {
      track.height = axis.clientHeight;
      fitLabels(track);
    }).observe(axis);

    const shareAt = (y: number) => {
      const { top, height } = axis.getBoundingClientRect();
      return (y - top) / height;
    };
    let hand: { id: number; y: number; from: number; moved: boolean } | undefined;
    axis.addEventListener('pointerdown', ({ button, pointerId, clientY }) => {
      if (button !== 0 || hand || !ruler) return;
      hand = { id: pointerId, y: clientY, from: clientY, moved: false };
      axis.setPointerCapture(pointerId);
    });
    axis.addEventListener('pointermove', ({ pointerId, clientY }) => {
      if (!hand || hand.id !== pointerId || !ruler) return;
      if (!hand.moved && Math.abs(clientY - hand.from) <= TREMBLE) return;
      const before = widthAtShare(ruler, shareAt(hand.y));
      const now = widthAtShare(ruler, shareAt(clientY));
      if (before !== now) act({ glide: { zoom: now / before } });
      hand.y = clientY;
      hand.moved = true;
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      axis.addEventListener(end, ({ pointerId, clientY }) => {
        if (!hand || hand.id !== pointerId) return;
        if (end === 'pointerup' && !hand.moved && ruler) {
          act({ fly: { width: widthAtShare(ruler, shareAt(clientY)) } });
        }
        hand = undefined;
      });
    }
    axis.addEventListener('keydown', (event) => {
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
  }

  return {
    opened(given) {
      ruler = given;
      const { smallest, largest } = given;
      const lengths = NAMED.filter((length) => length >= smallest && length <= largest);
      shares = lengths.map((length) => shareOfWidth(given, length));
      const first = Math.floor(Math.log10(largest));
      const count = first - Math.ceil(Math.log10(smallest)) + 1;
      for (const { axis, divisions, marks } of tracks) {
        // The slider counts powers of ten. Its spoken value gives the actual length.
        axis.setAttribute('aria-valuemin', String(Math.log10(smallest)));
        axis.setAttribute('aria-valuemax', String(Math.log10(largest)));
        for (const [at, mark] of fitted(divisions, count, () => document.createElement('i')).entries()) {
          place(mark, 10 ** (first - at));
        }
        const all = fitted(marks, lengths.length, () => document.createElement('span'));
        for (const [at, mark] of all.entries()) {
          const length = lengths[at] ?? largest;
          write(mark, shortLength(length));
          if (axis === outside) mark.dataset.length = lengthInWords(length);
          place(mark, length);
        }
      }
    },
    shown({ view: { width }, around: next }) {
      around = next;
      if (!ruler) return;
      place(here, width);
      const value = String(Math.log10(Math.min(ruler.largest, Math.max(ruler.smallest, width))));
      const words = lengthInWords(width);
      share = shareOfWidth(ruler, width);
      for (const track of tracks) {
        const { axis } = track;
        if (axis.getAttribute('aria-valuenow') !== value) axis.setAttribute('aria-valuenow', value);
        if (readout.textContent !== words) axis.setAttribute('aria-valuetext', words);
        fitLabels(track);
      }
      if (outside && outside.style.getPropertyValue('--at') !== here.style.top) {
        outside.style.setProperty('--at', here.style.top);
      }
      if (readout.textContent !== words) {
        write(readout, words);
        const label = shortLength(width);
        write(valueOnLine, label);
        if (outside) write(byId('world-zoom-value'), label);
      }
      const under = underMiddle(around);
      for (const group of notches) {
        for (const [at, notch] of fitted(group, under.length, () => document.createElement('i')).entries()) {
          place(notch, under[at]?.width ?? width);
        }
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
