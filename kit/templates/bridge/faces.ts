import type { Offset } from '../../../contract/plane.ts';
import type { Corner } from '../building/solid.ts';
import { type DeckCorner, type Held, highOf, type StretchOfBridge, type Tower } from './stretch.ts';

/*
 * What a bridge is built of. A recipe says where its deck runs, where its towers stand and what holds it. All else follows
 * here, in one way for every bridge: the sag of its cables, the ropes on them, the bars of a truss, its posts, and the
 * arches in a tower of stone.
 *
 * What is as thick as a wall is made of faces. What is thin, such as a cable or a rail, is a rod: two ends, and how thick
 * it is. The chip never draws one thinner than a line of the pen, so a cable is there from as far off as its bridge is.
 */

/** A flat piece of the outside of a bridge, with its corners as those of a building have them. */
export interface FaceOfBridge {
  /** A road, a path beside it, stone or concrete that stands upright, and a piece of the frame. */
  readonly sort: 'deck' | 'rim' | 'bare wall' | 'beam';
  readonly corners: readonly Corner[];
}

/** Something long and thin, from one end to the other. */
export interface Rod {
  readonly from: Corner;
  readonly to: Corner;
  /** Half of how thick it is, in metres. */
  readonly half: number;
  /**
   * It comes out as something does that is so many metres large. So of many ropes side by side, a wide picture shows only
   * as many as leave room between them.
   */
  readonly counts: number;
  readonly paint: Paint;
}

/** How a rod is painted: as what holds the bridge, darker than that, white as the lines on a road, or dark with a lamp. */
export const PAINTS = ['frame', 'cable', 'line', 'lit cable'] as const;
export type Paint = (typeof PAINTS)[number];

export interface MadeOfBridge {
  readonly faces: readonly FaceOfBridge[];
  readonly rods: readonly Rod[];
}

/** Where the deck lies less high over its ground than this, in metres, it stands on walls. */
const LOW = 4.5;
/** Walls and posts go on so far into the ground, in metres. */
const INTO_THE_GROUND = 2;
/** So deep is the plate of a deck that a truss or cables hold up, in metres. What lies under it is made of bars. */
const PLATE = 1.4;
/** From this width on, in metres, a road has a path along either edge, and that is so wide. */
const [HAS_PATHS, PATH] = [12, 1.9];
/** How wide a lane is, in metres. */
const LANE = 3.4;
/** So far apart are the corners of a cable, in metres. */
const CABLE_STEP = 10;
/** So far apart hang the ropes of a cable, and the stays of a tower, in metres. */
const [ROPES, STAYS] = [8, 12];
/** It always comes out together with its bridge. */
const ALWAYS = 1_000;

export function madeOfBridge(stretch: StretchOfBridge): MadeOfBridge {
  const line = lineOf(stretch);
  const parts: Parts = { stretch, line, faces: [], rods: [] };
  layDeck(parts);
  for (const held of stretch.held) {
    if (held.by === 'cables') hangCables(parts, held);
    else if (held.by === 'stays') hangStays(parts, held);
    else buildTruss(parts, held);
  }
  for (const tower of stretch.stood) {
    if (tower.along < line.begins || tower.along >= line.ends) continue;
    if (stretch.towers === 'gates') buildGate(parts, tower);
    else buildFrame(parts, tower);
  }
  setPosts(parts);
  return { faces: parts.faces, rods: parts.rods };
}

interface Parts {
  readonly stretch: StretchOfBridge;
  readonly line: Line;
  readonly faces: FaceOfBridge[];
  readonly rods: Rod[];
}

/** A place on the middle of the deck, and the way to the right there. */
interface Place extends DeckCorner {
  readonly right: Offset;
}

interface Line {
  /** How far along the bridge the stretch begins and ends. */
  readonly begins: number;
  readonly ends: number;
  /** Its own corners, each with how far along it lies. */
  readonly own: readonly (Place & { readonly along: number })[];
  /** Any place along the bridge. Past the corners that are known it goes straight on. */
  readonly placeAt: (along: number) => Place;
}

