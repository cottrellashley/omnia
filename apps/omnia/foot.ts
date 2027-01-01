import type { TimeEntry } from '../../contract/directory.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { isByFlow, isStill, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { LineOfTime, Shown } from '../../engine/act/notices.ts';
import { type Ages, agesOf, type Dated, type Moment, momentAt, momentsOn, ticksOn } from './ages.ts';
import { byId, fitted, write } from './by-id.ts';
import { isAtEnd } from './ends.ts';
import { meant, meantOn } from './meant.ts';
import { isBackward } from './paces.ts';
import { type Period, periodBack, periodLine, periodOf, periodsIn } from './periods.ts';
import { previewDates } from './preview.ts';
import { stepAt } from './ruler.ts';
import { lengthInWords, roundLength, speedInWords, whenInWords } from './words.ts';
import { worldTimeline } from './world-scales.ts';

/* The Time page and the shared readout of the view. */

export interface Foot {
  share(): number;
  seek(share: number, across: number): void;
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
const [BESIDE, A_LETTER] = [105, 6];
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
  const outside = document.getElementById('world-time-slider');
  const tracks = outside ? [line, outside] : [line];
  const [names, passing] = [byId('moments'), byId('happens')];
  const [events, count, pins] = [byId('time-events'), byId('moment-count'), byId('time-pins')];
  const preview = previewDates(line, names);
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
  let isHeld = false;
  let size = sizeNow();
  // Labels change the size of the boxes the picture avoids. Write them on
  // the next frame, outside the observer that is measuring those boxes.
  let resizeFrame: number | undefined;
  const resize = () => {
    resizeFrame = undefined;
    const next = sizeNow();
    if (size.across === next.across && size.down === next.down && size.line === next.line) return;
    size = next;
    drawn = undefined;
    if (last) foot.shown(last);
  };
  const resized = new ResizeObserver(() => {
    if (resizeFrame === undefined) resizeFrame = requestAnimationFrame(resize);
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
  function beginSeek() {
    if (last && !isStill(last.view.pace)) act({ pace: STILL });
    beforeTime();
    if (active) choice = active.label;
  }
  // Both tracks use the same dates. The uncertainty of a click depends on the width of the track it hit.
  for (const track of tracks) {
    let pointer: number | undefined;
    let pending: number | undefined;
    let frame: number | undefined;
    const seek = (x: number) => {
      const { left, width } = track.getBoundingClientRect();
      if (drawn && width > 0) act(meantOn(drawn.ages, (x - left) / width, 1 / width));
    };
    const send = () => {
      if (pending !== undefined) seek(pending);
      pending = frame = undefined;
    };
    track.addEventListener('pointerdown', ({ button, pointerId, clientX }) => {
      if (button !== 0 || isHeld || !drawn) return;
      beginSeek();
      isHeld = true;
      pointer = pointerId;
      track.setPointerCapture(pointerId);
      seek(clientX);
    });
    track.addEventListener('pointermove', ({ pointerId, clientX }) => {
      if (pointerId !== pointer) return;
      pending = clientX;
      frame ??= requestAnimationFrame(send);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      track.addEventListener(end, ({ pointerId }) => {
        if (pointerId !== pointer) return;
        if (frame !== undefined) cancelAnimationFrame(frame);
        send();
        pointer = undefined;
        isHeld = false;
      });
    }
    track.addEventListener('keydown', (event) => {
      if (event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) byId('pause').click();
        return;
      }
      const by = {
        ArrowRight: A_KEY,
        ArrowUp: A_KEY,
        ArrowLeft: -A_KEY,
        ArrowDown: -A_KEY,
        PageUp: A_PAGE,
        PageDown: -A_PAGE,
        Home: -1,
        End: 1,
      }[event.key];
      if (by === undefined || !drawn || !date) return;
      event.preventDefault();
      beginSeek();
      act(meantOn(drawn.ages, drawn.ages.shareOf(date) + by, 1 / Math.max(1, track.clientWidth)));
    });
  }

  function visit(moment: Moment) {
    // Time stands still there, so that somebody can look.
    act({ pace: STILL });
    beforeTime();
    act(meant(moment.date, moment.doubt));
  }
  const world = outside && worldTimeline(outside, range, visit);
  names.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return;
    const button = target.closest('button');
    const moment = button && drawn?.moments[[...names.children].indexOf(button)];
    if (moment) visit(moment);
  });

