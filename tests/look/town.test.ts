import { describe, expect, test, vi } from 'vitest';
import type { Eye } from '../../apps/look/draw/eye.ts';
import { Faces, facingOf } from '../../apps/look/draw/faces.ts';
import { shownIn } from '../../apps/look/draw/ink.ts';
import { cross, dot, minus, type Place } from '../../apps/look/draw/places.ts';
import { BYTES_A_STROKE, levelAt, SORTS } from '../../apps/look/draw/strokes.ts';
import { PARTS, townAt } from '../../apps/look/town/film.ts';
import { buildTown } from '../../apps/look/town/town.ts';

/** The whole town is made for these tests, as the film draws it. That takes some seconds. */
const laid = vi.spyOn(Faces.prototype, 'add');
const town = buildTown();
const sides = laid.mock.calls.map(([places]) => places);
laid.mockRestore();
const { bytes, groups } = town.strokes.packed();
const SCREEN = { width: 2560, height: 1600 };

/** The seconds of the film at which the years stand still. The stills are taken there, and most of the zoom goes by. */
function restsOf(length: number): readonly number[] {
  const all = Array.from({ length: 2 * length }, (_, nth) => 0.25 + nth / 2);
  return all.filter((seconds) => townAt(seconds - 0.2).date === townAt(seconds + 0.2).date);
}

test('where the years stand still, no thing of the town is half built', () => {
  const lives = new Map(town.strokes.all.map(({ life }) => [life.join(' '), life]));
  const rests = restsOf(PARTS.at(-1)?.until ?? 0);
  expect(rests.length).toBeGreaterThan(60);
  expect(new Set(rests.map((seconds) => townAt(seconds).date)).size).toBeGreaterThan(1);
  for (const seconds of rests) {
    const { date, birth } = townAt(seconds);
    const halves = [...lives.values()].filter(([from, until]) => {
      const stood = Math.min(date - from, until - date);
      return stood > 0 && stood < birth;
    });
    expect(halves, `in the year ${date}`).toEqual([]);
  }
});

test('no side of anything crosses itself, as a roof did whose ridge ran the wrong way', () => {
  expect(sides.length).toBeGreaterThan(10_000);
  const crossed = sides.filter((places) => {
    const facing = facingOf(places);
    // Going round a side, one turns the same way at every corner.
    return places.some((place, at) => {
      const [after, last] = [places[(at + 1) % places.length] ?? place, places.at(at - 1) ?? place];
      return dot(cross(minus(place, last), minus(after, place)), facing) < -1e-6;
    });
  });
  expect(crossed).toEqual([]);
});

/** A stroke as the chip reads it, with its number in the order of the chip. */
interface Kept {
  readonly nth: number;
  readonly ends: readonly [Place, Place];
  readonly level: number;
  readonly life: readonly [number, number];
}

/** One in so many strokes is looked at, which is enough to find a group that is left out. */
const EVERY = 7;

function keptStrokes(): readonly Kept[] {
  const [floats, wholes] = [new Float32Array(bytes.buffer), new Uint32Array(bytes.buffer)];
  const words = BYTES_A_STROKE / 4;
  const count = Math.floor(floats.length / words / EVERY);
  return Array.from({ length: count }, (_, at): Kept => {
    const nth = at * EVERY;
    const [a = 0, b = 0, c = 0, , , , , level = 0, d = 0, e = 0, f = 0, , born = 0, until = 0] =
      floats.subarray(nth * words, nth * words + 14);
    return {
      nth,
      ends: [
        [a, b, c],
        [d, e, f],
      ],
      level,
      life: [born, until],
    };
  }).filter(({ nth }) => ((wholes[nth * words + 14] ?? 0) & 15) < SORTS.cleared);
}

/** Whether a stroke has begun, its thing stands, and one of its ends is in the picture. */
function shows({ ends, level, life }: Kept, { middle, right, up, width, date }: Eye): boolean {
  if (level >= levelAt(width) || date < life[0] || date >= life[1]) return false;
  const half = [(width / 2) * (SCREEN.width / SCREEN.height), width / 2] as const;
  return ends.some((end) => {
    const off = minus(end, middle);
    return Math.abs(dot(off, right)) < half[0] && Math.abs(dot(off, up)) < half[1];
  });
}

describe('of the strokes of the town', () => {
  const strokes = keptStrokes();

  test.for([0, 3, 6, 9, 20, 30, 38, 51, 55, 62])('the chip is handed all that show at second %i', (at) => {
    const eye = townAt(at);
    const isHanded = new Uint8Array(bytes.byteLength / BYTES_A_STROKE);
    for (const { first, count } of shownIn(groups, eye, SCREEN)) isHanded.fill(1, first, first + count);
    const showing = strokes.filter((stroke) => shows(stroke, eye));
    expect(showing.length).toBeGreaterThan(500);
    expect(showing.filter(({ nth }) => !isHanded[nth])).toEqual([]);
    // Every one that is handed over costs, whether it shows or not.
    const handed = strokes.filter(({ nth }) => isHanded[nth]);
    expect(handed.length).toBeLessThan(3 * showing.length);
  });
});
