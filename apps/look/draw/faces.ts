import { type Boxed, boxRound, foldsFor, windingAt } from './groups.ts';
import { half, type Words, wordsOf } from './packing.ts';
import { add, cross, dot, long, minus, type Place, times, way } from './places.ts';

/** The colour of a wash on white paper, each part from 0 to 1, and how thickly it lies. */
export type Wash = readonly [number, number, number, number];

/** From when until when something stands, in years. */
export type Life = readonly [number, number];

/** The height of the ground under a thing, and how high the thing rises above it, in metres. */
export type Rise = readonly [number, number];

/** What a face is made of, where that changes how it is drawn. */
export const STUFFS = { plain: 0, ground: 1, leaves: 2, water: 3, glass: 4, stone: 5, small: 6 } as const;
export type Stuff = keyof typeof STUFFS;

/**
 * How sure a thing is, where it is no plain fact. A typical one is laid out by rule. An untested one is only an idea.
 */
export type Sure = 'typical' | 'untested';

export interface Standing {
  readonly life: Life;
  readonly rise: Rise;
  /** The number of the thing, as the picture of identities holds it. */
  readonly thing: number;
  /** Things of one age are sorted together, so that those of other ages can be left out. */
  readonly age?: number;
  readonly sure?: Sure;
}

/** How much of its colour a wash keeps. */
const PALER = { typical: 0.5, untested: 0 } as const satisfies Record<Sure, number>;

/** What else a face may say of itself. */
export interface Manner {
  /**
   * The level at which the wash soaks in. Without one it is always there. Leaves and other small things rise from the
   * ground there instead, so that they are gone from a wide view with their shadows.
   */
  readonly level?: number;
  /** How far in front of the ground it lies for the eye, in metres. So a road never sinks into its land. */
  readonly nearer?: number;
  readonly stuff?: Stuff;
  /** How much light it gives by itself at night, from 0 to 1. */
  readonly glow?: number;
  /** Whether the wash lies equally thick everywhere, as it must where many faces make one surface. */
  readonly isEven?: boolean;
  /** The wash at each corner, where the brush did something of its own. */
  readonly washes?: readonly Wash[];
  /** How large the face is across its narrow side, in metres. A small one far away gets no white rim. */
  readonly size?: number;
  /** Which of its edges the wash stops short of. Without this it is all of them. */
  readonly rimmed?: readonly boolean[];
}

/** About how long the side of a tile of faces is, in metres. The number of a tile is always below this other number. */
const [TILE, TILES] = [128, 2 ** 22];

export const BYTES_A_CORNER = 56;
/** Where a corner keeps its level, how far it lies in front, what it is made of and its glow, one byte for each. */
const AT_MANNER = 52;
/** An edge that is no edge of the wash lies this far away. */
const FAR = 1e4;

/** Gathers the faces of a scene, in the form that the chip reads them. */
export class Faces {
  /** The corners in the form of the chip, with room for more after them, and how many they are. */
  #words: Words = wordsFor(1024);
  #corners = 0;
  /** The corners of all triangles, three by three. */
  readonly #order: number[] = [];

  /** Adds a flat face without hollows. Its corners go round it against the clock, for one who looks at it. */
  add(places: readonly Place[], wash: Wash, standing: Standing, manner: Manner = {}): void {
    const { rimmed = [] } = manner;
    const facing = facingOf(places);
    const edges = places.flatMap((from, at) => {
      if (rimmed[at] === false) return [];
      const to = places[(at + 1) % places.length] as Place;
      const inward = way(cross(facing, minus(to, from)));
      return [(place: Place) => dot(minus(place, from), inward)];
    });
    const middle = middleOf(places);
    const size = 2 * Math.min(FAR, ...edges.map((edge) => edge(middle)));
    const laid = manner.washes ?? (manner.isEven ? [] : brushed(places, wash, standing.thing));
    for (let at = 1; at + 1 < places.length; at += 1) {
      const three = [0, at, at + 1];
      // Four edges at most are told to a triangle: those that lie nearest to it.
      const heart = middleOf(three.map((corner) => places[corner] as Place));
      const near = [...edges].sort((a, b) => a(heart) - b(heart)).slice(0, 4);
      const corners = three.map((corner) => {
        const place = places[corner] as Place;
        const away = [0, 1, 2, 3].map((edge) => near[edge]?.(place) ?? FAR);
        return this.corner(place, facing, laid[corner] ?? wash, standing, { size, ...manner }, away);
      });
      this.#order.push(...corners);
    }
  }

  /**
   * Adds the cut face of a block, which opens from its middle outward. Its corners keep the way back to that middle
   * where another face keeps how it rises.
   */
  addCut(corners: readonly Place[], heart: Place, wash: Wash, standing: Standing, manner: Manner): void {
    const facing = facingOf(corners);
    const [a, b, , d] = corners as [Place, Place, Place, Place];
    const [wide, tall] = [long(minus(b, a)), long(minus(d, a))];
    const laid = brushed(corners, wash, standing.thing + Math.round(heart[2] * 7));
    const four = corners.map((corner, nth) => {
      const [s, t] = [nth === 0 || nth === 3 ? 0 : wide, nth < 2 ? 0 : tall];
      const away = [t, wide - s, tall - t, s];
      const back: Rise = [(s - wide / 2) * (b[0] - a[0] < 0 ? -1 : 1), t - tall / 2];
      return this.corner(
        corner,
        facing,
        laid[nth] ?? wash,
        { ...standing, rise: back },
        { ...manner, size: tall },
        away,
      );
    });
    const [p, q, r, s] = four as [number, number, number, number];
    this.#order.push(p, q, r, p, r, s);
  }

