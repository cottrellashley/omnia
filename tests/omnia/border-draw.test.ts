import { expect, test } from 'vitest';
import { borderMap } from '../../apps/omnia/borders/draw.ts';
import { bordersAt, readPeriod, type Territory } from '../../apps/omnia/borders/records.ts';
import { earth } from '../../apps/omnia/history/chronicle.ts';
import { turnedOnZ } from '../../contract/axes.ts';
import type { Pair } from '../../contract/places.ts';
import { project, projectArea, projectAreas, projectLine } from '../../engine/act/geography.ts';
import type { Shown, Surface } from '../../engine/act/notices.ts';

const globe: Surface = {
  thing: earth,
  at: [0, 0, 0],
  radius: 0.4,
  perspective: 0,
  axes: [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
};

function picture(surface: Surface = globe) {
  return { surface } as Shown;
}

function box(west: number, south: number, east: number, north: number): Pair[] {
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ];
}

function territory(id: string, ...rings: Pair[][]): Territory {
  return { polity: { id, name: id, region: 'test', from: 0, to: 1 }, rings };
}

// Exercise the CSS-pixel geometry independently of browser anti-aliasing.
function paper() {
  const fills: string[] = [];
  const strokes: { colour: string; dash: number[]; paths: number; width: number }[] = [];
  let dash: number[] = [];
  let paths = 0;
  const labels: { name: string; x: number; y: number }[] = [];
  const scales: number[][] = [];
  const pen = {
    fillStyle: '',
    strokeStyle: '',
    globalCompositeOperation: 'source-over',
    lineWidth: 1,
    setLineDash(pattern: number[]) {
      dash = pattern;
    },
    setTransform(...args: number[]) {
      scales.push(args);
    },
    resetTransform() {},
    clearRect() {
      labels.length = 0;
      strokes.length = 0;
    },
    beginPath() {
      paths = 0;
    },
    closePath() {},
    moveTo() {
      paths++;
    },
    lineTo() {},
    stroke() {
      if (paths && this.globalCompositeOperation === 'source-over')
        strokes.push({ colour: this.strokeStyle, dash, paths, width: this.lineWidth });
    },
    fill(rule: string) {
      expect(rule).toBe('evenodd');
      fills.push(this.fillStyle);
    },
    measureText(name: string) {
      return { width: name.length * 7 };
    },
    strokeText() {},
    fillText(name: string, x: number, y: number) {
      labels.push({ name, x, y });
    },
  };
  const canvas = { width: 1600, height: 1200, getContext: () => pen } as unknown as HTMLCanvasElement;
  return { map: borderMap(canvas), canvas, scales, fills, strokes, labels };
}

test('picking and a single interior label respect holes, separate islands and CSS pixels', () => {
  const { map, labels, scales } = paper();
  const land = territory('Land', box(-30, -25, 30, 25), box(-10, -12, 10, 12).reverse(), box(50, -8, 65, 8));
  const shown = picture();
  map.draw(shown, [land], 800, 600);
  expect(scales).toEqual([[2, 0, 0, 2, 0, 0]]);
  expect(map.hit(400, 300)).toBeUndefined();
  expect(map.hit(410, 290)).toBeUndefined();
  expect(map.hit(400, 385)).toBe(land.polity);
  expect(map.hit(560, 300)).toBeUndefined();
  const island = project(shown, earth, [58, 0], 800, 600);
  expect(island && map.hit(island.x, island.y)).toBe(land.polity);
  expect(labels).toHaveLength(1);
  for (const { x, y } of labels) expect(map.hit(x, y)).toBe(land.polity);
});

