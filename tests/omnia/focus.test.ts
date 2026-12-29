import { expect, test } from 'vitest';
import { journeyFocus } from '../../apps/omnia/focus.ts';
import { type Building, type Camera, pick } from '../../apps/omnia/ground.ts';
import { TILT } from '../../contract/tilt.ts';

const camera: Camera = { width: 28, aspect: 1, at: [0, 0, 0], tilt: TILT * (Math.PI / 180) };
const route = { radius: 1000, surfaces: { 'roof/A': 'tile', 'roof/B': 'slate' } };

function roof(key: string, x: number, start: number): Building {
  return {
    key,
    slot: `page.${start}`,
    start,
    end: 2,
    size: 5,
    began: { day: start, nanoseconds: 0 },
    position: [x, -6, 0],
    north: [0, 1],
    form: {
      row: start,
      height: 6,
      floor: 3,
      bay: 2,
      walls: 'plain',
      roofing: key,
      seed: 1,
      wallColour: [12, 12, 12],
      roofColour: [45, 45, 45],
      faces: [
        {
          sort: 'deck',
          corners: [
            [-2, -2, 6],
            [2, -2, 6],
            [2, 2, 6],
            [-2, 2, 6],
          ],
        },
      ],
    },
  };
}

const a = roof('A', 0, 1),
  b = roof('B', 10, 0);
const homes = [a, b];
function chosen() {
  const choice = journeyFocus(new URLSearchParams(), route);
  const hit = pick(homes, camera, 0, 0);
  if (!hit || hit.key !== a.key) throw new Error('The central ray must hit roof A.');
  choice.choose(hit, camera.tilt);
  return choice;
}

type Choice = ReturnType<typeof journeyFocus>;
function link(choice: Choice, width: number) {
  const state = new URLSearchParams();
  choice.save(state, width);
  return state;
}

function frame(choice: Choice, width: number, reached: number, rows = homes) {
  const plans = width >= 3000 ? [] : [{ page: 'page', reached, least: 0 }];
  const { status, focus, material } = choice.show({
    plans,
    held: new Map([['page', rows]]),
    settled: true,
    camera: { ...camera, width },
    local: true,
  });
  return {
    status,
    focus,
    material,
    at: choice.centre(width, [0, 0]),
    key: link(choice, width).get('building'),
  };
}

test('seeking before, during or after a zoom leaves an absent roof at the same point', () => {
  const direct = frame(chosen(), 28, 0);
  expect(direct).toMatchObject({ key: 'A', status: 'absent', focus: undefined, material: undefined });
  expect(direct.at).toEqual([expect.closeTo(0, 10), expect.closeTo(-6, 10), 6]);
  const widths = [64, 150, 349, 355, 360, 2100, 2101, 5600, 34000, 100000];
  const journey = [...widths, ...widths.toReversed(), 28];
  for (let rewind = 0; rewind <= journey.length; rewind++) {
    const choice = chosen();
    for (const [step, width] of journey.entries()) {
      const view = frame(choice, width, step < rewind ? 1 : 0);
      expect(view.key).toBe('A');
      if (step >= rewind || width >= 2100) expect(view.material).toBeUndefined();
      if (width >= 2100) expect(view.status).toBe('distant');
    }
    expect(frame(choice, 28, 0)).toEqual(direct);
    expect(frame(choice, 28, 1)).toEqual(frame(chosen(), 28, 1));
    expect(frame(choice, 0.045, 1).material).toBe('tile');
    expect(frame(choice, 0.045, 2)).toEqual(direct);
    expect(frame(choice, 28, 1).at).toEqual(direct.at);
  }
});