  /** Adds one corner of a mesh, which is then joined to others by `join`. Gives back its number. */
  corner(
    place: Place,
    facing: Place,
    wash: Wash,
    { life, rise, thing, sure }: Standing,
    { level = 0, nearer = 0, stuff = 'plain', glow = 0, size = 8 }: Manner = {},
    edges: readonly number[] = [FAR, FAR, FAR, FAR],
  ): number {
    const number = this.#corners;
    this.#corners += 1;
    const start = number * BYTES_A_CORNER;
    if (start === this.#words.bytes.length) this.#words = wordsFor(2 * number, this.#words);
    const { floats, wholes, halves, bytes } = this.#words;
    const word = start / 4;
    floats.set(place, word);
    const [x, y, z] = facing;
    const [red, green, blue, thick] = wash;
    const share = (value: number) => Math.round(255 * Math.min(1, value));
    bytes.set(
      [x, y, z].map((value) => Math.round(127 * value)),
      start + 12,
    );
    bytes.set([red, green, blue, thick * (sure ? PALER[sure] : 1)].map(share), start + 16);
    floats.set(edges, word + 5);
    floats.set(life, word + 9);
    halves[2 * word + 22] = half(rise[0]);
    halves[2 * word + 23] = half(rise[1]);
    wholes[word + 12] = thing;
    const made = STUFFS[stuff] | (sizeOf(size) << 3);
    bytes.set([16 * level, 20 * nearer, made, 255 * glow].map(Math.round), start + AT_MANNER);
    return number;
  }

  join(...corners: readonly number[]): void {
    for (const corner of corners) this.#order.push(corner);
  }

  /** The faces in the form of the chip, with triangles that lie near each other side by side. */
  packed(): {
    readonly corners: Uint8Array<ArrayBuffer>;
    readonly order: Uint32Array<ArrayBuffer>;
    readonly groups: readonly Boxed[];
  } {
    const corners = this.#words.bytes.slice(0, this.#corners * BYTES_A_CORNER);
    /** The corners of each tile, by its level and then by where it lies. */
    const tiles = new Map<number, number[]>();
    for (let at = 0; at < this.#order.length; at += 3) {
      const [a, b, c] = [this.#order[at], this.#order[at + 1], this.#order[at + 2]] as [
        number,
        number,
        number,
      ];
      const level = Math.floor((corners[a * BYTES_A_CORNER + AT_MANNER] ?? 0) / 16);
      const key = level * TILES + Math.floor(windingAt(this.#placeOf(a)) / 4 ** foldsFor(TILE));
      const tile = tiles.get(key);
      if (tile) tile.push(a, b, c);
      else tiles.set(key, [a, b, c]);
    }
    const order = new Uint32Array(this.#order.length);
    const groups: Boxed[] = [];
    let first = 0;
    for (const [key, tile] of [...tiles].sort(([one], [other]) => one - other)) {
      order.set(tile, first);
      const box = boxRound(tile.map((corner) => this.#placeOf(corner)));
      groups.push({ level: Math.floor(key / TILES), first, count: tile.length, ...box });
      first += tile.length;
    }
    return { corners, order, groups };
  }

  #placeOf(corner: number): Place {
    const { floats } = this.#words;
    const word = (corner * BYTES_A_CORNER) / 4;
    return [floats[word] ?? 0, floats[word + 1] ?? 0, floats[word + 2] ?? 0];
  }
}

/** Room for so many corners, with those of a smaller room at its start. */
function wordsFor(corners: number, before?: Words): Words {
  const words = wordsOf(new ArrayBuffer(corners * BYTES_A_CORNER));
  if (before) words.bytes.set(before.bytes);
  return words;
}

/** A size as a whole number up to 31. Each step is a third larger than the one before. */
function sizeOf(metres: number): number {
  return Math.max(0, Math.min(31, Math.round(2.5 * Math.log2(4 * Math.max(metres, 0.25)))));
}

/** The way that a flat face looks, by the first of its corners that is not on a straight line. */
export function facingOf(places: readonly Place[]): Place {
  const [a, b] = places as [Place, Place];
  for (const c of places.slice(2)) {
    const normal = cross(minus(b, a), minus(c, a));
    if (long(normal) > 1e-6) return way(normal);
  }
  return [0, 0, 1];
}

export function middleOf(places: readonly Place[]): Place {
  return times(places.reduce(add, [0, 0, 0]), 1 / places.length);
}

/**
 * A wash is thick where the brush was set down and thin where it was lifted. This is how thick it lies at each corner.
 */
function brushed(places: readonly Place[], wash: Wash, thing: number): readonly Wash[] {
  const pulls: readonly Place[] = [
    [0.55, 0.2, -0.8],
    [0.9, -0.1, -0.35],
    [-0.35, 0.3, -0.85],
  ];
  const pull = pulls[thing % pulls.length] as Place;
  const along = places.map((place) => dot(place, pull));
  const [least, most] = [Math.min(...along), Math.max(...along)];
  return along.map((at) => {
    const share = most > least ? (at - least) / (most - least) : 0.5;
    return [wash[0], wash[1], wash[2], wash[3] * (0.62 + 0.62 * share)];
  });
}
