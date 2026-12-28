import { type Spread, spreadOf } from '../../apps/rig/spread.ts';
import { timesFrom } from '../../engine/gpu/timers.ts';
import type { Built, Gathered, Heard, Refresh, Stamped, Took } from './listen.ts';

/* From all that was gathered on a leg of the ride to the few numbers that say how it felt. */

/** How one leg went. All times are in milliseconds. */
export interface Told {
  readonly leg: string;
  readonly pictures: number;
  readonly seconds: number;
  /** From one picture to the next. */
  readonly gap: Spread;
  /** The pictures that had their time and were never drawn. */
  readonly leftOut: number;
  /** How wide the view was at the longest gap, in metres. */
  readonly worstAt: number;
  /** From what a person did until the first picture that can answer it. */
  readonly answered: number;
  /** The longest that each thread was too busy for a refresh of the screen. It says whose a long gap is. */
  readonly pageHeld: number;
  readonly engineHeld: number;
  /** The share of pictures that something finer was still on its way for. */
  readonly coarse: number;
  /** The engine's thread, for each picture. */
  readonly thread?: Spread;
  readonly chip?: Spread;
  /** The chip by its own clock: the whole picture, and what each pass adds to it. */
  readonly passes?: Passes;
  readonly files: number;
  readonly bytes: number;
  /** The most bytes that came within one second. */
  readonly bytesASecond: number;
  /** The most that the textures and buffers on the chip took so far, in bytes. */
  readonly onChip: number;
  /** The fewest pixels that a picture was drawn with. */
  readonly pixels: number;
  /** The same leg by how wide the view was, in the order of the way. */
  readonly stretches: readonly Stretch[];
}

/** How long the chip worked by its own clock, by the names of the passes. `whole` is all of them together. */
export type Passes = Readonly<Record<string, Spread>>;

/** The part of a leg in which the view was between one width and the next, which is four times narrower. */
export interface Stretch {
  /** The middle of the two widths, in metres. */
  readonly width: number;
  readonly pictures: number;
  /** The longest from one picture to the next. */
  readonly longest: number;
  readonly coarse: number;
  readonly chip?: Spread;
  readonly passes?: Passes;
}

/** A leg that somebody began at an instant. What was there before that is no part of it. */
export function toldOf(leg: string, began: number, gathered: Gathered): Told | undefined {
  const since = <Entry extends readonly [number, ...unknown[]]>(entries: readonly Entry[]) => {
    return entries.filter(([at]) => at >= began);
  };
  const stamped = since(gathered.stamped);
  const heard = gathered.heard.filter(({ at }) => at >= began);
  const { room } = gathered;
  const [turns, chip, files] = [since(gathered.turns), since(gathered.chip), since(gathered.files)];
  const [first, last] = [heard[0], heard.at(-1)];
  if (!first || !last || first === last) return undefined;
  const steps = heard.slice(1).map((shown, index) => {
    const before = heard[index] ?? shown;
    return { lasted: shown.at - before.at, leftOut: shown.picture - before.picture - 1, at: shown.width };
  });
  const worst = steps.reduce((one, other) => (other.lasted > one.lasted ? other : one));
  const thread = spreadOfTook(turns);
  const onTheChip = spreadOfTook(chip);
  const passes = passesOf(stamped);
  return {
    leg,
    pictures: heard.length,
    seconds: (last.at - first.at) / 1000,
    gap: spreadOf(steps.map(({ lasted }) => lasted)),
    leftOut: steps.reduce((sum, step) => sum + Math.max(0, step.leftOut), 0),
    worstAt: worst.at,
    answered: first.at - began,
    pageHeld: longestStep(since(gathered.page)),
    engineHeld: longestStep(since(gathered.engine)),
    coarse: shareCoarse(heard),
    ...(thread && { thread }),
    ...(onTheChip && { chip: onTheChip }),
    ...(passes && { passes }),
    files: files.length,
    bytes: files.reduce((sum, [, , bytes]) => sum + bytes, 0),
    bytesASecond: mostInASecond(files.map(([at, lasted, bytes]) => [at + lasted, bytes])),
    onChip: Math.max(0, ...room.map(([, bytes]) => bytes)),
    pixels: Math.min(...heard.map(({ pixels }) => pixels)),
    stretches: stretchesOf(heard, chip, stamped),
  };
}