test('a link opened far away remembers the point, even without the selected page', () => {
  const saved = link(chosen(), 100000);
  const choice = journeyFocus(saved, route);
  expect(frame(choice, 100000, 0).key).toBe('A');
  expect(frame(choice, 28, 0).at).toEqual([expect.closeTo(0, 10), expect.closeTo(-6, 10), 6]);
  expect(link(choice, 28)).toEqual(saved);
  // Only a newly eligible copy can supply the material. Its old slot is gone.
  const updated = { ...a, slot: 'another.17', form: { ...a.form, roofing: 'B', seed: 23 } };
  expect(frame(choice, 28, 1, [b, updated])).toMatchObject({
    focus: { key: 'A', slot: 'another.17', seed: 23 },
    material: 'slate',
    status: 'active',
  });
  expect(frame(choice, 28, 1, [b])).toMatchObject({
    status: 'unknown',
    focus: undefined,
    material: undefined,
  });
  expect(frame(choice, 28, 1).material).toBe('tile');
});

test('an old link waits for the named row, then saves the stable key and height', () => {
  const old = new URLSearchParams({ building: a.slot, u: '0', v: '0' });
  const choice = journeyFocus(old, route);
  expect(frame(choice, 28, 0)).toMatchObject({ status: 'absent', key: a.slot, material: undefined });
  expect(frame(choice, 28, 1).material).toBe('tile');
  expect(link(choice, 28).get('building')).toBe('A');
  expect(link(choice, 28).get('h')).toBe('6');
});

test('a click during the approach keeps its ray when a link reopens without the roof', () => {
  const choice = chosen();
  const tilted = { ...camera, width: 1800, tilt: 0.2 };
  const hit = pick(homes, tilted, 1, -6 * Math.cos(tilted.tilt) + 6 * Math.sin(tilted.tilt));
  if (!hit) throw new Error('Expected a roof during the approach.');
  choice.choose(hit, tilted.tilt);
  const reopened = journeyFocus(link(choice, 1800), route);
  const expected = hit.at.map((n) => expect.closeTo(n, 10));
  expect(frame(reopened, 28, 0).at).toEqual(expected);
  expect(frame(reopened, 28, 1).focus?.at).toEqual(expected);
  expect(frame(reopened, 28, 1).material).toBe('tile');
});

test('a matching identity with no face under the ray cannot lend its material', () => {
  const choice = chosen();
  const moved: Building = { ...a, slot: 'revised.2', position: [10, -6, 0] };
  expect(frame(choice, 28, 1, [moved, b])).toMatchObject({
    status: 'unknown',
    focus: undefined,
    material: undefined,
  });
  expect(link(choice, 28).get('building')).toBe('A');
  expect(frame(choice, 28, 1).material).toBe('tile');
});

test('a missing page, an unfinished plan and a distant camera cannot establish absence', () => {
  const choice = chosen();
  const plan = { page: 'page', reached: 0, least: 0 };
  const args = { camera, local: true, settled: true, plans: [plan], held: new Map([['page', homes]]) };
  expect(choice.show({ ...args, held: new Map() })).toMatchObject({ status: 'pending', material: undefined });
  expect(choice.show({ ...args, settled: false }).status).toBe('pending');
  expect(choice.show({ ...args, plans: [plan, { ...plan, page: 'missing' }] }).status).toBe('pending');
  expect(choice.show({ ...args, plans: [] }).status).toBe('unknown');
  expect(choice.show({ ...args, local: false }).status).toBe('distant');
  expect(choice.show({ ...args, plans: [{ ...plan, reached: 1, least: 6 }] }).status).toBe('distant');
  expect(choice.show(args).status).toBe('absent');
  expect(frame(choice, 28, 1).material).toBe('tile');
});

test('a new aim releases the pin and an automatic roof can give way on a wide view', () => {
  const choice = chosen();
  choice.release();
  expect(frame(choice, 28, 0)).toMatchObject({ key: 'B', material: 'slate' });
  expect(frame(choice, 360, 1).key).toBeNull();
  expect(frame(choice, 28, 1)).toMatchObject({ key: 'A', material: 'tile' });
  const other = pick(homes, camera, 10, 0);
  if (!other) throw new Error('Expected the second roof.');
  choice.choose(other, camera.tilt);
  expect(frame(choice, 100000, 1).key).toBe('B');
  expect(frame(choice, 28, 1)).toMatchObject({ key: 'B', material: 'slate' });
});
