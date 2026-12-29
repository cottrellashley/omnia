import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { dateSurvey } from '../../cook/command/chronology.ts';

function column(...values: number[]) {
  const bytes = Buffer.alloc(values.length * 2);
  for (const [index, value] of values.entries()) bytes.writeInt16LE(value, index * 2);
  return deflateSync(bytes).toString('base64');
}

const text = JSON.stringify([
  {
    buildings: [
      {
        outline: [
          [0, 0],
          [2, 0],
          [1, 1],
        ],
      },
      { from: 1 },
      { life: { start: 1812 } },
    ],
    layers: [{ name: 'ways', shapes: [{}, { life: { start: 1834 } }] }],
    crowds: [{ name: 'walkers' }],
    evidence: [],
  },
]);
const file = { path: 'ground.json', text };
const dates = {
  sha256: createHash('sha256').update(text).digest('hex'),
  years: column(1900, -1900, 1800),
  heights: column(7, 0, 0),
  earlier: column(1780, 0, 0),
  style: 'early',
  layers: { ways: column(1810, 1836) },
  crowds: { walkers: 1920 },
  source: 'block:sample/source',
};

test('a surveyed footprint constrains its predecessor, and explicit lives win over inferred starts', () => {
  const [g] = JSON.parse(dateSurvey(file, dates).text);
  const [later, part, known, earlier] = g.buildings;
  expect(later).toMatchObject({ construction: 'rise', life: { start: 1900 }, sure: 'worked out' });
  expect(part).toMatchObject({ life: { start: 1900 }, sure: 'made up' });
  expect(known).toEqual({ life: { start: 1812 } });
  expect(earlier).toEqual({
    outline: later.outline,
    style: 'early',
    height: 7,
    life: { start: 1780, end: 1900 },
    sure: 'made up',
  });
  expect(g.layers[0].shapes).toEqual([{ life: { start: 1810 } }, { life: { start: 1834 } }]);
  expect(g.crowds[0].life).toEqual({ start: 1920 });
  expect(g.evidence[0].source).toEqual(dates.source);
});
test('misaligned, truncated and overlapping records fail before the world is written', () => {
  expect(() => dateSurvey({ ...file, text: `${text} ` }, dates)).toThrow(/different revision/);
  expect(() => dateSurvey(file, { ...dates, years: column(1900) })).toThrow(/length/);
  expect(() => dateSurvey(file, { ...dates, earlier: column(1900, 0, 0) })).toThrow(/replacement/);
  expect(() => dateSurvey(file, { ...dates, earlier: column(0, 1780, 0) })).toThrow(/replacement/);
});
