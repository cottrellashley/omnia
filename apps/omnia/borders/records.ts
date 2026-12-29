import type { Pair } from '../../../contract/places.ts';

/** Astronomical years, as in Omnia's calendar. Year 0 is 1 BC. The year ‘to’ is the first year absent. */
interface Years {
  readonly from: number;
  readonly to: number;
}

export interface Polity extends Years {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly of?: readonly string[];
  readonly whole?: boolean;
}

export interface Period extends Years {
  readonly file: string;
}

export interface BorderIndex {
  readonly polities: readonly Polity[];
  readonly periods: readonly Period[];
}

export interface Territory {
  readonly polity: Polity;
  /** Outer rings turn anticlockwise, holes clockwise. Each closes back to its first corner. */
  readonly rings: readonly (readonly Pair[])[];
}

export interface BorderPeriod extends Period {
  readonly changes: readonly { readonly from: number; readonly territories: readonly Territory[] }[];
}

function fields(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

function atlas(input: unknown): input is Record<string, unknown> {
  return fields(input) && input.format === 'borders@1' && input.time === 'year';
}

function dated(input: unknown): input is Record<string, unknown> & Years {
  return (
    fields(input) &&
    typeof input.from === 'number' &&
    typeof input.to === 'number' &&
    Number.isSafeInteger(input.from) &&
    Number.isSafeInteger(input.to) &&
    input.from < input.to
  );
}

function text(input: unknown): input is string {
  return typeof input === 'string' && input.trim().length > 0;
}

export function parseIndex(input: unknown): BorderIndex {
  if (
    !atlas(input) ||
    !Array.isArray(input.polities) ||
    !Array.isArray(input.periods) ||
    !input.polities.length ||
    !input.periods.length
  ) {
    throw new Error('The border index needs a list of polities and a list of periods in years.');
  }

  const ids = new Set<string>();
  const polities = input.polities.map((p: unknown, i): Polity => {
    if (
      !dated(p) ||
      !text(p.id) ||
      ids.has(p.id) ||
      !text(p.name) ||
      !text(p.region) ||
      (p.whole !== undefined && typeof p.whole !== 'boolean') ||
      (p.of !== undefined && (!Array.isArray(p.of) || !p.of.every(text)))
    ) {
      throw new Error(`Check the name, unique id, region, dates and group of polity ${i + 1}.`);
    }
    ids.add(p.id);
    return {
      id: p.id,
      name: p.name,
      region: p.region,
      from: p.from,
      to: p.to,
      ...(p.whole === undefined ? {} : { whole: p.whole }),
      ...(p.of === undefined ? {} : { of: p.of }),
    };
  });
  for (const p of polities) {
    if (p.of?.some((id) => !ids.has(id))) throw new Error(`Check the group named by ${p.name}.`);
  }

  const files = new Set<string>();
  let end = -Infinity;
  const periods = input.periods.map((p: unknown, i): Period => {
    if (
      !dated(p) ||
      p.from < end ||
      !text(p.file) ||
      !/^[a-z0-9_-]+\.json$/.test(p.file) ||
      files.has(p.file)
    ) {
      throw new Error(
        `Check the dates and file name of border period ${i + 1}. Periods must be in order without overlap.`,
      );
    }
    end = p.to;
    files.add(p.file);
    return { from: p.from, to: p.to, file: p.file };
  });
  return { polities, periods };
}

export function availableAt(index: BorderIndex, year: number): Period | undefined {
  return index.periods.find((period) => period.from <= year && year < period.to);
}

// Each line starts with an absolute pair and continues in integer steps from there.
// Scale only after adding, so two ways to the same corner give identical coordinates.
function line(input: unknown, step: number, i: number): Pair[] {
  if (!Array.isArray(input) || input.length < 4 || input.length % 2 || !input.every(Number.isSafeInteger)) {
    throw new Error(`Border line ${i} needs at least two pairs of integers.`);
  }
  const points: Pair[] = [];
  let x = 0;
  let y = 0;
  for (let j = 0; j < input.length; j += 2) {
    x += input[j];
    y += input[j + 1];
    const point: Pair = [x * step, y * step];
    if (Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90) {
      throw new Error(`Border line ${i} goes outside the globe.`);
    }
    const prev = points.at(-1);
    if (prev && same(prev, point)) throw new Error(`Border line ${i} repeats a corner without moving.`);
    points.push(point);
  }
  return points;
}

function same(a: Pair, b: Pair): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

// Many spans differ by just one island or one frontier. Share the rest within this period.
function ringReader(lines: readonly Pair[][]) {
  const rings = new Map<string, Pair[]>();
  return (refs: unknown): Pair[] => {
    if (!Array.isArray(refs) || !refs.length || !refs.every(Number.isSafeInteger)) {
      throw new Error('Each border ring needs a list of line numbers.');
    }
    const key = refs.join(',');
    const known = rings.get(key);
    if (known) return known;

    const ring: Pair[] = [];
    for (const ref of refs) {
      // A negative reference reads the shared line backwards. -1 is the reverse of line 0.
      const reverse = ref < 0;
      const points = lines[reverse ? -1 - ref : ref];
      if (!points) throw new Error(`Missing border line for reference ${ref}.`);
      let i = reverse ? points.length - 1 : 0;
      const last = ring.pop();
      if (last && !same(last, points[i] as Pair))
        throw new Error(`Border line ${ref} does not meet its neighbour.`);
      for (; i >= 0 && i < points.length; i += reverse ? -1 : 1) ring.push(points[i] as Pair);
    }
    const closing = ring.pop();
    if (ring.length < 3 || !closing || !same(ring[0] as Pair, closing)) {
      throw new Error('Border lines must close around at least three corners.');
    }
    rings.set(key, ring);
    return ring;
  };
}

export function readPeriod(input: unknown, period: Period, index: BorderIndex): BorderPeriod {
  if (
    !atlas(input) ||
    input.from !== period.from ||
    input.to !== period.to ||
    typeof input.step !== 'number' ||
    !Number.isFinite(input.step) ||
    input.step <= 0 ||
    !Array.isArray(input.lines) ||
    !Array.isArray(input.spans)
  ) {
    throw new Error(`Check the dates, step, lines and spans of ${period.file} against the border index.`);
  }

  const { step } = input;
  const readRing = ringReader(input.lines.map((points: unknown, i) => line(points, step, i)));
  const byId = new Map(index.polities.map((p) => [p.id, p]));
  const dates = new Set([period.from]);
  const spans: (Years & { territory: Territory })[] = [];
  for (const span of input.spans as unknown[]) {
    if (!dated(span) || !text(span.polity) || !Array.isArray(span.rings) || !span.rings.length) {
      throw new Error(`Each span in ${period.file} needs a polity, dates and rings.`);
    }
    const polity = byId.get(span.polity);
    if (!polity || span.from < polity.from || span.to > polity.to) {
      throw new Error(`Check the polity and dates of ${span.polity} in ${period.file}.`);
    }
    // Files repeat spans that cross a cut or even just touch it. Only keep the overlap.
    const from = Math.max(period.from, span.from);
    const to = Math.min(period.to, span.to);
    if (from >= to) continue;
    dates.add(from);
    if (to < period.to) dates.add(to);
    spans.push({ from, to, territory: { polity, rings: span.rings.map(readRing) } });
  }

  // Keep one list of references per change, in source order. Seeking needs no replay or decoding.
  const changes = [...dates]
    .sort((a, b) => a - b)
    .map((from) => {
      const territories = spans.filter((s) => s.from <= from && from < s.to).map((s) => s.territory);
      if (new Set(territories.map((t) => t.polity)).size !== territories.length) {
        throw new Error(`Check overlapping spans for the same polity in ${period.file} in year ${from}.`);
      }
      return { from, territories };
    });
  return { ...period, changes };
}

const empty: readonly Territory[] = [];

export function bordersAt(data: BorderPeriod, year: number): readonly Territory[] {
  if (year >= data.to) return empty;
  return data.changes.findLast((change) => change.from <= year)?.territories ?? empty;
}
