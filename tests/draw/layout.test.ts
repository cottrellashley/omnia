import { expect, test } from 'vitest';
import { SIGHT_BYTES } from '../../engine/plan/eye.ts';
import { LastLayout, Laying } from '../../engine/stages/space/laying.ts';

test('a second picture can reuse only the last complete layout with identical inputs', () => {
  const last = new LastLayout();
  const eye = new Float32Array(SIGHT_BYTES / 4);
  const layout = new Laying();
  layout.count = { bands: 1, swarms: 1, cells: 1, eighths: 1 };
  const changed = (newPage = false) => last.changed(layout, eye, newPage);
  expect(changed()).toBe(true);
  expect(changed()).toBe(true);
  last.drawn();
  expect(changed()).toBe(false);
  expect(changed(true)).toBe(true);
  last.drawn();
  for (const field of ['swarms', 'bands', 'cells', 'eighths'] as const) {
    const words = layout[field].whole;
    const end = layout.written[field].byteLength / 4;
    words[end] = 8;
    expect(changed()).toBe(false);
    words[end - 1] = 1;
    expect(changed()).toBe(true);
    last.drawn();
    expect(changed()).toBe(false);
    layout.count[field] += 1;
    expect(changed()).toBe(true);
    last.drawn();
  }
  for (const i of [0, 1, 2, 3, 4, 5, 6]) {
    eye[i] = 0.75;
    expect(changed()).toBe(true);
    last.drawn();
    expect(changed()).toBe(false);
  }
});
