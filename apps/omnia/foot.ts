import type { ExactDate } from '../../contract/time/dates.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { isByFlow, isStill } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { LineOfTime, Shown } from '../../engine/act/notices.ts';
import { type Ages, agesOf, type Dated, ticksOn } from './ages.ts';
import { byId, fitted, write } from './by-id.ts';
import { isAtEnd } from './ends.ts';
import { stepAt } from './ruler.ts';
import { lengthInWords, roundLength, speedInWords, whenInWords } from './words.ts';

/* The foot of the page: what fills the picture, how large it is, when it is, and the line of time. */

export interface Foot {
  opened(dated: Dated): void;
  shown(shown: Shown): void;
}

/** The scale is a line of a round length, and at the most so long, in pixels. */
const LONGEST = 190;
/** How far apart two dates on the line of time stand at the least, and how wide a letter of their words is, in pixels. */
const [BESIDE, A_LETTER] = [128, 5.5];
/** How far one press of a key goes along the line of time, as a share of it. */
const [A_KEY, A_PAGE] = [1 / 200, 1 / 20];

export function makeFoot(place: HTMLElement, act: (action: Action) => void): Foot {
  const [title, scale, bar] = [byId('title'), byId('scale-words'), byId('scale-bar')];
  const [moment, speed, back, flow] = [
    byId('moment'),
    byId('speed'),
    byId<HTMLButtonElement>('back'),
    byId<HTMLButtonElement>('flow'),
  ];
  const [line, here, ticks] = [byId('ages'), byId('date-here'), byId('ticks')];
  let dated: Dated | undefined;
  /** The line that stands on the page, and the life that it was made from. */
  let drawn: { readonly ages: Ages; readonly given: LineOfTime; readonly across: number } | undefined;
  let date: ExactDate | undefined;
  let isHeld = false;
  let size = sizeNow();
  addEventListener('resize', () => {
    size = sizeNow();
  });

  back.addEventListener('click', () => act({ glide: { pace: 'flow back' } }));
  flow.addEventListener('click', () => act({ glide: { pace: 'flow' } }));
  const goTo = (x: number) => {
    const { left, width } = line.getBoundingClientRect();
    if (drawn && width > 0) act({ date: drawn.ages.dateAt((x - left) / width) });
  };
  line.addEventListener('pointerdown', ({ button, pointerId, clientX }) => {
    if (button !== 0) return;
    isHeld = true;
    line.setPointerCapture(pointerId);
    goTo(clientX);
  });
  line.addEventListener('pointermove', ({ clientX }) => {
    if (isHeld) goTo(clientX);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    line.addEventListener(end, () => {
      isHeld = false;
    });
  }
  line.addEventListener('keydown', (event) => {
    const by = {
      ArrowRight: A_KEY,
      ArrowLeft: -A_KEY,
      PageUp: A_PAGE,
      PageDown: -A_PAGE,
      Home: -1,
      End: 1,
    }[event.key];
    if (by === undefined || !drawn || !date) return;
    event.preventDefault();
    act({ date: drawn.ages.dateAt(drawn.ages.shareOf(date) + by) });
  });

  return {
    opened(given) {
      dated = given;
    },
    shown({ view, pace, around, time }) {
      if (!dated) return;
      const { release, calendar } = dated;
      date = view.date;
      write(title, stepAt(around, view.width)?.name ?? '');
      const aWidth = Math.min(size.across, size.down);
      const length = roundLength((LONGEST / aWidth) * view.width);
      write(scale, lengthInWords(length));
      bar.style.width = `${((length / view.width) * aWidth).toFixed(2)}px`;

      const words = whenInWords(view.date, release, calendar, pace);
      if (moment.textContent !== words) line.setAttribute('aria-valuetext', words);
      write(moment, words);
      write(speed, speedInWords(pace, calendar));
      const isByItself = isByFlow(view.pace);
      flow.setAttribute('aria-pressed', String(view.pace === 'flow'));
      back.setAttribute('aria-pressed', String(view.pace === 'flow back'));
      flow.hidden = isStill(view.pace) || isByItself;
      back.disabled = isAtEnd(view.date, 'flow back', release);
      byId('now').hidden = compareDates(view.date, release.present) === 0;
      if (!time) return;
      if (!drawn || !isSameLine(drawn.given, time) || drawn.across !== size.line) draw(time, dated);
      const share = `${(100 * (drawn?.ages.shareOf(view.date) ?? 0)).toFixed(3)}%`;
      here.style.left = share;
      line.style.setProperty('--gone', share);
    },
  };

  /** Draws the line of another life. The mark on it goes to its new place gently, because the date has not changed. */
  function draw(given: LineOfTime, dated: Dated): void {
    const isOther = drawn !== undefined && drawn.given.of !== given.of;
    line.classList.toggle('other', isOther);
    if (isOther) setTimeout(() => line.classList.remove('other'), 400);
    const ages = agesOf(given);
    drawn = { ages, given, across: size.line };
    const long = Math.max(1, size.line);
    const named = ticksOn(given, ages, dated, { apart: BESIDE / long, letter: A_LETTER / long });
    for (const [at, tick] of fitted(ticks, named.length, () => document.createElement('span')).entries()) {
      const { share = 0, words = '' } = named[at] ?? {};
      write(tick, words);
      tick.style.left = `${(100 * share).toFixed(3)}%`;
      tick.className = share === 0 ? 'first' : share === 1 ? 'last' : '';
    }
  }

  function sizeNow() {
    return { across: place.clientWidth, down: place.clientHeight, line: line.clientWidth };
  }
}

/** Whether two lines go over the same life. A page gets each one anew with every picture. */
function isSameLine(one: LineOfTime, other: LineOfTime): boolean {
  return (
    one.of === other.of &&
    one.flow.length === other.flow.length &&
    compareDates(one.from, other.from) === 0 &&
    compareDates(one.to, other.to) === 0
  );
}
