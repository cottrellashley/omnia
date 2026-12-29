import { describe, expect, test } from 'vitest';
import { THEMES, type Theme } from '../../contract/theme.ts';
import { type Painting, paintedIn, painting } from '../../engine/run/painting.ts';
import type { Painted } from '../../engine/shared/theme.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { chances } from '../brain/views.ts';

/* How one theme goes over into another, against what must always hold: nothing jumps, and it ends at what was asked for. */

const { seconds: TAKES } = limits.pictures.changeOfTheme;
const PICTURE = 1 / 60;

/** How much of each theme there is in a picture. */
function sharesIn(painted: Painted): ReadonlyMap<Theme, number> {
  if (typeof painted === 'string') return new Map([[painted, 1]]);
  return new Map(painted.map(({ theme, counts }) => [theme, counts]));
}

/** How far two pictures lie apart: the largest change of any theme's share. */
function apart(one: Painted, other: Painted): number {
  const [before, after] = [one, other].map(sharesIn) as [
    ReadonlyMap<Theme, number>,
    ReadonlyMap<Theme, number>,
  ];
  return Math.max(...THEMES.map((theme) => Math.abs((after.get(theme) ?? 0) - (before.get(theme) ?? 0))));
}

/** Some pictures one after the other, while the same theme is asked for. */
function goOn(from: Painting, theme: Theme, pictures: number, canPaint = true): Painting[] {
  const all = [from];
  for (let at = 0; at < pictures; at += 1) {
    all.push(painting(all[at] as Painting, theme, PICTURE, canPaint));
  }
  return all.slice(1);
}

describe('another theme', () => {
  test('comes in within half a second, and evenly from its first picture to its last', () => {
    const all = goOn(paintedIn('ink'), 'nocturne', 60);
    const last = all.findIndex(({ change }) => !change);
    // It sets out with the first picture that is asked for in it. Sixtieths of a second do not add up to a whole half.
    expect(Math.abs(last - TAKES / PICTURE)).toBeLessThanOrEqual(1);
    expect(all.slice(last).every(({ painted }) => painted === 'nocturne')).toBe(true);
    expect(all[0]?.painted).toEqual([
      { theme: 'ink', counts: 1 },
      { theme: 'nocturne', counts: 0 },
    ]);
    const half = sharesIn(all[TAKES / PICTURE / 2]?.painted as Painted);
    expect([half.get('ink'), half.get('nocturne')]).toEqual([expect.closeTo(0.5, 9), expect.closeTo(0.5, 9)]);
  });

  test('never makes a picture jump, however often and however quickly somebody asks for another one', () => {
    const lots = chances(403n);
    let now = paintedIn('ink');
    let theme: Theme = 'ink';
    for (let picture = 0; picture < 20_000; picture += 1) {
      if (lots.between(0, 1) < 0.1) theme = THEMES[Math.floor(lots.between(0, THEMES.length))] as Theme;
      const next = painting(now, theme, PICTURE, lots.between(0, 1) < 0.9);
      const shares = [...sharesIn(next.painted).values()];
      expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 9);
      expect(Math.min(...shares)).toBeGreaterThanOrEqual(0);
      // The middle of the way is half as quick again as the whole of it.
      expect(apart(now.painted, next.painted)).toBeLessThan((1.6 * PICTURE) / TAKES);
      now = next;
    }
    expect(goOn(now, 'survey', 60).at(-1)).toEqual(paintedIn('survey'));
  });

  test('shows nothing of itself until all is built that it asks for', () => {
    const waiting = goOn(paintedIn('ink'), 'diorama', 100, false);
    for (const { painted } of waiting) expect(apart('ink', painted)).toBe(0);
    // The picture asks for it from the first moment on. Else nobody would ever build it.
    expect(sharesIn(waiting[0]?.painted as Painted).has('diorama')).toBe(true);
    expect(goOn(waiting.at(-1) as Painting, 'diorama', 32).at(-1)).toEqual(paintedIn('diorama'));
  });

  test('that stands already changes nothing', () => {
    const stands = paintedIn('sunbeam');
    expect(painting(stands, 'sunbeam', PICTURE, true)).toBe(stands);
  });
});
