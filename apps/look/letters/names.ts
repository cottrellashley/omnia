import type { Life } from '../draw/faces.ts';
import type { Place } from '../draw/places.ts';
import type { Ink, Strokes } from '../draw/strokes.ts';
import { ALPHABET } from './alphabet.ts';

export interface Name {
  readonly text: string;
  /** The place that the middle of the name belongs to. */
  readonly at: Place;
  /** How far over that place the name stands, and how high its letters are, in pixels of a screen that is 1600 high. */
  readonly above: number;
  readonly high: number;
  /** The levels at which it is written and is taken away again. */
  readonly from: number;
  readonly until: number;
  readonly life: Life;
  /** How far the name turns with what it names, in degrees. */
  readonly turn?: number;
  /** Names of water lean over, as they do on old maps. */
  readonly leans?: boolean;
  readonly ink?: Ink;
  /** Whether the drawing behind the letters is cleared away. */
  readonly cleared?: boolean;
}

/** The space between two letters, as a share of their height. Names of places are set wide. */
const SPACE = 0.34;
const WORD = 0.62;
/** The edge of the broad pen lies at this angle, so what goes down is thick and what goes across is thin. */
const NIB = 0.55;

export function measure(text: string): number {
  return [...text].reduce(
    (sum, sign) => sum + (sign === ' ' ? WORD : (ALPHABET[sign]?.wide ?? 0) + SPACE),
    -SPACE,
  );
}

/** Writes a name with the pen that draws everything else. Its letters keep their size on the screen. */
export function write(strokes: Strokes, name: Name): void {
  const {
    text,
    at,
    above,
    high,
    from,
    until,
    life,
    turn = 0,
    leans = false,
    ink = 'black',
    cleared = true,
  } = name;
  const wide = measure(text);
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const place = (x: number, y: number): readonly [number, number] => {
    const [a, b] = [(x - wide / 2 + (leans ? 0.24 * y : 0)) * high, y * high + above];
    return [a * cos - b * sin, a * sin + b * cos];
  };
  const standing = { life, rise: [-1e4, 2e4], thing: 9 } as const;
  let x = 0;
  for (const sign of text) {
    const letter = ALPHABET[sign];
    if (letter === undefined) {
      x += WORD;
      continue;
    }
    for (const pull of letter.pulls) {
      const [a, b] = [pull[0], pull[1]];
      const [c, d] = [pull[pull.length - 2] ?? 0, pull[pull.length - 1] ?? 0];
      const [e, f] = pull.length === 6 ? [pull[2], pull[3]] : [(a + c) / 2, (b + d) / 2];
      const [p, q, r] = [place(x + a, b), place(x + e, f), place(x + c, d)];
      const angle = Math.atan2(d - b, c - a);
      const thick = 0.5 + 0.62 * Math.abs(Math.sin(angle - NIB));
      const letters = {
        ...{ ...standing, from: at, bend: [p[0], p[1], q[0]] as const, to: [q[1], r[0], r[1]] as const },
        ...{ ink, level: from, retires: until },
        // The letters are written one after the other.
        root: wide > 0 ? Math.min(1, (x + a) / wide) : 0,
        over: 1e5,
      } as const;
      const width = 0.105 * high * thick;
      if (cleared) strokes.add({ ...letters, sort: 'cleared', width: width + 0.42 * high });
      strokes.add({ ...letters, sort: 'letter', width });
    }
    x += letter.wide + SPACE;
  }
}
