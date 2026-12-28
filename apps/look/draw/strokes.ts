import type { Life, Rise, Standing } from './faces.ts';
import { type Boxed, boxRound, foldsFor, windingAt } from './groups.ts';
import { half, inTwo, packTwo, type Words, wordsOf } from './packing.ts';
import { add, between, cross, minus, type Place, times } from './places.ts';

/** The pens by their number in the shader. */
export const INKS = {
  black: 0,
  blue: 1,
  rust: 2,
  green: 3,
  grey: 4,
  shade: 5,
  ochre: 6,
  light: 7,
  pencil: 8,
} as const;
export type Ink = keyof typeof INKS;

/**
 * What a stroke does. An edge is heavier on the side away from the lamp. A shade is seen only where no light falls. A
 * flow travels along its path on the beat. A plain one is always the same. A hill grows bold where the land leans away.
 * A cut is seen where a wall has opened. A letter keeps its size on the screen, over a stretch that is cleared for it.
 */
export const SORTS = {
  edge: 0,
  shade: 1,
  flow: 2,
  plain: 3,
  hill: 4,
  cut: 5,
  cleared: 6,
  letter: 7,
} as const;
export type Sort = keyof typeof SORTS;

export interface Stroke extends Standing {
  readonly from: Place;
  /** Where the curve bends to. Without one the stroke is straight. */
  readonly bend?: Place;
  readonly to: Place;
  /** The width in pixels, on a screen that is 1600 high. */
  readonly width: number;
  /** The stroke begins to grow where the picture is `widthOf(level)` metres wide. */
  readonly level: number;
  readonly ink?: Ink;
  readonly sort?: Sort;
  /** Where along it the stroke grows from: 0 at its start, 1 at its end. */
  readonly root?: number;
  /** The way that its face looks. */
  readonly facing?: Place;
  /** How far a surface may stand in front of the stroke without hiding it, in metres. */
  readonly over?: number;
  /**
   * Where the stroke comes out of a coarser one: how far from its own start, bend and end the same three points lie on
   * the coarser stroke. It begins there, so that nothing is seen of the change, and then draws away to its own place.
   */
  readonly out?: readonly [Place, Place, Place];
  /** The level at which finer strokes take the place of this one. They begin exactly where it lies. */
  readonly retires?: number;
  /** Whether its start and its end go on in another stroke. */
  readonly joined?: readonly [boolean, boolean];
  /**
   * Whether it lies in the middle of a face, and not along the edge of one. It ends sharply where something hides it.
   */
  readonly isOnFace?: boolean;
}

export const LEVELS = 12;
export const BYTES_A_STROKE = 92;

/** The width of the picture at which the strokes of a level begin to grow, in metres. */
export function widthOf(level: number): number {
  return 4000 / 2 ** level;
}

/** The level of a picture that is so many metres wide. A stroke of that level would just begin in it. */
export function levelAt(width: number): number {
  return Math.log2(widthOf(0) / width);
}

/**
 * The level of a stroke of some length, or of rows so far apart. It begins where that length is six pixels on a screen
 * that is 1600 high. So a picture holds about as much ink at every width.
 */
export function levelOf(metres: number): number {
  return Math.max(0, Math.log2(15 / metres));
}

/** Rows that lie so far apart come in turns: every second one is there a level earlier, and so on. */
export function levelOfRow(row: number, apart: number): number {
  return levelOf(apart * 2 ** Math.min(6, halvings(row)));
}

/** How often a whole number can be halved. */
function halvings(row: number): number {
  let [left, times] = [Math.abs(row), 0];
  while (left > 0 && left % 2 === 0) [left, times] = [left / 2, times + 1];
  return times;
}

/** Strokes of one level that lie near each other. */
export interface Group extends Boxed {
  /** From when until when any of them stands. */
  readonly life: Life;
  /** Whether they write a name. Names keep their size on the screen, so their box says nothing. */
  readonly isName: boolean;
}

/** A group holds no more strokes than this. So few of those that are handed to the chip lie outside the picture. */
const MOST = 128;
/** The strokes of one group begin within this share of a level, so few of them are handed over before they begin. */
const STEPS = 2;
/** The order of the strokes has room for so many of them, for so many squares of the ground, and for so many steps. */
const [ROOM, ROOM_ON_GROUND, ROOM_IN_LEVELS] = [2 ** 20, 2 ** 22, LEVELS * STEPS];

/** Gathers the strokes of a scene, and sorts them into groups in the form that the chip reads them. */
export class Strokes {
  readonly #strokes: Stroke[] = [];

  get all(): readonly Stroke[] {
    return this.#strokes;
  }

  add(stroke: Stroke): void {
    if (stroke.sure === 'untested') this.#strokes.push(...pencilled(stroke));
    else this.#strokes.push(stroke);
  }

