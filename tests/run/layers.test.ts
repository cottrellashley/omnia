import { afterEach, expect, test, vi } from 'vitest';
import { linkOf, readLink } from '../../contract/link.ts';
import { addSpan } from '../../contract/time/dates.ts';
import type { Move } from '../../engine/act/actions.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { filesOf, worldIn } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { Visitor } from './visitor.ts';
import { asked, walk } from './walk.ts';

// A second layer to ask for beside the one that comes and goes on the first globe.
const WORLD = worldIn([
  ...filesOf('one'),
  {
    path: 'routes.yaml',
    text: `
part: map on a globe
name: routes
of: block:one/home
detail: 100000
life: { start: 1100 }
layers:
  - name: paths
    look: plain
    shown: when asked
    change: jumps
    keys: [{ shapes: [{ plate: none, outline: [[1, 2], [6, 1], [4, 6]] }] }]
evidence: [{ source: block:one/made-up, sure: made up }]
`,
  },
]);

const FIRST = WORLD.release.firstView;
const BOTH = ['borders', 'paths'];
const TOWN = 'block:one/town';

afterEach(() => vi.unstubAllGlobals());

test('a layer choice changes only the layers and follows the view into a link', () => {
  const view = { ...FIRST, picked: TOWN, marks: [{ thing: TOWN, style: 'ring' }] };
  const visit = walk({ world: WORLD, from: { view } });
  for (const [at, layers] of [BOTH, ['paths'], []].entries()) {
    const next = visit.next([asked(at + 1, { layers })]);
    expect(next).toMatchObject({ done: [at + 1], refused: [], hasJumped: false });
    expect(visit.view).toEqual({ ...view, layers });
    expect(readLink(linkOf(visit.view))).toEqual({ value: visit.view });
  }
});

test('even one unknown or permanent layer refuses the whole choice', () => {
  const view = { ...FIRST, layers: BOTH };
  const visit = walk({ world: WORLD, from: { view } });
  for (const [at, wrong] of ['unknown', 'land'].entries()) {
    const next = visit.next([asked(at + 1, { layers: ['borders', wrong] })]);
    expect(next.done).toEqual([]);
    expect(next.refused).toMatchObject([{ number: at + 1, why: [{ path: ['layers', wrong] }] }]);
    expect(visit.view).toBe(view);
  }
});

test('a view that waits opens with the latest choice, and a later link has its own', () => {
  const visit = walk({ world: WORLD, unknown: [TOWN], from: { view: FIRST } });
  const open = { ...FIRST, chosen: TOWN, width: 1200 };
  const waiting = visit.next([asked(1, { open }), asked(2, { layers: BOTH })]);
  expect(waiting).toMatchObject({ done: [2], refused: [], visit: { view: { ...FIRST, layers: BOTH } } });
  const layers = ['paths'];
  const next = visit.next([asked(3, { layers }), asked(4, { layers: ['unknown'] })]);
  expect(next).toMatchObject({ done: [3], refused: [{ number: 4 }] });
  visit.learns(TOWN);
  expect(visit.next()).toMatchObject({ done: [1], refused: [], visit: { view: { ...open, layers } } });
  visit.next([asked(5, { open: FIRST })]);
  expect(visit.view).toEqual(FIRST);
});

test('an answer made too late by a layer choice cannot displace the view restored after a breakdown', () => {
  const visit = walk({ world: WORLD, unknown: [TOWN], from: { view: FIRST, picture: 7, touched: 7 } });
  const open = { ...FIRST, chosen: TOWN };
  visit.next([asked(1, { open }, 7), asked(2, { layers: BOTH })]);
  const restored = walk({ world: WORLD, from: { picture: 8, touched: 8 } });
  const next = restored.next([asked(0, { open: visit.view }), ...visit.now.waits]);
  expect(next.done).toEqual([0]);
  expect(next.refused).toMatchObject([{ number: 1, refused: { open } }]);
  expect(restored.view).toEqual(visit.view);
});

test('a queued choice of a thing still runs after the layers change', () => {
  const visit = walk({ world: WORLD, unknown: [TOWN], from: { view: FIRST } });
  visit.next([asked(1, { choose: TOWN })]);
  expect(visit.next([asked(2, { layers: BOTH })])).toMatchObject({ done: [2], refused: [] });
  visit.learns(TOWN);
  expect(visit.next()).toMatchObject({ done: [1], visit: { view: { chosen: TOWN, layers: BOTH } } });
});

test.for<Move>([{ fly: { to: TOWN } }, { glide: { zoom: 0.1, at: [0.2, 0.1] } }])(
  'the eye and the clock go on exactly as before during %j',
  (move) => {
    const visit = walk({ world: WORLD });
    visit.next([asked(1, { pace: { days: -1, nanoseconds: 0 } }), asked(2, move)]);
    const other = walk({ world: WORLD, from: visit.now });
    const changed = visit.next([asked(3, { layers: BOTH })]);
    expect(changed).toMatchObject({ done: [3], refused: [], hasJumped: false });
    if ('fly' in move) expect(visit.now.flight?.flight.end.layers).toEqual(BOTH);
    other.next();
    for (let at = 0; at < 240; at += 1) {
      expect(visit.view).toEqual({ ...other.view, layers: BOTH });
      expect(visit.now.run).toEqual(other.now.run);
      if (!other.now.flight && !other.now.glide) break;
      visit.next();
      other.next();
    }
    expect(visit.now.flight ?? visit.now.glide).toBeUndefined();
  },
);

test('the globe shows just the layers asked for, while their dated shapes are there', async () => {
  const layers = WORLD.parts.flatMap((part) => (part.kind === 'map on a globe' ? part.layers : []));
  const keys = layers.find(({ name }) => name === 'borders')?.keys ?? [];
  const [start, change, end] = keys.map(({ date }) => date?.date);
  if (!start || !change || !end) throw new Error('This globe needs two dated borders and their end.');
  const { shelf } = await cooked(coarser(WORLD, 4));
  const visitor = new Visitor(new Host(await pagesOn(shelf)), WORLD.release.name);
  const seen = (action: Move) => {
    visitor.act(action);
    expect(visitor.untilSettled()).toBeLessThan(2_000);
    expect(visitor.refused).toEqual([]);
    const globe = visitor.parts.plan?.globes.find(({ of }) => of === FIRST.chosen);
    expect(globe?.layers.some(({ layer }) => layer === 'land')).toBe(true);
    return globe?.layers.filter(({ layer }) => BOTH.includes(layer)).map(({ layer }) => layer);
  };
  expect(seen({ date: start })).toEqual([]);
  expect(visitor.parts.release?.layerDates).toContainEqual({ name: 'borders', from: start, until: end });
  expect(seen({ layers: BOTH })).toEqual(BOTH);
  expect(seen({ date: addSpan(start, { days: 0, nanoseconds: -1 }) })).toEqual(['paths']);
  expect(seen({ date: change })).toEqual(BOTH);
  expect(seen({ date: end })).toEqual(['paths']);
  expect(seen({ date: start })).toEqual(BOTH);
  expect(seen({ layers: ['borders'] })).toEqual(['borders']);
  expect(seen({ layers: [] })).toEqual([]);
});
