import type { Theme } from '../../contract/theme.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Painted, ThemeShare } from '../shared/theme.ts';

/* How one theme goes over into another, by decision note D-0233. Nothing else about a picture changes meanwhile. */

const { seconds: TAKES } = limits.pictures.changeOfTheme;

/** What a picture is painted in, and where that is on its way to. */
export interface Painting {
  readonly painted: Painted;
  /** The theme that was asked for last. */
  readonly to: Theme;
  /** While it comes in: what the picture was painted in when it set out, and for how many seconds it has come in. */
  readonly change?: { readonly from: readonly ThemeShare[]; readonly seconds: number };
}

export function paintedIn(theme: Theme): Painting {
  return { painted: theme, to: theme };
}

/**
 * What the next picture is painted in, so many seconds after the last one. Another theme sets out from what the last picture
 * showed, even where that was still on its way itself. Until all is built that it asks for, none of it shows.
 */
export function painting(last: Painting, theme: Theme, seconds: number, canPaint: boolean): Painting {
  const { painted, to, change } = last;
  if (theme !== to) {
    const from = typeof painted === 'string' ? [{ theme: painted, counts: 1 }] : painted;
    return { painted: between(from, theme, 0), to: theme, change: { from, seconds: 0 } };
  }
  if (!change || !canPaint) return last;
  const { from } = change;
  const gone = change.seconds + seconds;
  if (gone >= TAKES) return paintedIn(theme);
  return { painted: between(from, theme, softly(gone / TAKES)), to, change: { from, seconds: gone } };
}

/** What stands between what a picture was painted in and another theme, once so much of that has come in. */
function between(from: readonly ThemeShare[], to: Theme, share: number): readonly ThemeShare[] {
  const before = from.find(({ theme }) => theme === to)?.counts ?? 0;
  const others = from
    .filter(({ theme, counts }) => theme !== to && counts > 0)
    .map(({ theme, counts }) => ({ theme, counts: counts * (1 - share) }));
  return [...others, { theme: to, counts: before + (1 - before) * share }];
}

/** From 0 to 1, without a jolt at either end. */
function softly(gone: number): number {
  return gone * gone * (3 - 2 * gone);
}
