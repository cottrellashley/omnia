import { afterEach, expect, test, vi } from 'vitest';
import { makePanel } from '../../apps/omnia/panel.ts';
import { BROKEN } from '../../apps/omnia/words.ts';
import { STILL } from '../../contract/time/pace.ts';
import { WINDOW } from '../brain/views.ts';
import { tinyWorld } from '../worlds/worlds.ts';

const { release } = tinyWorld('one');
const fault = (said: string) => ({ path: [], said });

/** Count changes to the alert, including replacing a line with the very same words. */
class Control extends EventTarget {
  value = '';
  textContent = '';
  dataset = {};
  attributes = new Map<string, string>();
  children: Control[] = [];
  changes = 0;
  remove = () => {};
  setAttribute(key: string, value: string) {
    this.attributes.set(key, value);
  }
  append(...children: Control[]) {
    this.changes++;
    for (const child of children) {
      child.remove = () => {
        this.changes++;
        this.children.splice(this.children.indexOf(child), 1);
      };
      this.children.push(child);
    }
  }
  replaceChildren(...children: Control[]) {
    this.children = [];
    this.append(...children);
  }
}

function page() {
  vi.useFakeTimers();
  const all = new Map<string, Control>();
  const get = (id: string) => {
    const item = all.get(id) ?? new Control();
    all.set(id, item);
    return item;
  };
  vi.stubGlobal('document', { getElementById: get, createElement: () => new Control() });
  const panel = makePanel({
    act() {},
    stopOrGoOn() {},
    going: () => 'flow',
    linkNow: () => '',
    paint() {},
  });
  panel.opened(release);
  const alert = get('wrong');
  const say = () => alert.children.map(({ textContent }) => textContent);
  const refuse = (number: number, ...reasons: string[]) =>
    panel.refused({
      refused: { glide: { zoom: 1 / number } },
      number,
      why: reasons.map(fault),
    });
  let picture = 0;
  const show = (...done: number[]) =>
    panel.shown({
      picture: ++picture,
      names: [],
      around: [],
      quality: WINDOW.quality,
      view: release.firstView,
      chosen: { state: 'there', about: release.firstView.chosen },
      pace: STILL,
      settled: 'yes',
      done,
    });
  return { panel, alert, get, say, refuse, show };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('a held gesture announces one warning until a newer action works', () => {
  const { alert, say, refuse, show } = page();
  const reason = 'Only the whole is open on this date. Turn it or change the time.';
  for (let n = 1; n <= 500; n++) refuse(n, reason, reason);
  expect(say()).toEqual([`That could not be done. ${reason}`]);
  expect(alert.attributes.get('aria-atomic')).toBe('false');
  expect(alert.attributes.get('aria-relevant')).toBe('additions');
  show();
  show(1, 499);
  expect(alert.changes).toBe(1);
  show(501);
  expect(say()).toEqual([]);
  refuse(502, reason);
  expect(say()).toEqual([`That could not be done. ${reason}`]);
});

test('different gesture failures stay bounded without losing link faults or collecting old warnings', () => {
  const { panel, alert, say, refuse, show } = page();
  panel.warn('Opening another world.');
  panel.wrongLink([fault('Unknown id.'), fault('Invalid width.')]);
  const warnings = [
    'Opening another world.',
    'The link could not be opened, so this is the first view.',
    'Unknown id. Invalid width.',
  ];
  expect(say()).toEqual(warnings);
  for (let n = 1; n <= 100; n++) refuse(n, `Reason ${n}.`);
  expect(say()).toEqual([
    ...warnings,
    'That could not be done. Reason 99.',
    'That could not be done. Reason 100.',
  ]);
  const changes = alert.changes;
  refuse(101, 'Reason 99.');
  refuse(102);
  expect(alert.changes).toBe(changes);
  show(103);
  expect(say()).toEqual(warnings);
  panel.forget();
  expect(say()).toEqual([]);
  for (let n = 1; n <= 100; n++) panel.warn(`Notice ${n}.`);
  expect(say()).toEqual(['Notice 99.', 'Notice 100.']);
});

test('a rejected id stays editable and the chip, network and engine can report independent failures', () => {
  const { panel, get, say, alert, show } = page();
  panel.refused({ refused: { choose: 'block:made/lost' }, number: 1, why: [fault('Unknown id.')] });
  show(2);
  expect(get('thing').value).toBe('block:made/lost');
  expect(say()).toEqual(['That thing could not be chosen.', 'Unknown id.']);
  get('pause').dispatchEvent(new Event('click'));
  expect(say()).toEqual([]);
  panel.line({ line: 'dead', why: 'Offline.' });
  panel.chip({ chip: 'misused', why: 'Reset.' });
  panel.broken('Engine failure.');
  const changes = alert.changes;
  panel.broken('Engine failure.');
  expect(alert.changes).toBe(changes);
  expect(say()).toEqual([BROKEN, 'Engine failure.']);
  expect(get('line').textContent).toContain('Offline.');
  expect(get('chip').textContent).toContain('Reset.');
});
