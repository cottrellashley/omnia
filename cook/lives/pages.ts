import {
  asColumns,
  chanceOf,
  FACES_A_PAGE,
  levelOfStay,
  OWN_BYTES,
  SHAPES_A_PAGE,
  STEPS_A_METRE,
  STEPS_ACROSS,
  STEPS_HIGH,
  STEPS_KEPT,
  type Stay,
  stepOfSize,
  type Whole,
} from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import { type PageLink, type StaysHeader, VERSION } from '../../contract/pages.ts';
import { FINEST, type Tile } from '../../contract/tiles.ts';
import {
  compareSpans,
  type ExactDate,
  type Span,
  spanBetween,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { isWithin, type Life } from '../../contract/time/life.ts';
import { inOrder } from '../block.ts';
import { CannotCook } from '../cannot.ts';
import { stretchOf } from '../map/keys.ts';
import { contentPage, type PageFile } from '../page.ts';
import { bandOf, type Cuttable, type Leaf } from './cut.ts';
import { placeOnFace, turnOnFace } from './place.ts';
import type { Carried, Standing } from './standing.ts';

/** Something that stands, once its place and its years are whole numbers. */
export interface Placed extends Omit<Standing, 'whole'>, Cuttable {
  readonly turn: number;
  /** What it says by the whole of a thing, where it is one of several stays that tell of it. */
  readonly whole?: Whole;
}

/** When a release starts, and what it calls now. */
export interface Times {
  readonly start: ExactDate;
  readonly present: ExactDate;
}

/** Works out where each of them stands on the cube round the body, and under which level it is kept. */
export function placed({ of, radius, standing }: Carried, { start, present }: Times): Placed[] {
  return standing.map(({ whole, ...one }): Placed => {
    const lasts = stretchOf(one.life, present);
    const [from, to] = [lasts.from, lasts.to].map((date) => toNanoseconds(spanBetween(start, date))) as [
      bigint,
      bigint,
    ];
    if (from < 0n) throw new CannotCook(`Something stands on "${of}" from before the release starts.`);
    const { bytes, faces } = one.shape ?? { bytes: [], faces: 0 };
    if (bytes.length > SHAPES_A_PAGE || faces > FACES_A_PAGE) {
      throw new CannotCook(
        `Something on "${of}" has a shape of ${bytes.length} bytes with ${faces} faces. A page holds ${SHAPES_A_PAGE} bytes and ${FACES_A_PAGE} faces. Make it simpler, or cut it in two.`,
      );
    }
    const level = levelOfStay(radius, one.size);
    const place = placeOnFace(one.way, level);
    return {
      ...one,
      ...place,
      level,
      from,
      to,
      band: bandOf({ from, to }),
      turn: turnOnFace(place.face, one.way, one.facing),
      ...(whole && { whole: wholeOf(of, one, whole) }),
    };
  });
}

/** What a stay says by the whole of a thing. */
function wholeOf(of: Id, { way, life }: Pick<Standing, 'way' | 'life'>, whole: Life): Whole {
  if (!isWithin(life, whole)) {
    throw new Error(`Something stands on "${of}" before or after the whole of it is there.`);
  }
  const { start, end } = whole;
  // The same thing may be larger in one stay than in another, and is then kept in other steps. So its place is taken here
  // in the finest ones.
  const chance = chanceOf(placeOnFace(way, FINEST), start.date);
  return { chance, ...(end && { lasts: spanBetween(start.date, end.date) }) };
}

/** How long a stay lasts, or the whole of the thing that it is one of several stays of. What is there still has no end. */
export function lastsOf({ whole, life }: Pick<Placed, 'whole' | 'life'>): Span | undefined {
  if (whole) return whole.lasts;
  return life.end && spanBetween(life.start.date, life.end.date);
}

/** A page of stays in its file, and what the directory has to say of it. */
export interface StaysOnPage extends Leaf<Placed>, PageLink {
  readonly file: PageFile;
}

/** Writes the page for what stands in a tile. */
export async function pageOfStays(carried: Carried, leaf: Leaf<Placed>): Promise<StaysOnPage> {
  const { of, plate, join } = carried;
  const stays = leaf.stays.toSorted(byModelAndDate);
  const instants = new Map<bigint, ExactDate>();
  for (const { from, to, life } of stays) {
    instants.set(from, life.start.date);
    if (life.end) instants.set(to, life.end.date);
  }
  const inTime = [...instants].sort(([a], [b]) => (a < b ? -1 : 1));
  const notches = new Map(inTime.map(([instant], notch) => [instant, notch]));
  const models = [...new Set(stays.flatMap(({ model }) => (model ? [model.page] : [])))];
  const base = Math.floor(
    stays.reduce((least, { height }) => Math.min(least, height), Number.POSITIVE_INFINITY),
  );
  const written = stays.map((stay): Stay => {
    const { from, to, life, turn, model, sure, own, whole } = stay;
    const height = Math.round(stay.height * STEPS_A_METRE) - base * STEPS_A_METRE;
    if (height >= STEPS_HIGH) {
      throw new CannotCook(`The ground on "${of}" rises by ${height / STEPS_A_METRE} m in one page.`);
    }
    if (own.length !== OWN_BYTES) {
      throw new Error(`Something on "${of}" has ${own.length} bytes of its own, and not ${OWN_BYTES}.`);
    }
    return {
      start: notches.get(from) as number,
      ...(life.end && { end: notches.get(to) as number }),
      ...placeInTile(leaf.tile, stay),
      turn,
      height,
      size: stepOfSize(stay.size),
      ...(model && { model: models.indexOf(model.page) }),
      sure,
      own,
      ...(whole && { whole }),
    };
  });
  const own = stays.flatMap(({ shape }) => (shape ? [shape.bytes] : []));
  if (own.length > 0 && !join) throw new Error(`Nobody puts the shapes of what stands on "${of}" together.`);
  const shapes = own.length > 0 && join ? join(own) : new Uint8Array();
  const dates = inTime.map(([, date]) => date);
  const wholes = stays.filter(({ whole }) => whole).length;
  const things = stays.flatMap(({ id }, row) => (id === undefined ? [] : [{ row, id }]));
  const head: StaysHeader = {
    contract: VERSION,
    holds: 'stays',
    of,
    plate,
    tile: leaf.tile,
    entries: stays.length,
    dates: dates.length,
    first: (dates[0] as ExactDate).day,
    base,
    models,
    ...(wholes > 0 && { wholes }),
    ...(things.length > 0 && { things }),
    shapes: shapes.length,
  };
  const file = await contentPage(head, [], [asColumns(dates, written), shapes]);
  return { ...leaf, stays, file, page: file.name, bytes: file.file.length };
}

/** The place of a stay in the steps of a tile that it stands in. */
function placeInTile({ level, x, y }: Tile, stay: Placed): Pick<Stay, 'across' | 'up'> {
  const finer = STEPS_ACROSS / STEPS_KEPT / 2 ** (stay.level - level);
  return { across: stay.across * finer - x * STEPS_ACROSS, up: stay.up * finer - y * STEPS_ACROSS };
}

/**
 * The order in a page: first what has a shape of its own, and then the copies of one model after those of another. So
 * whoever draws them finds the copies of a model in one row. The order says nothing of the order of the recipes.
 */
function byModelAndDate(a: Placed, b: Placed): number {
  return (
    inOrder(a.model?.page ?? '', b.model?.page ?? '') ||
    inTimeOrder(a.from, b.from) ||
    inTimeOrder(a.to, b.to) ||
    a.up - b.up ||
    a.across - b.across ||
    a.turn - b.turn ||
    a.height - b.height ||
    inOrder(a.sure, b.sure) ||
    byWhole(a.whole, b.whole) ||
    inOrder(a.id ?? '', b.id ?? '') ||
    byBytes(a.own, b.own) ||
    byBytes(a.shape?.bytes ?? NONE, b.shape?.bytes ?? NONE)
  );
}

const NONE = new Uint8Array();

function byWhole(a?: Whole, b?: Whole): number {
  if (!a || !b) return Number(a !== undefined) - Number(b !== undefined);
  if (!a.lasts || !b.lasts) {
    return Number(b.lasts !== undefined) - Number(a.lasts !== undefined) || a.chance - b.chance;
  }
  return compareSpans(a.lasts, b.lasts) || a.chance - b.chance;
}

function inTimeOrder(a: bigint, b: bigint): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function byBytes(a: Uint8Array, b: Uint8Array): number {
  const at = a.findIndex((byte, place) => byte !== b[place]);
  return at < 0 ? a.length - b.length : (a[at] as number) - (b[at] ?? -1);
}