/** The middle of the deck, with the way across it in each corner: half way between those before and after the corner. */
function lineOf({ corners, own: [first, last], begins }: StretchOfBridge): Line {
  let along = begins;
  const all = corners.map((corner, at) => {
    const [before, next] = [corners[at - 1], corners[at + 1]];
    if (before) along += farBetween(before.at, corner.at);
    const [come, go] = [before && wayTo(before.at, corner.at), next && wayTo(corner.at, next.at)];
    const [one, other] = [come ?? go ?? [0, 1], go ?? come ?? [0, 1]] as const;
    const [x, y] = [one[0] + other[0], one[1] + other[1]];
    const length = Math.max(Math.sqrt(x * x + y * y), 0.2);
    // Round a bend the edges lie further out, so that the deck keeps its width.
    const wider = Math.min(2, 2 / length);
    const right: Offset = [(wider * y) / length, 0 - (wider * x) / length];
    return { ...corner, along, right };
  });
  const placeAt = (at: number): Place => {
    const next = all.findIndex((corner) => corner.along > at);
    const which = Math.min(all.length - 1, Math.max(1, next < 0 ? all.length - 1 : next));
    const [a, b] = [all[which - 1] as (typeof all)[number], all[which] as (typeof all)[number]];
    const share = (at - a.along) / (b.along - a.along);
    const held = Math.min(1, Math.max(0, share));
    const between = (one: number, other: number, how = share) => one + how * (other - one);
    const [x, y] = wayTo(a.at, b.at);
    return {
      at: [between(a.at[0], b.at[0]), between(a.at[1], b.at[1])],
      up: between(a.up, b.up, held),
      ground: between(a.ground, b.ground, held),
      right: [y, 0 - x],
    };
  };
  const own = all.slice(first, last + 1);
  return { begins: own[0]?.along ?? begins, ends: own.at(-1)?.along ?? begins, own, placeAt };
}

function farBetween(from: Offset, to: Offset): number {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  return Math.sqrt(x * x + y * y);
}

function wayTo(from: Offset, to: Offset): Offset {
  const length = farBetween(from, to);
  return length > 0 ? [(to[0] - from[0]) / length, (to[1] - from[1]) / length] : [0, 1];
}

/** So far to the right of a place on the middle of the deck, and at a height. */
function beside({ at, right }: Place, far: number, up: number): Corner {
  return [at[0] + far * right[0], at[1] + far * right[1], up];
}

/** Whether something other than posts or walls holds the deck at a place. */
function isHeld({ held }: StretchOfBridge, along: number): boolean {
  return held.some(({ from, to }) => along > Math.min(from, to) && along < Math.max(from, to));
}

/** The road, its paths, its sides, its rails and its lanes, from corner to corner. */
function layDeck({ stretch, line, faces, rods }: Parts): void {
  const { width, deep, isRoad } = stretch;
  const half = width / 2;
  const path = isRoad && width >= HAS_PATHS ? PATH : 0;
  const lanes = isRoad ? Math.floor((width - 2 * path) / LANE) : 0;
  const hasBars = deep > 2 * PLATE;
  // Where the bridge itself begins or ends, no corner follows, and its deck is closed there too.
  const [isWholeStart, isWholeEnd] = [stretch.own[0] === 0, stretch.own[1] === stretch.corners.length - 1];
  for (const [at, to] of line.own.entries()) {
    const from = line.own[at - 1];
    if (!from) continue;
    const middle = (from.along + to.along) / 2;
    const holds = isHeld(stretch, middle);
    const high = Math.min(from.up - from.ground, to.up - to.ground);
    const isLow = !holds && (stretch.standsOn === 'walls' || high < LOW);
    const strip = (sort: 'deck' | 'rim', left: number, right: number, up: number) => {
      faces.push({
        sort,
        corners: [
          beside(from, right, from.up + up),
          beside(to, right, to.up + up),
          beside(to, left, to.up + up),
          beside(from, left, from.up + up),
        ],
      });
    };
    // The road goes on under its paths, which lie a little higher. So nobody sees through between them.
    strip('deck', 0 - half, half, 0);
    if (path > 0) {
      strip('rim', 0 - half, path - half, 0.15);
      strip('rim', half - path, half, 0.15);
    }
    const thick = holds && hasBars ? PLATE : deep;
    const foot = ({ up, ground }: Place) =>
      isLow ? Math.min(ground - INTO_THE_GROUND, up - 0.5) : up - thick;
    /**
     * What closes the deck to one side, from its left end to its right one as somebody sees it who stands outside. Along
     * the road it stands up a little over that, and across the road it does not.
     */
    const side = (left: Place, leftFar: number, right: Place, rightFar: number) => {
      const over = left === right ? 0 : 0.3;
      faces.push({
        sort: isLow ? 'bare wall' : 'beam',
        corners: [
          beside(left, leftFar, foot(left)),
          beside(right, rightFar, foot(right)),
          beside(right, rightFar, right.up + over),
          beside(left, leftFar, left.up + over),
        ],
      });
    };
    side(from, half, to, half);
    side(to, 0 - half, from, 0 - half);
    if (at === 1 && isWholeStart) side(from, 0 - half, from, half);
    if (at === line.own.length - 1 && isWholeEnd) side(to, half, to, 0 - half);
    for (const edge of [0 - half, half]) {
      const rail = { half: 0.08, counts: 2.5, paint: 'frame' } as const;
      rods.push({ from: beside(from, edge, from.up + 1.2), to: beside(to, edge, to.up + 1.2), ...rail });
    }
    for (let lane = 1; lane < lanes; lane += 1) {
      const far = ((lane - lanes / 2) * (width - 2 * path)) / lanes;
      const line = { half: 0.07, counts: LANE / 2, paint: 'line' } as const;
      rods.push({ from: beside(from, far, from.up + 0.05), to: beside(to, far, to.up + 0.05), ...line });
    }
  }
  if (hasBars) layBars({ stretch, line, faces, rods });
}

