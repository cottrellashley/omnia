import { describe, expect, test } from 'vitest';
import {
  appears,
  type Building,
  type Camera,
  inFrame,
  type Journey,
  meshOf,
  nearCentre,
  type Point,
  pick,
  placeBuildings,
  project,
  STRIDE,
} from '../../apps/omnia/ground.ts';
import type { BuildingForm } from '../../contract/building-form.ts';
import { dot } from '../../contract/directions.ts';
import {
  asColumns,
  NEVER,
  OWN_BYTES,
  STEPS_A_METRE,
  STEPS_ACROSS,
  STEPS_ROUND,
  type Stay,
  staysIn,
} from '../../contract/lives.ts';
import { type StaysHeader, VERSION } from '../../contract/pages.ts';
import { axesOnGround, TILT } from '../../contract/tilt.ts';
import { notchAt } from '../../contract/time/notches.ts';

const first = { day: -12, nanoseconds: 0 };
const change = { day: 36, nanoseconds: 5 };

/** A box with only the two faces seen at the fixed tilt. The front is on the east-west axis. */
const form: BuildingForm = {
  row: 0,
  height: 4,
  floor: 2,
  bay: 1,
  seed: 37,
  walls: 'glass',
  roofing: 'gravel',
  wallColour: [42, 76, 133],
  roofColour: [104, 99, 96],
  faces: [
    {
      sort: 'wall',
      corners: [
        [-2, 0, 0],
        [2, 0, 0],
        [2, 0, 4],
        [-2, 0, 4],
      ],
    },
    {
      sort: 'deck',
      corners: [
        [-2, 0, 4],
        [2, 0, 4],
        [2, 3, 4],
        [-2, 3, 4],
      ],
    },
  ],
};
const house: Building = {
  form,
  key: 'front',
  slot: 'page.0',
  position: [0, 0, 0],
  north: [0, 1],
  size: 75,
  start: 0,
  end: 1,
  began: first,
};
const camera: Camera = { width: 40, aspect: 1.6, at: [0, 0, 0], tilt: (TILT * Math.PI) / 180 };

describe('a building page handed to the picture', () => {
  const route: Journey = {
    body: 'block:tiny',
    name: 'Tiny',
    radius: 1000,
    center: [0, 0],
    calendar: { name: 'gregorian', dayZero: '2000-01-01' },
    first,
    present: change,
    surfaces: {},
    levels: [],
    across: 100,
    sources: [],
  };
  const header: StaysHeader = {
    contract: VERSION,
    holds: 'stays',
    of: route.body,
    plate: 'none',
    tile: { face: 0, level: 0, x: 0, y: 0 },
    entries: 2,
    dates: 2,
    first: first.day,
    base: -7,
    models: [],
    shapes: 0,
  };
  const site: Stay = {
    start: 0,
    across: STEPS_ACROSS / 2,
    up: STEPS_ACROSS / 2,
    turn: 0,
    height: STEPS_A_METRE * 7.25,
    size: 75,
    sure: 'worked out',
    own: new Uint8Array(OWN_BYTES).fill(215),
  };
  const page = 'ab'.repeat(16);
  function load(body = route.body) {
    const bytes = asColumns(
      [first, change],
      [
        { ...site, end: 1 },
        { ...site, start: 1, turn: STEPS_ROUND / 4, size: 83 },
      ],
    );
    const { value: stays, fault } = staysIn(header, bytes);
    if (!stays) throw new Error(fault);
    return placeBuildings({ page, header, stays, forms: [{ ...form, row: 1 }, form] }, { ...route, body });
  }

  test('the packed row supplies the position, turn and age even out of order', () => {
    const [next, old] = load();
    expect(old).toMatchObject({
      slot: `${page}.0`,
      position: [0, 0, 0.25],
      north: [0, 1],
      size: 75,
      began: first,
      start: 0,
      end: 1,
    });
    expect(next).toMatchObject({
      slot: `${page}.1`,
      position: [0, 0, 0.25],
      north: [1, expect.closeTo(0)],
      size: 83,
      began: change,
      start: 1,
      end: NEVER,
    });
    expect(load('block:other')).toEqual([]);
  });

  test('a stay keeps its key across changes of page, row, tile level, base and date index', () => {
    const [next, old] = load();
    if (!next || !old) throw new Error('Expected two buildings.');
    const tile = { face: 0, level: 1, x: 1, y: 1 };
    const head = { ...header, tile, entries: 1, dates: 1, first: change.day, base: 0 };
    const bytes = asColumns(
      [change],
      [{ ...site, turn: STEPS_ROUND / 4, size: 83, across: 0, up: 0, height: STEPS_A_METRE / 4 }],
    );
    const { value: stays, fault } = staysIn(head, bytes);
    if (!stays) throw new Error(fault);
    const batch = { page: 'cd'.repeat(16), header: head, stays, forms: [form] };
    const [moved] = placeBuildings(batch, route);
    expect(moved?.key).toBe(next.key);
    expect(moved?.slot).not.toBe(next.slot);
    expect(moved?.position).toEqual(next.position);
    expect(next.key).not.toBe(old.key);
    const other = placeBuildings({ ...batch, forms: [{ ...form, height: form.height + 1 }] }, route);
    expect(other[0]?.key).not.toBe(next.key);
    const carried = placeBuildings({ ...batch, header: { ...head, plate: 'other' } }, route);
    expect(carried[0]?.key).not.toBe(next.key);
    const things = [{ row: 0, id: 'block:landmark' }];
    const named = placeBuildings({ ...batch, header: { ...head, things } }, route);
    expect(named[0]?.key).toBe('block:landmark');
  });

  test('the new house replaces the old at one exact instant, in either direction and from cold', () => {
    const homes = load();
    const at = (nanoseconds: number, least: number, rows = homes) => {
      const reached = notchAt([first, change], { day: change.day, nanoseconds });
      return rows.filter((b) => appears(b, { reached, least })).map((b) => b.slot);
    };
    expect(homes.filter((b) => appears(b, { reached: -1, least: 0 }))).toEqual([]);
    for (const n of [4, 5, 6, 5, 4]) {
      const keys = [n < 5 ? `${page}.0` : `${page}.1`];
      const threshold = n < 5 ? 75 : 83;
      expect(at(n, threshold)).toEqual(keys);
      expect(at(n, threshold, load())).toEqual(keys);
      expect(at(n, threshold + 1)).toEqual([]);
    }
  });
});

