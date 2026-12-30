import type { TimeEntry } from '../../contract/directory.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { isByFlow, isStill, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { LineOfTime, Shown } from '../../engine/act/notices.ts';
import {
  type Ages,
  agesOf,
  type Dated,
  localEarth,
  type Moment,
  momentAt,
  momentsOn,
  ticksOn,
} from './ages.ts';
import { byId, fitted, write } from './by-id.ts';
import { isAtEnd } from './ends.ts';
import { meant, meantOn } from './meant.ts';
import { isBackward } from './paces.ts';
import { type Period, periodBack, periodLine, periodOf, periodsIn } from './periods.ts';
import { stepAt } from './ruler.ts';
import { lengthInWords, roundLength, speedInWords, whenInWords } from './words.ts';

/* The foot of the page: what fills the picture, how large it is, when it is, and the line of time. */

export interface Foot {
  period(): Period | undefined;
  beforeTime(): void;
  opened(dated: Dated): void;
  /** What took place in the block. The line of time names what belongs to it. */
  happened(happened: readonly TimeEntry[]): void;
  shown(shown: Shown): void;
}

/** The scale is a line of a round length, and at the most so long, in pixels. */
const LONGEST = 190;
/** How far apart two dates on the line of time stand at the least, and how wide a letter of their words is, in pixels. */
const [BESIDE, A_LETTER] = [128, 5.5];
/** How far apart two marks for what has no room for its name stand at the least, in pixels. */
const A_MARK = 16;
/** How far one press of a key goes along the line of time, as a share of it. */
const [A_KEY, A_PAGE] = [1 / 200, 1 / 20];