/** The bars under the plate of a deep deck: one along the foot of either side, and slanting ones up to the plate. */
function layBars({ stretch, line, rods }: Parts): void {
  const { deep, width } = stretch;
  const panel = Math.min(12, Math.max(5, 1.6 * deep));
  for (const [k, from, to] of piecesOf(line, panel)) {
    const middle = (from + to) / 2;
    if (!isHeld(stretch, middle)) continue;
    const [a, b] = [line.placeAt(from), line.placeAt(to)];
    for (const edge of [0 - width / 2, width / 2]) {
      const [low, next] = [beside(a, edge, a.up - deep), beside(b, edge, b.up - deep)];
      rods.push({ from: low, to: next, half: 0.3, counts: deep, paint: 'frame' });
      const [high, there] = [beside(a, edge, a.up - PLATE), beside(b, edge, b.up - PLATE)];
      const slant = k % 2 === 0 ? { from: low, to: there } : { from: high, to: next };
      rods.push({ ...slant, half: 0.14, counts: panel / 2, paint: 'frame' });
    }
  }
}

/** The pieces of a stretch between places that lie so far apart along the whole bridge, each with its number there. */
function piecesOf({ begins, ends }: Line, apart: number): (readonly [k: number, from: number, to: number])[] {
  const pieces: [number, number, number][] = [];
  for (let k = Math.floor(begins / apart); k * apart < ends; k += 1) {
    const [from, to] = [Math.max(begins, k * apart), Math.min(ends, (k + 1) * apart)];
    if (to - from > 0.05) pieces.push([k, from, to]);
  }
  return pieces;
}

/** The places in a stretch that lie at every so many metres along the whole bridge, each with its number there. */
function* placesEvery({ begins, ends }: Line, apart: number): Generator<readonly [k: number, along: number]> {
  for (let k = Math.ceil(begins / apart); k * apart < ends; k += 1) yield [k, k * apart];
}

/**
 * How large one of many counts that stand in a row, so many metres apart. Every second one counts for twice as much as those
 * beside it, and so on. So as a picture widens, half of them go at a time, and those that stay are spread evenly.
 */
function countOf(k: number, apart: number): number {
  let [left, counts] = [Math.abs(k), apart / 2];
  for (let times = 0; times < 4 && left % 2 === 0; times += 1) {
    left /= 2;
    counts *= 2;
  }
  return counts;
}