test('selection and rewind change linework and lettering without painting the terrain', () => {
  const { map, canvas, fills, strokes, labels, scales } = paper();
  const ring = box(-20, -20, 20, 20);
  const first = territory('First', ring);
  const both = [first, territory('Second', ring)];
  map.draw(picture(), both, 800, 600);
  expect(labels.map((l) => l.name)).toEqual(['First']);
  const plain = strokes.map((s) => s.colour);
  expect(plain.length).toBeGreaterThan(0);
  map.draw(structuredClone(picture()), both, 800, 600);
  expect(scales).toHaveLength(1);
  map.draw(picture(), both, 800, 600, 'Second');
  expect(strokes.at(-1)?.colour).not.toBe(plain.at(-1));
  expect(labels.map((l) => l.name)).toEqual(['Second']);
  map.draw(picture(), [first], 800, 600);
  expect(strokes.map((s) => s.colour)).toEqual(plain);
  expect(fills).toEqual([]);
  canvas.width = 800;
  canvas.height = 600;
  map.draw(picture(), both, 800, 600);
  expect(scales.at(-1)).toEqual([1, 0, 0, 1, 0, 0]);
  map.draw(picture(), [], 800, 600);
  expect(map.hit(400, 300)).toBeUndefined();
  expect(labels).toHaveLength(0);
});

test('only a line shared on this date gets a continuous frontier, even in reverse', () => {
  const period = { from: 0, to: 2, file: 'test.json' };
  const west = { id: 'west', name: 'West', region: 'test', from: 0, to: 2 };
  const east = { ...west, id: 'east', name: 'East', to: 1 };
  const data = readPeriod(
    {
      format: 'borders@1',
      time: 'year',
      from: 0,
      to: 2,
      step: 1,
      lines: [
        [0, -20, 0, 40],
        [0, 20, -20, 0, 0, -40, 20, 0],
        [0, -20, 20, 0, 0, 40, -20, 0],
      ],
      spans: [
        { polity: 'west', from: 0, to: 2, rings: [[0, 1]] },
        { polity: 'east', from: 0, to: 1, rings: [[-1, 2]] },
      ],
    },
    period,
    { periods: [period], polities: [west, east] },
  );
  const { map, strokes, fills } = paper();
  const both = bordersAt(data, 0);
  map.draw(picture(), both, 800, 600);
  const frontier = strokes.filter((s) => !s.dash.length);
  expect(frontier.length).toBeGreaterThan(0);
  for (const line of frontier) expect(line.paths).toBe(1);
  expect(map.hit(380, 300)).toBe(west);
  expect(map.hit(420, 300)).toBe(east);
  map.draw(picture({ ...globe, radius: 120 }), both, 800, 600);
  expect(strokes.length).toBeGreaterThan(0);
  expect(strokes.every((s) => s.dash.length)).toBe(true);
  map.draw(picture(), bordersAt(data, 1), 800, 600);
  expect(strokes.every((s) => s.dash.length)).toBe(true);
  expect(map.hit(420, 300)).toBeUndefined();
  map.draw(picture(), both, 800, 600);
  expect(strokes.filter((s) => !s.dash.length)).toEqual(frontier);
  expect(fills).toEqual([]);
});

test('names move out from under controls while the underlying territory remains selectable', () => {
  const { map, labels, strokes, fills } = paper();
  const shown = picture({ ...globe, radius: 100 });
  const land = [territory('Land', box(-12, -12, 12, 12))];
  map.draw(shown, land, 800, 600);
  expect(labels[0]?.x).toBeCloseTo(400);
  map.draw(shown, land, 800, 600, undefined, [{ left: 0, top: 0, right: 500, bottom: 600 }]);
  expect(labels[0]?.x).toBeGreaterThan(500);
  expect(map.hit(400, 300)).toBe(land[0]?.polity);
  expect(strokes).toEqual([]);
  expect(fills).toEqual([]);
});