describe('the surface under the hand', () => {
  test('the building key settles equal depths and equally close roofs in either loading order', () => {
    const twin: Building = { ...house, key: 'after' };
    const left: Building = { ...house, key: 'left', position: [-4, 0, 0] };
    const right: Building = { ...house, key: 'right', position: [4, 0, 0] };
    for (const reverse of [false, true]) {
      const coincident = reverse ? [house, twin] : [twin, house];
      const acrossStreet = reverse ? [left, right] : [right, left];
      expect(pick(coincident, camera, 1, 1)?.key).toBe(twin.key);
      expect(nearCentre(acrossStreet, camera)?.key).toBe(left.key);
    }
  });

  test('the picture uses the ground axes about its chosen point', () => {
    const move: Point = [12, -9, 1];
    const { right, up, toward } = axesOnGround({ tilt: TILT, heading: 0 });
    const view = { ...camera, at: [120, 3, 84] as const };
    expect(project(view.at, view)).toEqual([0, 0, 0]);
    expect(project([132, -6, 85], view)).toEqual(
      [right, up, toward].map((axis) => expect.closeTo(dot(axis, move), 10)),
    );
  });

  test('ten thousand rays meet the wall, roof or empty ground where the box says they must', () => {
    // At 45 degrees a ray holds x and y + z constant. It meets the wall y=0 first up to z=4.
    let wrong = 0;
    for (let i = 0; i < 100; i++)
      for (let j = 0; j < 100; j++) {
        const x = (i + 0.5) * 0.05 - 2.5,
          sum = (j + 0.5) * 0.1 - 1;
        const hit = pick([house], camera, x, sum / Math.SQRT2);
        if (Math.abs(x) > 2 || sum < 0 || sum > 7) {
          if (hit) wrong++;
          continue;
        }
        const height = Math.min(sum, 4);
        if (
          !hit ||
          hit.surface !== (sum < 4 ? 'wall/glass' : 'roof/gravel') ||
          Math.hypot(hit.at[0] - x, hit.at[1] - (sum - height), hit.at[2] - height) > 1e-9
        )
          wrong++;
      }
    expect(wrong).toBe(0);
  });

  test('a nearer roof hides a farther wall, independent of which page arrived first', () => {
    const far: Building = { ...house, key: 'back', position: [0, 4, 0] };
    const y = 5 / Math.SQRT2;
    expect(pick([far], camera, 1, y)?.surface).toBe('wall/glass');
    const hit = pick([far, house], camera, 1, y);
    expect(hit).toMatchObject({
      key: house.key,
      surface: 'roof/gravel',
      seed: form.seed,
      began: first,
      height: form.height,
      at: [expect.closeTo(1), expect.closeTo(1), expect.closeTo(4)],
    });
    expect(pick([house, far], camera, 1, y)).toEqual(hit);
  });

  test('a zoom takes the centre hit first and uses a nearby roof only over a gap', () => {
    const other: Building = { ...house, key: 'beside', position: [7, 0, 0] };
    const street: Camera = { ...camera, at: [4, 0, 1] };
    expect(nearCentre([house, other], street)).toMatchObject({ key: other.key, surface: 'roof/gravel' });
    expect(nearCentre([house, other], { ...camera, at: [0, 0, 1] })).toMatchObject({
      key: house.key,
      surface: 'wall/glass',
    });
    expect(nearCentre([], street)).toBeUndefined();
  });

  test('after a turn and a rise the drawn roof and the picked roof still coincide', () => {
    const turned: Building = { ...house, position: [5, -2, 3], north: [1, 0] };
    const mesh = meshOf(turned);
    expect(mesh).toEqual(meshOf(structuredClone(turned)));
    expect(mesh).toHaveLength(12 * STRIDE);
    const firstRoof = 6 * STRIDE;
    expect(Array.from(mesh.slice(firstRoof, firstRoof + 6))).toEqual([5, 0, 7, 0, 0, 1]);
    const hit = pick([turned], camera, 6, 6 / Math.SQRT2);
    expect(hit).toMatchObject({
      surface: 'roof/gravel',
      at: [expect.closeTo(6), expect.closeTo(-1), expect.closeTo(7)],
    });
  });
});