/** A main cable goes from tower to tower and down to its anchors, and ropes hang from it. */
function hangCables({ stretch, line, rods }: Parts, held: Held): void {
  const [from, to] = [Math.max(held.from, line.begins), Math.min(held.to, line.ends)];
  if (from >= to) return;
  const own = { ...line, begins: from, ends: to };
  const half = 0.12 + (held.to - held.from) / 5_000;
  for (const far of stretch.aside) {
    for (const [, begin, end] of piecesOf(own, CABLE_STEP)) {
      const [a, b] = [line.placeAt(begin), line.placeAt(end)];
      rods.push({
        from: beside(a, far, highOf(held, begin)),
        to: beside(b, far, highOf(held, end)),
        half,
        counts: ALWAYS,
        paint: stretch.isLit ? 'lit cable' : 'cable',
      });
    }
    for (const [k, along] of placesEvery(own, ROPES)) {
      const [place, high] = [line.placeAt(along), highOf(held, along)];
      if (high - place.up < 2) continue;
      const rope = { half: 0.04, counts: countOf(k, ROPES), paint: 'cable' } as const;
      rods.push({ from: beside(place, far, place.up), to: beside(place, far, high), ...rope });
    }
  }
}

/** Stays run from the top of a tower straight down to the deck, on the side to which they are told. */
function hangStays({ stretch, line, rods }: Parts, held: Held): void {
  const [low, high] = [Math.min(held.from, held.to), Math.max(held.from, held.to)];
  const tower = line.placeAt(held.from);
  const [top, , foot] = held.highs;
  for (const [k, along] of placesEvery(line, STAYS)) {
    if (along <= low || along >= high) continue;
    const place = line.placeAt(along);
    const gone = Math.abs(along - held.from) / (high - low);
    if (gone * (high - low) < STAYS / 2) continue;
    // Those that reach further begin higher up.
    const begins = foot + (top - foot) * gone;
    for (const far of stretch.aside) {
      const stay = { half: 0.07, counts: countOf(k, STAYS), paint: 'cable' } as const;
      rods.push({ from: beside(place, far, place.up), to: beside(tower, far, begins), ...stay });
    }
  }
}

/** A truss over its deck, or an arch: a thick bar along the curve on either edge, upright bars, and slanting ones. */
function buildTruss({ stretch, line, rods }: Parts, held: Held): void {
  const [from, to] = [Math.max(held.from, line.begins), Math.min(held.to, line.ends)];
  if (from >= to) return;
  const { width } = stretch;
  const long = held.to - held.from;
  const panel = Math.min(18, Math.max(5, long / 24));
  const own = { ...line, begins: from, ends: to };
  const isArch = held.by === 'arch';
  const thick = Math.min(1.8, Math.max(0.35, long / (isArch ? 250 : 500)));
  for (const [k, begin, end] of piecesOf(own, panel)) {
    const [a, b] = [line.placeAt(begin), line.placeAt(end)];
    const [highA, highB] = [highOf(held, begin), highOf(held, end)];
    for (const edge of [0 - width / 2, width / 2]) {
      const [curve, next] = [beside(a, edge, highA), beside(b, edge, highB)];
      rods.push({ from: curve, to: next, half: thick, counts: ALWAYS, paint: 'frame' });
      const bar = { half: 0.4 * thick, counts: panel / 1.5, paint: 'frame' } as const;
      const [deck, onDeck] = [beside(a, edge, a.up), beside(b, edge, b.up)];
      if (Math.abs(highA - a.up) > 1) rods.push({ from: deck, to: curve, ...bar });
      if (isArch) continue;
      rods.push(k % 2 === 0 ? { from: deck, to: next, ...bar } : { from: curve, to: onDeck, ...bar });
    }
    // Well over the road, bars lead across from one side to the other.
    if (highA - a.up < 7) continue;
    const across = { half: 0.4 * thick, counts: panel / 1.5, paint: 'frame' } as const;
    rods.push({ from: beside(a, 0 - width / 2, highA), to: beside(a, width / 2, highA), ...across });
  }
}

/** Something with four upright sides and a flat top, along the axes of a place on the deck. */
function box(
  { faces }: Parts,
  { at: [x, y], right: [rightX, rightY] }: Place,
  { aside, across, along, from, to }: Box,
  sort: 'beam' | 'bare wall',
): void {
  const ring = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([one, other]): Offset => {
    const [far, ahead] = [aside + ((one as number) * across) / 2, ((other as number) * along) / 2];
    return [x + far * rightX - ahead * rightY, y + far * rightY + ahead * rightX];
  });
  for (const [at, a] of ring.entries()) {
    const b = ring[(at + 1) % 4] as Offset;
    faces.push({
      sort,
      corners: [
        [...a, from],
        [...b, from],
        [...b, to],
        [...a, to],
      ],
    });
  }
  faces.push({
    sort: sort === 'bare wall' ? 'rim' : sort,
    corners: ring.map((corner): Corner => [...corner, to]),
  });
}

