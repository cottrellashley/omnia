import { describe, expect, test } from 'vitest';
import { BEGINS_AFTER, bothOf, COMES_OUT, cameOut, type Source } from '../../engine/brain/coming.ts';
import { randomWholes } from '../random.ts';

/* How a tile that was not here in time comes out over what stood in its place, whenever each of its pages comes. */

const PICTURE = 1 / 60;

/**
 * When each of the things came that can be drawn in the place of a tile, in seconds, from the coarsest to the finest. What
 * was there all along came before all time. Whoever holds none such sees the coarse look at first.
 */
type Story = readonly number[];

/** What there is to draw from at a time, the best first. */
function sourcesAt(story: Story, now: number): Source[] {
  const sources = story.flatMap((came, level): Source[] => {
    const shown = { now: { page: `page ${level}`, grid: 0 } };
    return came <= now ? [{ shown, of: { face: 0, level, x: 0, y: 0 }, held: now - came }] : [];
  });
  const first = sources.findLastIndex(({ held }) => held === Infinity);
  return sources.slice(Math.max(first, 0)).reverse();
}

/** How much each of them counts at a time. What is left of 1 is the coarse look. */
function countsAt(story: Story, now: number): number[] {
  const counts = story.map(() => 0);
  for (const { of, counts: own } of cameOut(sourcesAt(story, now))) counts[of.level] = own;
  return counts;
}

const sum = (counts: readonly number[]) => counts.reduce((sum, one) => sum + one, 0);

/** By how much a picture has changed from one to the next: how much of it is drawn from something else now. */
function changed(before: readonly number[], after: readonly number[]): number {
  const looks = Math.abs(sum(after) - sum(before));
  return (looks + sum(after.map((own, at) => Math.abs(own - (before[at] ?? 0))))) / 2;
}

function randomStories(count: number): Story[] {
  const random = randomWholes(3601n);
  return Array.from({ length: count }, (): Story => {
    const levels = random(1, 6);
    const isBare = random(0, 3) === 0;
    return Array.from({ length: levels }, (_, level) => {
      return level === 0 && !isBare ? Number.NEGATIVE_INFINITY : random(0, 1000) / 1000;
    });
  });
}

describe('what is drawn of a late tile', () => {
  test('a late picture parent never erases its ready child during the zoom blend', () => {
    for (const counts of [0, 0.01, 0.5, 0.99, 1]) {
      for (const fine of [0, 0.2, 0.7, 1]) {
        for (const coarse of [0, 0.3, 0.9, 1]) {
          const source = sourcesAt([0, 0], 1);
          const own = source.slice(0, 1).map((s) => ({ ...s, counts: fine }));
          const over = source.slice(1).map((s) => ({ ...s, counts: coarse }));
          const shown = bothOf(own, counts, over, true);
          expect(sum(shown.map((p) => p.counts))).toBeCloseTo(Math.max(fine, coarse), 10);
          expect(sum(bothOf(own, counts, over).map((p) => p.counts))).toBeCloseTo(
            fine * counts + coarse * (1 - counts),
            10,
          );
        }
      }
    }
  });

  test('one that comes alone comes out over the coarser one evenly', () => {
    const story = [Number.NEGATIVE_INFINITY, 1];
    for (const gone of [-0.1, 0, 0.2, 0.5, 0.8, 1, 9]) {
      const [coarse, fine] = countsAt(story, 1 + BEGINS_AFTER + gone * COMES_OUT);
      const out = Math.min(1, Math.max(0, gone));
      expect(fine, `${gone}`).toBeCloseTo(out, 9);
      expect(coarse, `${gone}`).toBeCloseTo(1 - out, 9);
    }
  });

  test('what comes in one burst comes out together, so nothing coarser is drawn on the way', () => {
    const story = [Number.NEGATIVE_INFINITY, 1, 1 + 0.4 * BEGINS_AFTER, 1 + 0.9 * BEGINS_AFTER];
    for (const gone of [0, 0.3, 0.9]) {
      const counts = countsAt(story, 1 + BEGINS_AFTER + gone * COMES_OUT);
      expect(counts.map((own) => own.toFixed(6))).toEqual(
        [1 - gone, 0, 0, gone].map((own) => own.toFixed(6)),
      );
    }
  });

  test('whatever comes, and in whatever order, no picture leaps and none goes back', () => {
    let later = 0;
    for (const story of randomStories(400)) {
      const words = JSON.stringify(story);
      const best = story.length - 1;
      let before = countsAt(story, 0);
      let rank = 0;
      const end = 1 + BEGINS_AFTER + story.length * COMES_OUT + PICTURE;
      for (let now = PICTURE; now < end; now += PICTURE) {
        const after = countsAt(story, now);
        expect(changed(before, after), `${words} at ${now}`).toBeLessThan(PICTURE / COMES_OUT + 1e-9);
        // The coarse look stands below all tiles.
        const next = sum(after.map((own, level) => own * (level + 1)));
        expect(next, `${words} at ${now}`).toBeGreaterThan(rank - 1e-9);
        expect(sum(after)).toBeLessThan(1 + 1e-9);
        if (now - (story[best] ?? 0) > BEGINS_AFTER + COMES_OUT && (after[best] ?? 0) < 1) later += 1;
        [before, rank] = [after, next];
      }
      expect(before, words).toEqual(story.map((_, level) => (level === best ? 1 : 0)));
    }
    // What comes while something else comes out waits for that.
    expect(later).toBeGreaterThan(500);
  });

  test('what comes just in time for a change is in it in every picture, however the times are rounded', () => {
    for (const apart of [BEGINS_AFTER, COMES_OUT, BEGINS_AFTER + COMES_OUT]) {
      for (let first = 0.1; first < 1; first += 0.037) {
        const story = [Number.NEGATIVE_INFINITY, first, first + apart];
        let before = countsAt(story, 0);
        for (let picture = 1; picture < 150; picture += 1) {
          const after = countsAt(story, Math.round((picture * 1000) / 60) / 1000);
          expect(changed(before, after), `${first} and ${apart} more`).toBeLessThan(0.018 / COMES_OUT);
          before = after;
        }
      }
    }
  });

  test('of a tile and the one over it each keeps its share, and what is drawn from the same grid counts once', () => {
    const now = 1 + BEGINS_AFTER + 0.4 * COMES_OUT;
    const fine = sourcesAt([Number.NEGATIVE_INFINITY, 1, 1], now);
    const coarse = sourcesAt([Number.NEGATIVE_INFINITY, 1], now);
    const parts = bothOf(cameOut(fine), 0.25, cameOut(coarse));
    const counts = new Map(parts.map(({ of, counts }) => [of.level, counts]));
    expect(counts.get(2)).toBeCloseTo(0.25 * 0.4, 9);
    expect(counts.get(1)).toBeCloseTo(0.75 * 0.4, 9);
    expect(counts.get(0)).toBeCloseTo(0.6, 9);
    expect(parts).toHaveLength(3);
    // A level that is only just coming in counts for nothing, so nothing of it is drawn.
    expect(bothOf(cameOut(fine), 0, cameOut(coarse)).map(({ of }) => of.level)).toEqual([1, 0]);
  });
});