function stretchesOf(
  heard: readonly Heard[],
  chip: readonly Took[],
  stamped: readonly Stamped[],
): readonly Stretch[] {
  const stretchAt = (width: number) => Math.floor(Math.log(width) / Math.log(4));
  const found = new Map<number, { shown: Heard[]; longest: number }>();
  heard.forEach((shown, index) => {
    const stretch = found.get(stretchAt(shown.width)) ?? { shown: [], longest: 0 };
    stretch.shown.push(shown);
    stretch.longest = Math.max(stretch.longest, shown.at - (heard[index - 1]?.at ?? shown.at));
    found.set(stretchAt(shown.width), stretch);
  });
  /** Sorts what the chip told by the stretch of its picture. The page hears of a picture just after the chip was given it. */
  const sorted = <Entry extends readonly [number, ...unknown[]]>(entries: readonly Entry[]) => {
    let next = 0;
    return Map.groupBy(entries, ([at]) => {
      while (next < heard.length && (heard[next]?.at ?? at) < at) next += 1;
      const shown = heard[next];
      return shown && stretchAt(shown.width);
    });
  };
  const [took, clocked] = [sorted(chip), sorted(stamped)];
  return [...found].map(([stretch, { shown, longest }]) => {
    const [chip, passes] = [spreadOfTook(took.get(stretch) ?? []), passesOf(clocked.get(stretch) ?? [])];
    return {
      width: 2 * 4 ** stretch,
      pictures: shown.length,
      longest,
      coarse: shareCoarse(shown),
      ...(chip && { chip }),
      ...(passes && { passes }),
    };
  });
}

function passesOf(stamped: readonly Stamped[]): Passes | undefined {
  const times = stamped.flatMap(([, passes, instants]) => {
    return timesFrom(BigInt64Array.from(instants, BigInt), passes) ?? [];
  });
  if (times.length === 0) return undefined;
  const names = new Set(times.flatMap(({ passes }) => Object.keys(passes)));
  const spreads = [...names].map((name) => {
    return [name, spreadOf(times.map(({ passes }) => passes[name] ?? 0))] as const;
  });
  return { whole: spreadOf(times.map(({ whole }) => whole)), ...Object.fromEntries(spreads) };
}

function shareCoarse(heard: readonly Heard[]): number {
  return heard.filter(({ settled }) => /coarse|not here/.test(settled)).length / heard.length;
}

function longestStep(refreshes: readonly Refresh[]): number {
  const steps = refreshes.slice(1).map(([at], index) => at - (refreshes[index]?.[0] ?? at));
  return Math.max(0, ...steps);
}

function spreadOfTook(took: readonly Took[]): Spread | undefined {
  return took.length > 0 ? spreadOf(took.map(([, lasted]) => lasted)) : undefined;
}

/** The most that comes within any one second. */
export function mostInASecond(came: readonly (readonly [at: number, bytes: number])[]): number {
  const sorted = came.toSorted(([one], [other]) => one - other);
  let [most, sum, from] = [0, 0, 0];
  for (const [at, bytes] of sorted) {
    sum += bytes;
    for (let oldest = sorted[from]; oldest && at - oldest[0] >= 1000; oldest = sorted[from]) {
      sum -= oldest[1];
      from += 1;
    }
    most = Math.max(most, sum);
  }
  return most;
}

/** How a jump went: from what a person did until a picture answers it, and until that one is as fine as it gets. */
export interface Jump {
  readonly jump: string;
  /** Nothing where no picture came in the time that was waited. */
  readonly seen?: number;
  readonly sharp?: number;
  readonly files: number;
  readonly bytes: number;
}

/**
 * A jump at an instant. It is seen with the first picture after it that shows something. While the shaders are being built,
 * or nothing is known of what is to be seen, there is only the empty page.
 */
export function jumpOf(jump: string, at: number, { heard, files }: Gathered): Jump {
  const after = heard.filter((shown) => shown.at > at);
  const lastCoarse = after.findLastIndex(({ settled }) => /coarse|not here/.test(settled));
  const [seen, sharp] = [after.find(({ settled }) => settled !== 'not here yet'), after[lastCoarse + 1]];
  const came = files.filter(([asked]) => asked >= at);
  return {
    jump,
    ...(seen && { seen: seen.at - at }),
    ...(sharp && { sharp: sharp.at - at }),
    files: came.length,
    bytes: came.reduce((sum, [, , bytes]) => sum + bytes, 0),
  };
}