interface Box {
  /** How far to the right of the place its middle lies. */
  readonly aside: number;
  /** How wide it is across the bridge, and how long along it. */
  readonly across: number;
  readonly along: number;
  readonly from: number;
  readonly to: number;
}

/** A tower of steel or concrete: a leg on either side of the deck, bars from one to the other, and crossed ones between. */
function buildFrame(parts: Parts, { along, top }: Tower): void {
  const { stretch, line, rods } = parts;
  const place = line.placeAt(along);
  const { width, deep } = stretch;
  const foot = place.ground - INTO_THE_GROUND;
  const leg = Math.min(9, Math.max(1.2, 0.045 * (top - place.ground)));
  const aside = width / 2 + leg / 2 + 0.4;
  for (const far of [0 - aside, aside]) {
    box(parts, place, { aside: far, across: leg, along: 1.5 * leg, from: foot, to: top }, 'beam');
    const cap = { aside: far, across: 0.6 * leg, along: 0.9 * leg, from: top, to: top + 0.5 * leg };
    box(parts, place, cap, 'beam');
  }
  const bar = (to: number, thick = leg) => {
    const long = 2 * aside - leg;
    box(parts, place, { aside: 0, across: long, along: 0.9 * leg, from: to - thick, to }, 'beam');
  };
  const [head, under] = [top - 0.3 * leg, place.up - Math.max(deep, PLATE) - 0.1];
  bar(head, 1.3 * leg);
  bar(under);
  for (const [low, high] of [
    [place.up + 6, head - 1.3 * leg],
    [place.ground, under - leg],
  ] as const) {
    const fields = Math.floor((high - low) / (1.1 * width) + 0.35);
    if (fields < 1) continue;
    const step = (high - low) / fields;
    for (let field = 0; field < fields; field += 1) {
      const [from, to] = [low + field * step, low + (field + 1) * step];
      if (field > 0) bar(from + leg / 2, 0.8 * leg);
      const inner = aside - leg / 2;
      const crossed = { half: 0.09 * leg, counts: width / 3, paint: 'frame' } as const;
      rods.push({ from: beside(place, 0 - inner, from), to: beside(place, inner, to), ...crossed });
      rods.push({ from: beside(place, inner, from), to: beside(place, 0 - inner, to), ...crossed });
    }
  }
}

/** So many pieces make one side of a pointed arch. */
const PIECES_OF_ARCH = 4;