  const foot: Foot = {
    share: () => (drawn && date ? drawn.ages.shareOf(date) : 0),
    seek(share, across) {
      if (!drawn) return;
      beginSeek();
      act(meantOn(drawn.ages, share, 1 / Math.max(1, across)));
    },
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
      const { view, pace, around, time } = shown;
      if (!dated) return;
      const { release, calendar } = dated;
      date = view.date;
      write(title, stepAt(around, view.width)?.name ?? '');
      const aWidth = Math.max(1, Math.min(size.across, size.down));
      const length = roundLength((LONGEST / aWidth) * view.width);
      write(scale, lengthInWords(length));
      bar.style.width = `${((length / view.width) * aWidth).toFixed(2)}px`;

      const words = whenInWords(view.date, release, calendar, pace);
      if (moment.textContent !== words) {
        for (const track of tracks) track.setAttribute('aria-valuetext', words);
      }
      write(moment, words);
      const rate = speedInWords(pace, calendar);
      write(speed, rate);
      if (outside) {
        write(byId('world-time-value'), words);
        write(byId('world-time-speed'), rate);
        const play = byId('world-time-play');
        const pause = byId('pause');
        if (play.title !== pause.title) {
          play.title = pause.title;
          play.setAttribute('aria-label', pause.title);
          play.dataset.time = pause.dataset.time ?? 'still';
        }
      }
      const earth = time?.of === 'block:cosmos/earth';
      if (!earth) {
        choice = undefined;
        fixed = false;
      }
      range.hidden = !earth;
      waiting.hidden = !shown.intentPending;
      if (!isHeld) {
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
      world?.shown();
      byId('now').hidden = compareDates(view.date, release.present) === 0;
      if (!time) return;
      const span = active ? periodLine(time, active) : time;
      if (!drawn || !isSameLine(drawn.given, span) || drawn.across !== size.line) draw(span, dated);
      const gone = drawn?.ages.shareOf(view.date) ?? 0;
      const share = `${(100 * gone).toFixed(3)}%`;
      for (const track of tracks) {
        const value = String(Math.round(100 * gone));
        if (track.getAttribute('aria-valuenow') !== value) track.setAttribute('aria-valuenow', value);
        if (track.style.getPropertyValue('--gone') !== share) track.style.setProperty('--gone', share);
      }
      here.style.left = share;
      const current = momentAt(drawn?.moments ?? [], gone);
      write(passing, current && current.name !== words ? current.name : '');
      if (drawn && drawn.current !== current) {
        const index = current ? drawn.moments.indexOf(current) : -1;
        names.querySelector('[aria-current]')?.removeAttribute('aria-current');
        pins.querySelector('.active')?.classList.remove('active');
        if (index >= 0) {
          names.children[index]?.setAttribute('aria-current', 'time');
          pins.children[index]?.classList.add('active');
        }
        drawn.current = current;
      }
    },
  };
  return foot;

  /** Draws the line of another life. The mark on it goes to its new place gently, because the date has not changed. */
  function draw(given: LineOfTime, dated: Dated): void {
    const isOther = drawn !== undefined && drawn.given.of !== given.of;
    line.classList.toggle('other', isOther);
    if (isOther) setTimeout(() => line.classList.remove('other'), 400);
    const [ages, long] = [agesOf(given), Math.max(1, size.line)];
    // Put every event in the list even when several dates occupy the same pixel.
    const ranked = momentsOn(given, ages, past);
    world?.line(given, ages, dated, ranked);
    const moments = ranked.toSorted((a, b) => compareDates(a.date, b.date));
    const room = { apart: BESIDE / long, letter: A_LETTER / long, mark: 0 };
    const { ticks: dates } = ticksOn(given, ages, dated, room);
    for (const [at, tick] of fitted(ticks, dates.length, () => document.createElement('span')).entries()) {
      const { share = 0, words = '' } = dates[at] ?? {};
      write(tick, words);
      standAt(tick, share);
    }
    events.hidden = moments.length === 0;
    write(count, String(moments.length));
    const marks = fitted(pins, moments.length, () => document.createElement('i'));
    const buttons = fitted(names, moments.length, makeButton);
    for (const [at, moment] of moments.entries()) {
      const mark = marks[at];
      const button = buttons[at];
      if (!mark || !button) continue;
      standAt(mark, moment.share);
      const words = whenInWords(moment.date, dated.release, dated.calendar);
      write(button, moment.name);
      button.dataset.date = words;
      button.setAttribute('aria-label', `${moment.name}, ${words}`);
      button.removeAttribute('aria-current');
    }
    preview(ages, dated, moments);
    drawn = { ages, given, across: size.line, moments, current: undefined };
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
  current: Moment | undefined;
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