export function makeFoot(place: HTMLElement, act: (action: Action) => void, reset: () => void): Foot {
  const [title, scale, bar] = [byId('title'), byId('scale-words'), byId('scale-bar')];
  const [moment, speed, back, flow] = [
    byId('moment'),
    byId('speed'),
    byId<HTMLButtonElement>('back'),
    byId<HTMLButtonElement>('flow'),
  ];
  const [line, here, ticks] = [byId('ages'), byId('date-here'), byId('ticks')];
  const [names, passing] = [byId('moments'), byId('happens')];
  const range = byId<HTMLSelectElement>('period');
  const waiting = byId('plate-wait');
  let periods: Period[] = [];
  let choice: string | undefined;
  let active: Period | undefined;
  let fixed = false;
  let deep: HTMLOptionElement | undefined;
  // A view first arriving in Deep time can have no explicit policy. Afterwards the engine keeps it through a drag.
  const beforeTime = () => {
    if (active?.label === 'Deep time' && last && !last.tracking)
      act({ follow: fixed ? 'coordinates' : 'land' });
  };
  let dated: Dated | undefined;
  let past: readonly TimeEntry[] = [];
  /** The last picture that was told of. */
  let last: Shown | undefined;
  /** The line that stands on the page, and the life that it was made from. */
  let drawn: Drawn | undefined;
  let date: ExactDate | undefined;
  // Crossing a birth can put another life in front. Until this pointer lets go,
  // a pixel must keep the date (and uncertainty) it had when the drag began.
  let held: { pointerId: number; line: Drawn; left: number; width: number; sent?: number } | undefined;
  let size = sizeNow();
  const resized = new ResizeObserver(() => {
    const next = sizeNow();
    if (size.across === next.across && size.down === next.down && size.line === next.line) return;
    size = next;
    drawn = undefined;
    if (last) foot.shown(last);
  });
  resized.observe(place);
  resized.observe(line);

  // Far from the ground there is no Earth timeline. Keep the escape from an offline lookup in reach.
  byId('use-coordinates').addEventListener('click', () => {
    if (last?.intentPending) act({ follow: 'coordinates' });
  });
  range.addEventListener('change', () => {
    if (!last) return;
    fixed = range.value === 'fixed';
    choice = fixed ? 'Deep time' : range.value;
    const next = periods.find((p) => p.label === choice);
    if (!isStill(last.view.pace)) act({ pace: STILL });
    reset();
    if (choice === 'Deep time') act({ follow: fixed ? 'coordinates' : 'land' });
    if (next && compareDates(last.view.date, next.from) < 0) act({ date: next.from });
    else foot.shown(last);
  });
  back.addEventListener('click', () => {
    beforeTime();
    act(active ? periodBack(active) : { glide: { pace: 'flow back' } });
  });
  flow.addEventListener('click', () => {
    beforeTime();
    act({ glide: { pace: active?.pace ?? 'flow' } });
  });
  const goTo = (x: number) => {
    if (!held || held.sent === x) return;
    held.sent = x;
    act(meantOn(held.line.ages, (x - held.left) / held.width, 1 / held.width));
  };
  let pending: number | undefined;
  let frame: number | undefined;
  const send = () => {
    if (pending !== undefined) goTo(pending);
    pending = frame = undefined;
  };
  line.addEventListener('pointerdown', ({ button, pointerId, clientX }) => {
    if (button !== 0 || held || !drawn) return;
    const { left, width } = line.getBoundingClientRect();
    if (width <= 0) return;
    held = { pointerId, line: drawn, left, width };
    if (last && !isStill(last.view.pace)) act({ pace: STILL });
    beforeTime();
    if (active) choice = active.label;
    line.setPointerCapture(pointerId);
    goTo(clientX);
  });
  line.addEventListener('pointermove', ({ pointerId, clientX }) => {
    if (held?.pointerId !== pointerId) return;
    pending = clientX;
    frame ??= requestAnimationFrame(send);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    line.addEventListener(end, ({ pointerId, clientX }) => {
      if (held?.pointerId !== pointerId) return;
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (end === 'pointerup') pending = clientX;
      send();
      held = undefined;
      // A paused picture may already have given its last notice.
      if (last) foot.shown(last);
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
    beforeTime();
    if (active) choice = active.label;
    if (last && !isStill(last.view.pace)) act({ pace: STILL });
    act(meantOn(drawn.ages, drawn.ages.shareOf(date) + by, 1 / Math.max(1, drawn.across)));
  });

  names.addEventListener('click', ({ target }) => {
    const moment = drawn?.offered[[...names.children].indexOf(target as Element)];
    if (!moment) return;
    // Time stands still there, so that somebody can look.
    act({ pace: STILL });
    beforeTime();
    act(meant(moment.date, moment.doubt));
  });

  const foot: Foot = {
    period: () => active,
    beforeTime,
    opened(given) {
      dated = given;
      periods = periodsIn(given.calendar);
      for (const { label } of periods) {
        const option = new Option(label, label);
        if (label === 'Deep time') {
          deep = option;
          option.title = 'Follow this land as the continents move';
        }
        range.add(option);
      }
      const stationary = new Option('Deep · fixed', 'fixed');
      stationary.title = 'Deep time at a fixed longitude and latitude';
      range.add(stationary);
    },
    happened(given) {
      past = given;
      drawn = undefined;
      // While the view stands still, no other picture comes that would bring the names onto the line.
      if (last) foot.shown(last);
    },
    shown(shown) {
      const fresh = last !== shown;
      last = shown;
      const { view, pace, around } = shown;
      const time = held?.line.given ?? shown.time;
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
      const earth = time?.of === 'block:cosmos/earth';
      if (!earth) {
        choice = undefined;
        fixed = false;
      }
      range.hidden = !earth;
      waiting.hidden = !shown.intentPending;
      if (!held) {
        active = earth ? periodOf(periods, view, choice) : undefined;
        // A link to fixed coordinates should offer the same choice as a visitor arriving from today.
        if (fresh && active?.label === 'Deep time') {
          if (shown.tracking) fixed = shown.tracking === 'coordinates';
          else if (!choice) fixed = view.pin.follows === 'place' && !view.pin.rides;
        }
        const seeking = shown.tracking === 'pending';
        const missing = shown.tracking === 'unavailable';
        const title = seeking
          ? 'Finding the plate before moving in time'
          : missing
            ? 'No mapped plate here. Holding longitude and latitude.'
            : 'Follow the land where plate outlines are available';
        const value = fixed && active?.label === 'Deep time' ? 'fixed' : (active?.label ?? 'all');
        if (deep) {
          const label =
            value !== 'Deep time'
              ? 'Deep time'
              : seeking
                ? 'Deep · loading'
                : missing
                  ? 'Deep · no plate'
                  : 'Deep time';
          if (deep.label !== label) deep.label = label;
        }
        range.title =
          active?.label === 'Deep time'
            ? fixed
              ? 'Keep longitude and latitude fixed'
              : title
            : 'Timeline range and playback speed';
        if (range.value !== value) range.value = value;
      }
      const reverse = isBackward(view.pace);
      write(flow, active ? 'Forward' : 'By itself');
      flow.setAttribute('aria-pressed', String(!active && view.pace === 'flow'));
      back.setAttribute('aria-pressed', String(reverse));
      flow.hidden = active ? !reverse : isStill(view.pace) || isByFlow(view.pace);
      back.disabled = isAtEnd(view.date, 'flow back', release);
      byId('now').hidden = compareDates(view.date, release.present) === 0;
      if (!time) return;
      const span = active && !held ? periodLine(time, active) : time;
      if (!drawn || !isSameLine(drawn.given, span) || drawn.across !== size.line) draw(span, dated);
      const gone = drawn?.ages.shareOf(view.date) ?? 0;
      const share = `${(100 * gone).toFixed(3)}%`;
      line.setAttribute('aria-valuenow', String(Math.round(100 * gone)));
      here.style.left = share;
      line.style.setProperty('--gone', share);
      const { name = '' } =
        momentAt(drawn?.moments ?? [], gone, localEarth(time.of, view.angles.ground, view.width)) ?? {};
      write(passing, name === words ? '' : name);
    },
  };
  return foot;

  /** Draws the line of another life. The mark on it goes to its new place gently, because the date has not changed. */
  function draw(given: LineOfTime, dated: Dated): void {
    const isOther = drawn !== undefined && drawn.given.of !== given.of;
    line.classList.toggle('other', isOther);
    if (isOther) setTimeout(() => line.classList.remove('other'), 400);
    const [ages, long] = [agesOf(given), Math.max(1, size.line)];
    const moments = momentsOn(given, ages, past);
    const room = { apart: BESIDE / long, letter: A_LETTER / long, mark: A_MARK / long };
    const { ticks: named, marks } = ticksOn(given, ages, dated, room, moments);
    const dates = named.filter(({ moment }) => !moment);
    for (const [at, tick] of fitted(ticks, dates.length, () => document.createElement('span')).entries()) {
      const { share = 0, words = '' } = dates[at] ?? {};
      write(tick, words);
      standAt(tick, share);
    }
    const offered = [...named.flatMap(({ moment }) => moment ?? []), ...marks];
    for (const [at, button] of fitted(names, offered.length, makeButton).entries()) {
      const moment = offered[at] as Moment;
      const isMark = marks.includes(moment);
      const { release, calendar } = dated;
      write(button, isMark ? '' : moment.name);
      standAt(button, moment.share);
      button.classList.toggle('mark', isMark);
      button.dataset.name = moment.name;
      // The name of a mark lies under it while a hand is on it. Close to an end of the line it moves in.
      const half = (moment.name.length * A_LETTER) / 2;
      const [before, after] = [moment.share * long, (1 - moment.share) * long];
      const aside = Math.max(0, half - before) - Math.max(0, half - after);
      button.style.setProperty('--aside', `${aside.toFixed(1)}px`);
      button.setAttribute('aria-label', `${moment.name}, ${whenInWords(moment.date, release, calendar)}`);
    }
    drawn = { ages, given, across: size.line, moments, offered };
  }

  /** Puts words under a place of the line. Those at an end of it lie wholly under the line. */
  function standAt(words: HTMLElement, share: number): void {
    words.style.left = `${(100 * share).toFixed(3)}%`;
    words.className = share === 0 ? 'first' : share === 1 ? 'last' : '';
  }

  function sizeNow() {
    return { across: place.clientWidth, down: place.clientHeight, line: line.clientWidth };
  }
}

/** The line of time as it stands on the page. */
interface Drawn {
  readonly ages: Ages;
  readonly given: LineOfTime;
  /** How long it was, in pixels. */
  readonly across: number;
  readonly moments: readonly Moment[];
  /** Those that have a button of their own, in the order of the buttons. */
  readonly offered: readonly Moment[];
}

function makeButton(): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  return button;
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