/** A tower of stone: a wall across the deck, with one or two pointed arches through which the way goes. */
function buildGate(parts: Parts, { along, top }: Tower): void {
  const { stretch, line, faces } = parts;
  const place = line.placeAt(along);
  const { width } = stretch;
  const high = top - place.ground;
  const thick = Math.min(18, Math.max(1.5, 0.2 * high));
  const whole = width + 0.19 * high;
  const ways = width > 16 ? 2 : 1;
  const open = (0.8 * width) / ways;
  const shaft = (whole - ways * open) / (ways + 1);
  const foot = place.ground - INTO_THE_GROUND;
  const peak = place.up + 0.74 * (top - place.up);
  // A pointed arch of two bows, each as wide as the way: the middle of the one lies where the other springs.
  const springs = Math.max(place.up + 1, peak - (Math.sqrt(3) / 2) * open);
  const { at, right } = place;
  const cornerAt = (far: number, ahead: number, up: number): Corner => [
    at[0] + far * right[0] - ahead * right[1],
    at[1] + far * right[1] + ahead * right[0],
    up,
  ];
  /** A piece of the wall, as both of its sides show it: from left to right at its foot, and the same at its top. */
  const piece = ([a, b]: Offset, low: number, [c, d]: Offset, to: number) => {
    const back = 0 - thick / 2;
    faces.push({
      sort: 'bare wall',
      corners: [cornerAt(a, back, low), cornerAt(b, back, low), cornerAt(d, back, to), cornerAt(c, back, to)],
    });
    const front = thick / 2;
    faces.push({
      sort: 'bare wall',
      corners: [
        cornerAt(b, front, low),
        cornerAt(a, front, low),
        cornerAt(c, front, to),
        cornerAt(d, front, to),
      ],
    });
  };
  const all: Offset = [0 - whole / 2, whole / 2];
  piece(all, foot, all, place.up);
  piece(all, peak, all, top);
  // The floor of the ways lies just under the road, and reaches from shaft to shaft where they are wider than that.
  const floor = place.up - 0.1;
  faces.push({
    sort: 'rim',
    corners: [
      cornerAt(whole / 2, 0 - thick / 2, floor),
      cornerAt(whole / 2, thick / 2, floor),
      cornerAt(0 - whole / 2, thick / 2, floor),
      cornerAt(0 - whole / 2, 0 - thick / 2, floor),
    ],
  });
  for (let which = 0; which <= ways; which += 1) {
    const [left, end] = [
      0 - whole / 2 + which * (shaft + open),
      0 - whole / 2 + which * (shaft + open) + shaft,
    ];
    piece([left, end], place.up, [left, end], springs);
    // The sides of the shaft that look into the ways.
    const [back, front] = [0 - thick / 2, thick / 2];
    const inside = ([a, b]: Offset, low: number, [c, d]: Offset, to: number) => {
      if (which > 0) {
        const corners = [
          cornerAt(a, front, low),
          cornerAt(a, back, low),
          cornerAt(c, back, to),
          cornerAt(c, front, to),
        ];
        faces.push({ sort: 'bare wall', corners });
      }
      if (which < ways) {
        const corners = [
          cornerAt(b, back, low),
          cornerAt(b, front, low),
          cornerAt(d, front, to),
          cornerAt(d, back, to),
        ];
        faces.push({ sort: 'bare wall', corners });
      }
    };
    inside([left, end], place.up, [left, end], springs);
    // Over the place where the arches spring, a shaft grows wider on each side that has an arch.
    let before: Offset = [left, end];
    for (let step = 1; step <= PIECES_OF_ARCH; step += 1) {
      const up = (step / PIECES_OF_ARCH) * (peak - springs);
      const over = ((up / Math.max(peak - springs, 0.01)) * Math.sqrt(3)) / 2;
      const leans = open * (1 - Math.sqrt(Math.max(0, 1 - over * over)));
      const now: Offset = [which > 0 ? left - leans : left, which < ways ? end + leans : end];
      const low = springs + ((step - 1) / PIECES_OF_ARCH) * (peak - springs);
      piece(before, low, now, springs + up);
      inside(before, low, now, springs + up);
      before = now;
    }
  }
  const [back, front] = [0 - thick / 2, thick / 2];
  for (const [far, begin, end] of [
    [whole / 2, back, front],
    [0 - whole / 2, front, back],
  ] as const) {
    const corners = [
      cornerAt(far, begin, foot),
      cornerAt(far, end, foot),
      cornerAt(far, end, top),
      cornerAt(far, begin, top),
    ];
    faces.push({ sort: 'bare wall', corners });
  }
  // A ledge closes the tower.
  const ledge = 0.03 * high;
  box(
    parts,
    place,
    { aside: 0, across: whole + ledge, along: thick + ledge, from: top - ledge, to: top + 0.3 * ledge },
    'bare wall',
  );
}

/** Two posts and the beam on them, wherever nothing else holds the deck and it lies high enough. */
function setPosts(parts: Parts): void {
  const { stretch, line } = parts;
  const { width, deep, standsOn, apart } = stretch;
  if (standsOn === 'walls') return;
  for (const [, along] of placesEvery(line, apart)) {
    const place = line.placeAt(along);
    const high = place.up - place.ground;
    if (isHeld(stretch, along) || high < LOW) continue;
    const thick = Math.min(3.5, 0.9 + 0.05 * high);
    const [from, under] = [place.ground - INTO_THE_GROUND, place.up - deep];
    const beam = Math.min(1.6, 0.25 * high);
    const sides = width > 9 ? [-0.3 * width, 0.3 * width] : [0];
    for (const aside of sides) {
      box(parts, place, { aside, across: thick, along: thick, from, to: under - beam }, 'beam');
    }
    const across = { aside: 0, across: 0.86 * width, along: 1.2 * thick, from: under - beam, to: under };
    box(parts, place, across, 'beam');
  }
}
