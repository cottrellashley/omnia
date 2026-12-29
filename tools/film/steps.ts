/* What a plan for `play.ts` holds, and how it is read. */

/** A hand's doing, then how long to wait, and then what is kept. Each part may be left out. */
export interface Step {
  /** Moves the pointer there without pressing it, in pixels from the upper left corner. */
  readonly point?: readonly [x: number, y: number];
  readonly click?: readonly [x: number, y: number];
  /** Clicks what this selector finds, such as `#pause`, which lets time go on. */
  readonly tap?: string;
  readonly type?: string;
  /** Presses a key by its name, such as `Enter`. */
  readonly press?: string;
  /** Turns the wheel until the view is so many metres wide. */
  readonly to?: number;
  /** Waits so many milliseconds. */
  readonly wait?: number;
  /** Works out a line of code in the page, and tells what comes of it. */
  readonly ask?: string;
  /** Waits until the picture has all that it needs, and keeps it under this name. */
  readonly shot?: string;
}

export interface Plan {
  /** The window, in pixels. */
  readonly window: readonly [width: number, height: number];
  /** What follows the address of the page: the world, and the view. */
  readonly link: string;
  readonly steps: readonly Step[];
}

const PARTS: Readonly<Record<keyof Step, (value: unknown) => boolean>> = {
  point: isSpot,
  click: isSpot,
  tap: isText,
  type: isText,
  press: isText,
  to: isLength,
  wait: isLength,
  ask: isText,
  shot: isText,
};

/** Reads a plan. It throws, in words, for whatever it does not know. */
export function planOf(text: string): Plan {
  const { window = [960, 600], link = '', steps } = JSON.parse(text);
  if (!isSpot(window)) throw new Error('"window" has to be a width and a height in pixels.');
  if (!Array.isArray(steps) || steps.length === 0) throw new Error('The plan has no "steps".');
  for (const [at, step] of steps.entries()) {
    for (const [name, value] of Object.entries(step)) {
      const isRight = PARTS[name as keyof Step];
      if (!isRight) {
        throw new Error(`Step ${at + 1} has "${name}". There are ${Object.keys(PARTS).join(', ')}.`);
      }
      if (!isRight(value))
        throw new Error(`Step ${at + 1} cannot use ${JSON.stringify(value)} as "${name}".`);
    }
  }
  return { window, link, steps } as Plan;
}

/** How much the wheel changes the width for 100 pixels. It is the row "The wheel" of docs/limits.md. */
const A_TURN = 1.049;

/** The pixels by which the wheel has to turn from one width to another. Fewer than none go in. */
export function pixelsTo(from: number, to: number): number {
  return (100 * Math.log(to / from)) / Math.log(A_TURN);
}

function isSpot(value: unknown): boolean {
  return Array.isArray(value) && value.length === 2 && value.every(isLength);
}

function isLength(value: unknown): boolean {
  return typeof value === 'number' && value > 0;
}

function isText(value: unknown): boolean {
  return typeof value === 'string' && value !== '';
}