describe('what can touch the screen before a mesh is sent to the chip', () => {
  test('the width spans the shorter side, including the very edge in both orientations', () => {
    const wide = { ...camera, width: 4, aspect: 2, tilt: 0 };
    const tall = { ...wide, aspect: 0.5 };
    const east: Building = { ...house, position: [6, 0, 0] };
    const north: Building = { ...house, position: [0, 4, 0] };
    expect(inFrame(east, wide, false)).toBe(true);
    expect(inFrame(east, tall, false)).toBe(false);
    expect(inFrame(north, tall, false)).toBe(true);
    expect(inFrame(north, wide, false)).toBe(false);
    expect(inFrame({ ...east, position: [6.01, 0, 0] }, wide, false)).toBe(false);
    expect(inFrame({ ...north, position: [0, 4.01, 0] }, tall, false)).toBe(false);
  });

  test('an unseen building can cast a shadow in view and a roof high in view can cast its shadow outside', () => {
    const close = { ...camera, width: 1, aspect: 1 };
    const west: Building = { ...house, position: [-4, -2, 0] };
    expect(inFrame(west, close, false)).toBe(false);
    expect(inFrame(west, close, true)).toBe(true);
    const overRoof: Camera = { ...close, at: [0, 2, 4] };
    expect(inFrame(house, overRoof, false)).toBe(true);
    expect(inFrame(house, overRoof, true)).toBe(false);
  });

  test('no projected corner is lost to a turn, a tilt or the height of the ground', () => {
    let lost = 0;
    for (const z of [-8, 0, 37]) {
      for (const angle of [0, Math.PI / 2, 2.37, 4.65]) {
        const building: Building = {
          ...house,
          position: [123, -56, z],
          north: [Math.sin(angle), Math.cos(angle)],
        };
        const vertices = meshOf(building);
        for (let i = 0; i < vertices.length; i += STRIDE) {
          const [x, y, h] = vertices.subarray(i, i + 3);
          if (x === undefined || y === undefined || h === undefined)
            throw new Error('A vertex lacks its position.');
          for (const shadow of [false, true]) {
            const point: Point = shadow ? [x + 0.79 * h, y + 0.45 * h, 0] : [x, y, h];
            for (const tilt of [0, 0.4, camera.tilt]) {
              // Move the eye along the perpendicular to the screen. The vertex remains centred.
              const at: Point = [point[0], point[1] - 12 * Math.sin(tilt), point[2] + 12 * Math.cos(tilt)];
              if (!inFrame(building, { ...camera, at, tilt, width: 0.001 }, shadow)) lost++;
            }
          }
        }
      }
    }
    expect(lost).toBe(0);
  });

  test('the two passes and later views share one scan of the corners', () => {
    let scans = 0;
    const counted = {
      ...house,
      form: {
        ...form,
        get faces() {
          scans++;
          return form.faces;
        },
      },
    };
    expect(inFrame(counted, camera, false)).toBe(true);
    const afterFirst = scans;
    expect(afterFirst).toBeGreaterThan(0);
    for (const shadow of [true, false]) {
      expect(inFrame(counted, { ...camera, at: [100, 0, 0] }, shadow)).toBe(false);
      expect(inFrame(counted, { ...camera, tilt: 0 }, shadow)).toBe(true);
    }
    expect(scans).toBe(afterFirst);
  });
});