/** A width in the words of the page, more or less. */
export function widthInWords(metres: number): string {
  if (metres >= 9.46e15) return `${short(metres / 9.46e15)} light-years`;
  if (metres >= 1000) return `${short(metres / 1000)} km`;
  return metres >= 0.01 ? `${short(metres)} m` : `${metres.toExponential(1)} m`;
}

function short(value: number): string {
  return value >= 1e7 ? value.toExponential(1) : Number(value.toPrecision(2)).toLocaleString('en');
}

/** The table of the legs, for a page of the repository. */
export function tableOf(legs: readonly Told[]): string {
  const rows = legs.map((leg) => {
    const { gap, thread, chip } = leg;
    const spread = (of: Spread | undefined) =>
      of ? `${fine(of.middle)}, ${fine(of.p95)}, ${fine(of.most)}` : '';
    return [
      leg.leg,
      `${leg.pictures} in ${leg.seconds.toFixed(1)} s`,
      `${fine(gap.middle)}, ${fine(gap.p99)}, ${fine(gap.most)}`,
      `${leg.leftOut}`,
      widthInWords(leg.worstAt),
      `${fine(leg.pageHeld)}, ${fine(leg.engineHeld)}`,
      fine(leg.answered),
      `${Math.round(100 * leg.coarse)}%`,
      spread(thread),
      spread(chip),
      `${leg.files}, ${(leg.bytes / 1e6).toFixed(2)} MB`,
      `${Math.round(leg.onChip / 2 ** 20)} MiB`,
    ];
  });
  return lines(
    [
      'Leg',
      'Pictures',
      'Gap in ms: middle, 99%, longest',
      'Left out',
      'Longest at',
      'Longest without a refresh in ms: page, engine',
      'First answer in ms',
      'Still coarse',
      'Thread in ms: middle, 95%, most',
      'Chip in ms: middle, 95%, most',
      'Came over the line',
      'On the chip',
    ],
    rows,
  );
}

/** The table of one leg by how wide the view was. */
export function tableOfStretches({ stretches }: Told): string {
  return lines(
    ['Around', 'Pictures', 'Longest gap in ms', 'Still coarse', 'Chip in ms: middle, 95%, most'],
    stretches.map(({ width, pictures, longest, coarse, chip }) => [
      widthInWords(width),
      `${pictures}`,
      fine(longest),
      `${Math.round(100 * coarse)}%`,
      chip ? `${fine(chip.middle)}, ${fine(chip.p95)}, ${fine(chip.most)}` : '',
    ]),
  );
}

/** The table of what each pass costs the chip by its own clock, in the middle and for 95 of 100 pictures. */
export function tableOfPasses(parts: readonly { readonly of: string; readonly passes?: Passes }[]): string {
  const names = [...new Set(parts.flatMap(({ passes }) => Object.keys(passes ?? {})))];
  return lines(
    ['The chip by its own clock, in ms: middle, 95%', ...names],
    parts
      .filter(({ passes }) => passes !== undefined)
      .map(({ of, passes }) => [
        of,
        ...names.map((name) => {
          const spread = passes?.[name];
          return spread ? `${fine(spread.middle)}, ${fine(spread.p95)}` : '';
        }),
      ]),
  );
}

/** The table of the shaders that were built, in the order in which that began. */
export function tableOfBuilt(built: readonly Built[]): string {
  return lines(
    ['Shader', 'Begun after', 'Took'],
    built
      .toSorted(([one], [other]) => one - other)
      .map(([at, lasted, shader]) => [shader, `${Math.round(at)} ms`, `${Math.round(lasted)} ms`]),
  );
}

/** The table of the jumps. */
export function tableOfJumps(jumps: readonly Jump[]): string {
  const inMs = (time: number | undefined) => (time === undefined ? 'never' : `${Math.round(time)} ms`);
  return lines(
    ['Jump', 'First picture', 'Sharp', 'Came over the line'],
    jumps.map(({ jump, seen, sharp, files, bytes }) => {
      return [jump, inMs(seen), inMs(sharp), `${files}, ${(bytes / 1e6).toFixed(2)} MB`];
    }),
  );
}

function fine(time: number): string {
  return time.toFixed(1);
}

function lines(head: readonly string[], rows: readonly (readonly string[])[]): string {
  return [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');
}
