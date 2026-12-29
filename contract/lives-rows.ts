import { type LivesEntry, type StaysPage, sizeOfStep, stepOfSize } from './lives.ts';
import type { PageLink, PageName } from './pages.ts';
import type { ExactDate, Span } from './time/dates.ts';

/*
 * How a page of the directory writes what stands in a tile.
 *
 * Where a town is full, one tile has thousands of pages of stays, and whoever looks there waits for the names of them all.
 * So each of them is a row of plain numbers. Many of them share their dates and their models. Those stand once, and a row
 * says which of them it means.
 */

/** The entry of a tile, as the file of the page holds it. */
export interface LivesInRows extends Pick<LivesEntry, 'heights' | 'below'> {
  /** The dates that the rows speak of, each once. */
  readonly dates: readonly ExactDate[];
  /** How long the longest stays of the rows last, each once. */
  readonly spans: readonly Span[];
  /** The models that the rows speak of, each once. */
  readonly models: readonly PageLink[];
  readonly rows: readonly Row[];
}

/** One page of stays. */
export type Row = readonly [
  page: PageName,
  bytes: number,
  face: number,
  level: number,
  x: number,
  y: number,
  lowest: number,
  highest: number,
  /** The places of its dates among `dates`. */
  from: number,
  to: number,
  /** The step of its largest stay, by `stepOfSize`. */
  largest: number,
  reach: number,
  /** The place of its longest stay among `spans`, or `ENDLESS`. */
  longest: number,
  /** `ITSELF` for what stands for itself. */
  standsFor: number,
  /** The places of its models among `models`. */
  ...models: number[],
];

/** What a row says where one of its stays has no end. */
const ENDLESS = -1;
/** What a row says where its stays stand in for nothing else. */
const ITSELF = 0;

/** Some values, each kept once, in the order in which they came. */
class Once<Value> {
  readonly values: Value[] = [];
  readonly #places = new Map<string, number>();

  placeOf(value: Value): number {
    const written = JSON.stringify(value);
    const known = this.#places.get(written);
    if (known !== undefined) return known;
    this.#places.set(written, this.values.length);
    return this.values.push(value) - 1;
  }
}

/** Writes the entry of a tile. */
export function asRows({ pages, heights, below }: LivesEntry): LivesInRows {
  const [dates, spans, models] = [new Once<ExactDate>(), new Once<Span>(), new Once<PageLink>()];
  const rows = pages.map((page): Row => {
    return rowOf(page, {
      date: (date) => dates.placeOf(date),
      span: (span) => spans.placeOf(span),
      model: (model) => models.placeOf(model),
    });
  });
  return { heights, below, dates: dates.values, spans: spans.values, models: models.values, rows };
}

/** Where the dates, the spans and the models of a row stand. */
export interface Places {
  date(date: ExactDate): number;
  span(span: Span): number;
  model(model: PageLink): number;
}

/** Writes one page of stays. */
export function rowOf(
  { page, bytes, tile, heights, dates, largest, reach, longest, standsFor, models }: StaysPage,
  places: Places,
): Row {
  return [
    page,
    bytes,
    tile.face,
    tile.level,
    tile.x,
    tile.y,
    ...heights,
    places.date(dates.from),
    places.date(dates.to),
    stepOfSize(largest),
    reach,
    longest ? places.span(longest) : ENDLESS,
    standsFor ?? ITSELF,
    ...models.map(places.model),
  ];
}

/** Reads the entry of a tile. Rows that speak of one date, or of one model, share it. */
export function fromRows({ heights, below, dates, spans, models, rows }: LivesInRows): LivesEntry {
  const pages = rows.map((row): StaysPage => {
    const [
      page,
      bytes,
      face,
      level,
      x,
      y,
      lowest,
      highest,
      from,
      to,
      step,
      reach,
      longest,
      standsFor,
      ...of
    ] = row;
    return {
      page,
      bytes,
      tile: { face, level, x, y },
      heights: [lowest, highest],
      dates: { from: dates[from] as ExactDate, to: dates[to] as ExactDate },
      largest: sizeOfStep(step),
      reach,
      ...(longest !== ENDLESS && { longest: spans[longest] as Span }),
      ...(standsFor !== ITSELF && { standsFor }),
      models: of.map((model) => models[model] as PageLink),
    };
  });
  return { pages, heights, below };
}
