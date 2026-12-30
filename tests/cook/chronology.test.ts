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

test('reclaimed ground supports the same dry objects on the same dates, including both lanes and deck crossings', () => {
  const box = (left: number, bottom: number, right: number, top: number) => ({
    outline: [
      [left, bottom],
      [right, bottom],
      [right, top],
      [left, top],
    ],
  });
  const way = (y: number) => ({
    along: [
      [-6, y],
      [6, y],
    ],
  });
  const text = JSON.stringify([
    {
      buildings: [box(-2, 3.1, 2, 4), box(-0.3, -1.8, 0.3, -1.2), box(4, 4, 5, 5)],
      layers: [
        { name: 'water', look: 'water', shapes: [] },
        {
          name: 'roads',
          look: 'asphalt',
          shapes: [way(0), way(1), way(2.5), way(10), { ...way(0), life: { start: 1840 } }],
        },
        { name: 'crossings', look: 'bridge', shapes: [box(-2, 0.5, 2, 1.5)] },
      ],
      crowds: [
        {
          name: 'trees',
          look: 'broadleaf',
          groups: [
            {
              stand: [
                [5, 6, 1, 1],
                [0, 1, 4, 5],
                [0, -1.5, 4, 5],
                [0, 2, 5, 5],
              ],
            },
          ],
        },
        {
          name: 'walkers',
          look: 'person',
          groups: [
            way(0),
            way(1),
            way(2.5),
            way(10),
            { ...way(6), aside: [2] },
            { ...way(0), life: { start: 2000 } },
            { ...way(0), life: { start: 1700, end: 1850 } },
          ],
        },
        { name: 'boats', look: 'ferry', groups: [way(0)] },
      ],
      evidence: [],
    },
  ]);
  const [survey] = JSON.parse(
    dateSurvey(
      { path: 'land.json', text },
      {
        ...dates,
        sha256: createHash('sha256').update(text).digest('hex'),
        shores: [
          {
            name: 'old bay',
            look: 'water',
            shapes: [
              { ...box(-1, -5, 1, 5), life: { start: 1600, end: 1950 } },
              { ...box(-0.5, -2, 0.5, -1), life: { start: 1600, end: 1980 } },
            ],
          },
          {
            name: 'dock',
            look: 'paving',
            shapes: [{ ...box(-1, 2, 1, 3), life: { start: 1775, end: 1950 } }],
          },
        ],
        years: column(1900, 2000, 1800),
        earlier: column(1700, 1750, 0),
        heights: column(8, 5, 0),
        layers: { roads: column(1700, 1700, 1700, 1700, 1700), crossings: column(1880) },
        crowds: { walkers: 1710 },
      },
    ).text,
  );
  expect(survey.layers[3].shapes.map((r: { life: { start: number } }) => r.life.start)).toEqual([
    1950, 1880, 1775, 1700, 1840,
  ]);
  expect(survey.buildings.map((b: { life: object }) => b.life)).toEqual([
    { start: 1950 },
    { start: 2000 },
    { start: 1800 },
    { start: 1980, end: 2000 },
  ]);
  const [trees, walkers, boats] = survey.crowds;
  expect(trees.groups).toEqual([
    { stand: [[5, 6, 1, 1]] },
    {
      stand: [
        [0, 1, 4, 5],
        [0, 2, 5, 5],
      ],
      life: { start: 1950 },
    },
    { stand: [[0, -1.5, 4, 5]], life: { start: 1980 } },
  ]);
  expect(
    walkers.groups.map((group: { life?: { start: number } }) => group.life?.start ?? walkers.life.start),
  ).toEqual([1950, 1880, 1775, 1710, 1950, 2000]);
  expect(boats.groups).toEqual([way(0)]);
});