  packed(): { readonly bytes: Uint8Array<ArrayBuffer>; readonly groups: readonly Group[] } {
    const { order, kin } = inOrder(this.#strokes);
    const strokes = Array.from(order, (nth) => this.#strokes[nth] as Stroke);
    const groups: Group[] = [];
    let first = 0;
    for (const [at, stroke] of strokes.entries()) {
      const after = strokes[at + 1];
      const isTogether =
        after !== undefined &&
        at + 1 - first < MOST &&
        kin[at] === kin[at + 1] &&
        // Houses of one age do not all stand at the same time, so each is a group of its own.
        (stroke.age === undefined || stroke.life === after.life);
      if (isTogether) continue;
      groups.push(groupOf(strokes.slice(first, at + 1), first));
      first = at + 1;
    }
    return { bytes: bytesOf(strokes, order), groups };
  }
}

/**
 * The order in which the chip keeps the strokes: names last, over the space that is cleared for them. Before them fine
 * strokes come first and bold ones after them, and those of one level by where they lie. Two that have the same kin may
 * be in one group.
 */
function inOrder(strokes: readonly Stroke[]): { readonly order: Float64Array; readonly kin: Float64Array } {
  /** Every stroke of a house comes where the first one does. */
  const homes = new Map<number, number>();
  const windingOf = (stroke: Stroke) => {
    const winding = windingAt(between(stroke.from, stroke.to, 0.5));
    if (stroke.age === undefined) return winding;
    const home = homes.get(stroke.thing) ?? winding;
    homes.set(stroke.thing, home);
    return home;
  };
  const keys = Float64Array.from(strokes, (stroke, nth) => {
    const turn = stroke.sort === 'letter' ? 2 : stroke.sort === 'cleared' ? 1 : 0;
    const sorts = (turn * ROOM_IN_LEVELS + ROOM_IN_LEVELS - 1 - stepOf(stroke)) * 4 + (stroke.age ?? 0);
    return (sorts * ROOM_ON_GROUND + windingOf(stroke)) * ROOM + nth;
  }).sort();
  const order = keys.map((key) => key % ROOM);
  // A tile is about a third as wide as the picture in which its strokes appear.
  const tiles = Array.from({ length: LEVELS }, (_, level) => ROOM * 4 ** foldsFor(widthOf(level) / 3));
  const kin = keys.map((key, at) => {
    const level = Math.floor(strokes[order[at] ?? 0]?.level ?? 0);
    return Math.floor(key / (tiles[level] ?? ROOM));
  });
  return { order, kin };
}

/** In which step of its level a stroke begins, counted from the first of all levels. */
function stepOf({ level }: Pick<Stroke, 'level'>): number {
  return Math.min(ROOM_IN_LEVELS - 1, Math.floor(level * STEPS));
}

function groupOf(strokes: readonly Stroke[], first: number): Group {
  const [one] = strokes;
  const life: Life = [
    strokes.reduce((least, stroke) => Math.min(least, stroke.life[0]), Number.POSITIVE_INFINITY),
    strokes.reduce((most, stroke) => Math.max(most, stroke.life[1]), Number.NEGATIVE_INFINITY),
  ];
  return {
    ...{ level: stepOf(one ?? { level: 0 }) / STEPS, first, count: strokes.length, life },
    ...boxRound(strokes.flatMap(({ from, to, bend = from }) => [from, to, bend])),
    isName: one?.sort === 'letter' || one?.sort === 'cleared',
  };
}

/**
 * What is only an idea is not inked. A pencil goes over each stroke twice, and the two do not quite agree. A long curve
 * that is made of several strokes is drawn a second time by whoever draws it, because only they know the whole of it.
 */
function pencilled(stroke: Stroke): readonly Stroke[] {
  const { from, bend, to, width, sort = 'edge', joined } = stroke;
  if (sort === 'shade') return [];
  const light = { ...stroke, ink: 'pencil', width: Math.min(1.9, 0.6 * width) } as const;
  if (joined?.[0] || joined?.[1]) return [light];
  const [a, b] = [between(from, to, -0.05), between(from, to, 1.04)];
  const aside = times(cross(minus(to, from), [0, -Math.SQRT1_2, Math.SQRT1_2]), 0.011);
  const second = { ...light, from: add(a, aside), to: minus(b, aside) };
  return [light, bend ? { ...second, bend } : second];
}

/**
 * Some strokes in the form that the chip reads them, in their order. What looks like chance in a stroke follows from its
 * number, which is where it stands in the list unless others are given.
 */
export function bytesOf(strokes: readonly Stroke[], numbers?: Float64Array): Uint8Array<ArrayBuffer> {
  const words = wordsOf(new ArrayBuffer(strokes.length * BYTES_A_STROKE));
  for (const [nth, stroke] of strokes.entries()) {
    write(words, (nth * BYTES_A_STROKE) / 4, stroke, numbers?.[nth] ?? nth);
  }
  return words.bytes;
}

/** Writes one stroke from some word on. Half a million of them are written, so this makes no lists. */
function write({ floats, wholes, halves }: Words, start: number, stroke: Stroke, number: number): void {
  const { from, to, bend = between(from, to, 0.5), width, level, life, rise } = stroke;
  const { ink = 'black', sort = 'edge', root = 0, facing = UPWARD, over = 0.12 } = stroke;
  const { out, retires = 15, joined, sure, isOnFace } = stroke;
  floats.set(from, start);
  floats[start + 3] = width;
  floats.set(bend, start + 4);
  floats[start + 7] = level;
  floats.set(to, start + 8);
  floats[start + 11] = over;
  floats.set(life, start + 12);
  wholes[start + 14] =
    SORTS[sort] |
    (joined?.[0] ? 16 : 0) |
    (joined?.[1] ? 32 : 0) |
    (sure === 'typical' && sort !== 'shade' ? 64 : 0) |
    (isOnFace ? 128 : 0) |
    (INKS[ink] << 8) |
    (Math.round(255 * root) << 16) |
    (Math.round(16 * retires) << 24);
  wholes[start + 15] = packTwo(inTwo(facing));
  halves[2 * start + 32] = half(rise[0]);
  halves[2 * start + 33] = half(rise[1]);
  wholes[start + 17] = number;
  // Where a stroke comes out of no other, these stay 0.
  for (const [nth, place] of (out ?? []).entries()) {
    for (const axis of [0, 1, 2] as const) halves[2 * start + 36 + 3 * nth + axis] = half(place[axis]);
  }
}

const UPWARD: Place = [0, 0, 1];

export type { Life, Rise };