test('turning past the date line or leaving Earth removes picks and never joins the back across the globe', () => {
  const { map, labels } = paper();
  const islands = [territory('Across', box(164, -14, -164, 14))];
  const back = picture({ ...globe, axes: turnedOnZ(globe.axes, 180) });
  map.draw(back, islands, 800, 600);
  expect(map.hit(400, 300)).toBe(islands[0]?.polity);
  map.draw(picture(), islands, 800, 600);
  expect(map.hit(400, 300)).toBeUndefined();
  expect(labels).toHaveLength(0);
  map.draw(back, islands, 800, 600);
  map.draw(picture({ ...globe, thing: 'other' }), islands, 800, 600);
  expect(map.hit(400, 300)).toBeUndefined();
});

test('a short arc and a subdivided one both stay within a quarter CSS pixel at their widest point', () => {
  // A meridian is symmetric about the equator here. At the equator its arc is
  // furthest from the chord, whether or not the projector subdivides the edge.
  for (const surface of [globe, { ...globe, at: [0.05, 0, 0.1] as const, perspective: 1.4 }]) {
    const middle = project({ surface }, earth, [40, 0], 1000, 600);
    if (!middle) throw new Error('Expected the equator to be visible.');
    const counts = new Set<number>();
    for (const angle of [0.1, 1, 2, 3, 10, 20]) {
      const [path] = projectLine(
        { surface },
        earth,
        [
          [40, -angle],
          [40, angle],
        ],
        1000,
        600,
      );
      if (!path) throw new Error('Expected the meridian to be visible.');
      counts.add(path.length);
      const right = Math.max(...path.map((point) => point.x));
      expect(Math.abs(middle.x - right)).toBeLessThanOrEqual(0.25);
    }
    expect(counts.has(2)).toBe(true);
    expect(counts.size).toBeGreaterThan(1);
  }
});

function length(paths: ReturnType<typeof projectLine>) {
  let sum = 0;
  for (const path of paths) {
    let a = path[0];
    if (!a) continue;
    for (const b of path) {
      sum += Math.hypot(b.x - a.x, b.y - a.y);
      a = b;
    }
  }
  return sum;
}

test('batch projection keeps the same fills and true edge lengths as separate calls across the limb and window', () => {
  const rings = [
    box(-12, -5, 17, 15),
    box(61, -28, 115, 31),
    box(161, -25, -179, 33),
    box(-65, -55, 65, 55),
    box(-6, 27, 0, 33),
    box(110, 50, 120, 70),
  ];
  for (const surface of [
    globe,
    { ...globe, axes: turnedOnZ(globe.axes, 180) },
    { ...globe, radius: 100 },
    { ...globe, radius: 0.25, perspective: 3 },
    { ...globe, radius: 0.5, perspective: 1, at: [0.45, 0, 0.6] as const },
  ]) {
    const batch = projectAreas({ surface }, earth, 800, 600);
    for (const ring of rings) {
      const { fills, edges } = batch(ring);
      const single = projectArea({ surface }, earth, ring, 800, 600);
      // A whole, uncut ring also has its closing point for the shared stroke.
      expect(fills === edges ? fills.map((path) => path.slice(0, -1)) : fills).toEqual(single);
      const border = projectLine({ surface }, earth, [...ring, ...ring.slice(0, 1)], 800, 600);
      expect(length(edges)).toBeCloseTo(length(border), 7);
    }
  }
  const close = projectAreas({ surface: { ...globe, radius: 100 } }, earth, 800, 600)(box(-12, -5, 17, 15));
  expect(close.fills).toHaveLength(1);
  expect(close.edges).toHaveLength(0);
});

test('a small early territory can also be selected through its offset name', () => {
  const { map, labels } = paper();
  const small = territory('Early cities', box(-1, -1, 1, 1));
  map.draw(picture(), [small], 800, 600);
  expect(labels).toHaveLength(2);
  for (const { x, y } of labels) {
    expect(y).toBeLessThan(290);
    expect(map.hit(x, y)).toBe(small.polity);
  }
  map.draw(picture(), [], 800, 600);
  expect(map.hit(400, 270)).toBeUndefined();
});
