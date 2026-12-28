import type { ExactDate, Stretch } from '../../contract/time/dates.ts';
import type { Standing, Upright } from '../../cook/ground/standing.ts';
import { type Plan, piecesOf, planOf, type Ring } from '../../kit/templates/building/polygon.ts';
import type { Corner, Face } from '../../kit/templates/building/solid.ts';
import type { Random } from './shapes.ts';

/* Plain buildings to look at from the one angle: upright walls on any outline, under a flat roof or a gable. */

export const ALWAYS: Stretch = { from: day(0), to: day(1000) };

export function day(day: number): ExactDate {
  return { day, nanoseconds: 0 };
}

/** What is asked for. Whatever is left out is as plain as can be. */
export interface Asked {
  readonly at?: Corner;
  readonly outline: Ring;
  readonly yards?: readonly Ring[];
  readonly from?: number;
  readonly height: number;
  readonly there?: Stretch;
}

/** How far the walls of a building go on into the ground. There is no ground here that would hide what goes under them. */
const FOOT = 20;

/** A building with a flat roof. Its faces are its walls, one for each edge, and then the pieces of its roof. */
export function blockOn({
  at = [0, 0, 0],
  outline,
  yards = [],
  from = 0,
  height,
  there = ALWAYS,
}: Asked): Standing {
  const plan = planOf(outline, yards) as Plan;
  const pieces = piecesOf(plan);
  const bodies = pieces.map((plan): Upright => ({ plan, from, tops: [[height, 0, 0]] }));
  const foot = from > 0 ? from : 0 - FOOT;
  const roof = pieces.flatMap(quarters).map((piece): Face => {
    return { sort: 'deck', corners: piece.map(([east, north]): Corner => [east, north, height]) };
  });
  return { ...there, at, bodies, faces: [...wallsOf(plan, foot, () => height), ...roof], rim: 0 };
}

/** A building whose first edge runs beside its third, under two slopes that rise from those to a line in the middle. */
export function gableOn({ at = [0, 0, 0], outline, height, there = ALWAYS }: Asked, rise: number): Standing {
  const plan = planOf(outline) as Plan;
  const [a, b, c, d] = plan.outline as [Corner2, Corner2, Corner2, Corner2];
  const [start, end] = [half(d, a), half(b, c)];
  // Both slopes rise from an edge to the line in the middle.
  const slope = ([fromX, fromY]: Corner2, [toX, toY]: Corner2) => {
    const [x, y] = [fromY - toY, toX - fromX];
    const far = x * (start[0] - fromX) + y * (start[1] - fromY);
    const [east, north] = [(rise * x) / far, (rise * y) / far];
    return [height - east * fromX - north * fromY, east, north] as const;
  };
  const tops = [slope(a, b), slope(c, d)];
  const [first, second] = [start, end].map((place): Corner => [...place, height + rise]) as [Corner, Corner];
  const walls = wallsOf(plan, 0 - FOOT, () => height);
  const under = ([x, y]: Corner2): Corner => [x, y, height];
  const faces: Face[] = [
    ...walls,
    { sort: 'slope', corners: [under(a), under(b), second, first] },
    { sort: 'slope', corners: [under(c), under(d), first, second] },
    { sort: 'bare wall', corners: [under(b), under(c), second] },
    { sort: 'bare wall', corners: [under(d), under(a), first] },
  ];
  return { ...there, at, bodies: [{ plan: plan.outline, from: 0, tops }], faces, rim: 0 };
}

type Corner2 = readonly [number, number];

function half([aX, aY]: Corner2, [bX, bY]: Corner2): Corner2 {
  return [(aX + bX) / 2, (aY + bY) / 2];
}

function wallsOf({ outline, yards }: Plan, foot: number, top: (corner: Corner2) => number): Face[] {
  return [outline, ...yards].flatMap((ring) => {
    return ring.map((from, at): Face => {
      const to = ring[(at + 1) % ring.length] as Corner2;
      return {
        sort: 'wall',
        edge: at,
        corners: [
          [...from, foot],
          [...to, foot],
          [...to, top(to)],
          [...from, top(from)],
        ],
      };
    });
  });
}

/** Faces have four corners at most, so a piece with more is shared out. */
function quarters(piece: Ring): Ring[] {
  const [first, ...others] = piece as [Corner2, ...Corner2[]];
  const shared: Ring[] = [];
  for (let at = 0; at + 1 < others.length; at += 2) shared.push([first, ...others.slice(at, at + 3)]);
  return shared;
}

/** A town of many ages, with streets so narrow that much of it is hidden. No two of its buildings stand in one another. */
export function randomTown(random: Random, count: number, ages = 3): Standing[] {
  const across = Math.ceil(Math.sqrt(count));
  return Array.from({ length: count }, (_, at) => {
    const [column, row] = [at % across, Math.floor(at / across)];
    const [wide, deep] = [random(60, 200) / 10, random(60, 200) / 10];
    // Every third house leans against its neighbour, as in a row.
    const gap = column % 3 === 0 ? random(20, 80) / 10 : 0;
    const place: Corner = [
      column * 21 - (gap > 0 ? 0 : 1),
      row * 24 + random(0, 30) / 10,
      random(0, 40) / 10,
    ];
    const [start, end] = random(0, ages) === 0 ? [random(0, 500), random(500, 1000)] : [0, 1000];
    const there = { from: day(start), to: day(end) };
    const height = random(0, 8) === 0 ? random(300, 900) / 10 : random(30, 250) / 10;
    const outline: Ring = [
      [0, 0],
      [wide, random(0, 20) / 10],
      [wide, deep],
      [0, deep],
    ];
    const asked = { at: place, outline, height, there };
    if (random(0, 3) === 0) {
      const skew = random(0, 20) / 10;
      const leaning: Ring = [
        [0, 0],
        [wide, skew],
        [wide, deep + skew],
        [0, deep],
      ];
      return gableOn({ ...asked, outline: leaning }, random(10, 60) / 10);
    }
    if (random(0, 4) > 0) return blockOn(asked);
    // Some have a corner cut out of them, and some a yard.
    if (random(0, 2) === 0 || wide < 12 || deep < 12) {
      const [x, y] = [wide * 0.55, deep * 0.5];
      return blockOn({
        ...asked,
        outline: [
          [0, 0],
          [wide, 0],
          [wide, y],
          [x, y],
          [x, deep],
          [0, deep],
        ],
      });
    }
    const yard: Ring = [
      [4, 4],
      [wide - 4, 4],
      [wide - 4, deep - 4],
      [4, deep - 4],
    ];
    return blockOn({
      ...asked,
      outline: [
        [0, 0],
        [wide, 0],
        [wide, deep],
        [0, deep],
      ],
      yards: [yard],
    });
  });
}
