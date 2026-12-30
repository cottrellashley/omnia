import { afterEach, expect, test, vi } from 'vitest';
import { makeFoot } from '../../apps/omnia/foot.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { LineOfTime, Shown } from '../../engine/act/notices.ts';

const calendar = calendarOf({ name: 'gregorian', dayZero: '2000-01-01' }).value as Calendar;
const date = (day: number) => ({ day, nanoseconds: 0 });
const release = { start: date(-1024), present: date(0) };
const lineOf = (of: LineOfTime['of'], from = release.start): LineOfTime => ({
  of,
  from,
  to: release.present,
  within: [],
  flow: [{ date: from, pace: { days: 1, nanoseconds: 0 } }],
});
const whole = lineOf('block:made/all');
const part = lineOf('block:made/part', date(-512));

/** The page controls that the foot writes into, with a 1024-pixel line. */
class Control extends EventTarget {
  clientWidth = 1024;
  clientHeight = 450;
  left = 10;
  style = { left: '', setProperty() {} };
  classList = { toggle() {}, remove() {} };
  children: Control[] = [];
  get childElementCount() {
    return this.children.length;
  }
  get lastElementChild() {
    return { remove: () => this.children.pop() };
  }
  append(child: Control) {
    this.children.push(child);
  }
  add() {}
  setPointerCapture() {}
  setAttribute() {}
  getBoundingClientRect() {
    return { left: this.left, width: this.clientWidth };
  }
}

function page() {
  const [line, marker] = [new Control(), new Control()];
  const getElementById = (id: string) => (id === 'ages' ? line : id === 'date-here' ? marker : new Control());
  vi.stubGlobal('document', { getElementById, createElement: () => new Control() });
  vi.stubGlobal('Option', class {});
  let resize = () => {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(resized: () => void) {
        resize = resized;
      }
      observe() {}
    },
  );
  let frame: (() => void) | undefined;
  vi.stubGlobal('requestAnimationFrame', (tick: () => void) => {
    frame = tick;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    frame = undefined;
  });
  const flush = () => {
    const next = frame;
    frame = undefined;
    next?.();
  };
  const actions: Action[] = [];
  const foot = makeFoot(
    new Control() as unknown as HTMLElement,
    (action) => actions.push(action),
    () => {},
  );
  foot.opened({ calendar, release });
  function show(time: LineOfTime | undefined, day: number, running = false) {
    const pace = running ? { days: -1, nanoseconds: 0 } : STILL;
    foot.shown({
      view: { width: 1e25, date: date(day), pace, angles: { stars: [0, 0] } },
      time,
      pace,
      around: [],
    } as unknown as Shown);
  }
  function move(type: string, clientX: number, pointerId = 1) {
    line.dispatchEvent(Object.assign(new Event(type), { button: 0, clientX, pointerId }));
  }
  return { actions, line, marker, resize, flush, show, move };
}

afterEach(() => vi.unstubAllGlobals());

test('a single drag keeps its dates through changes of subject, layout and playback', () => {
  const { actions, line, marker, resize, flush, show, move } = page();
  show(whole, 0, true);
  move('pointerdown', 778);
  show(part, -256);
  expect(marker.style.left).toBe('75.000%');
  line.left = 30;
  line.clientWidth = 512;
  resize();
  move('pointermove', 650);
  flush();
  // The new clock may still be loading while the original line remains under the pointer.
  show(undefined, -384);
  expect(marker.style.left).toBe('62.500%');
  show(whole, -384);
  move('pointermove', 778);
  flush();
  show(part, -256);
  move('pointerup', 778);
  expect(actions).toEqual([
    { pace: STILL },
    { date: date(-256), doubt: { days: 1, nanoseconds: 0 } },
    { date: date(-384), doubt: { days: 1, nanoseconds: 0 } },
    { date: date(-256), doubt: { days: 1, nanoseconds: 0 } },
  ]);
  // No notice follows the release. The next drag uses the new line immediately.
  expect(marker.style.left).toBe('50.000%');
  move('pointerdown', 414);
  expect(actions.at(-1)).toMatchObject({ date: date(-128) });
});

test.for(['pointerup', 'pointercancel', 'lostpointercapture'])(
  '%s ends the captured drag exactly once',
  (end) => {
    const { actions, marker, flush, show, move } = page();
    show(whole, 0);
    move('pointerdown', 778);
    show(part, -256);
    move('pointerdown', 110, 2);
    move('pointermove', 110, 2);
    move('pointerup', 110, 2);
    move('pointermove', 650);
    move(end, end === 'pointerup' ? 522 : 0);
    move('lostpointercapture', 0);
    move('pointermove', 110);
    flush();
    expect(actions).toHaveLength(2);
    expect(actions[1]).toMatchObject({ date: date(end === 'pointerup' ? -512 : -384) });
    expect(marker.style.left).toBe('50.000%');
  },
);
