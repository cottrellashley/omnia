import type { NameOfPart } from '../../looks/parts.ts';

/*
 * Shapes made of faces, for all that is there by the many: boats, cars, lamps and people. They stand here in metres, and
 * nothing in them knows of a chip.
 */

/** A place on a thing, in metres from its middle on the ground: to its right, ahead, and up. */
export type Corner = readonly [right: number, ahead: number, up: number];

/** How much of the light something throws back, for red, green and blue. */
export type Colour = readonly [red: number, green: number, blue: number];

/**
 * What a face shows. Of `own` paint each thing has a colour of its own. Every colour that is given stays the same for all
 * of them. A lamp is lit by night.
 */
export type Paint = 'own' | 'glass' | 'white lamp' | 'red lamp' | Colour;

/** What a face swings with as somebody walks. The legs of whoever has four of them swing in two pairs. */
export type Limb = 'left leg' | 'right leg' | 'left arm' | 'right arm' | 'first pair' | 'second pair';

/** A flat face. Its corners go leftward round it for whoever looks at it. One of three corners gives its last one twice. */
export interface Face {
  readonly corners: readonly [Corner, Corner, Corner, Corner];
  readonly paint: Paint;
  /** Which part it belongs to. Without this it is a pane if it shows glass or a lamp, and painted metal if not. */
  readonly part?: NameOfPart;
  readonly limb?: Limb;
  /** Which way the thing looks at each of the four corners, where it is round. Without this the face is lit as it lies. */
  readonly round?: readonly [Corner, Corner, Corner, Corner];
  /** Whether it gets no ink where it meets other faces. There is still ink where it ends before something else. */
  readonly isPlain?: true;
}

export type Ring = readonly Corner[];

/** A colour that is written as a screen shows it, as the light that it throws back. */
export function colourOf(written: string): Colour {
  const part = (at: number) => {
    const shown = Number.parseInt(written.slice(at, at + 2), 16) / 255;
    return shown <= 0.040_45 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
}

/** How far a level cut through a thing reaches: from its left to its right, and from its back to its front. */
export type Reach = readonly [left: number, right: number, back: number, front: number];

/** The corners of such a cut at some height, leftward round it as seen from above. */
export function level([left, right, back, front]: Reach, up: number): Ring {
  return [
    [left, back, up],
    [right, back, up],
    [right, front, up],
    [left, front, up],
  ];
}

/** The sides between two rings with as many corners, one over the other. */
export function sides(low: Ring, high: Ring, paint: Paint): readonly Face[] {
  return low.map((corner, at) => {
    const next = (at + 1) % low.length;
    return {
      corners: [corner, low[next] as Corner, high[next] as Corner, high[at] as Corner],
      paint,
    };
  });
}

/** A level cut through something round: its middle, half as wide as it is, and half as deep. */
export type Cut = readonly [middle: Corner, wide: number, deep: number];

/** The eye looks down, so it never sees what looks down more steeply than this. */
const UNSEEN = -0.72;

/**
 * The skin of something round, from its lowest cut to its highest. Each cut has so many corners, and is as large with few
 * of them as with many. It is lit as if it had no flat faces. A last cut of no width closes it.
 */
export function skin(cuts: readonly Cut[], paint: Paint, corners = 8): readonly Face[] {
  const each = (2 * Math.PI) / corners;
  const out = Math.sqrt(each / Math.sin(each));
  const rings = cuts.map(([[right, ahead, up], wide, deep]) => {
    return Array.from({ length: corners }, (_, at): Corner => {
      const turn = (at + 0.5) * each;
      return [right + out * wide * Math.cos(turn), ahead + out * deep * Math.sin(turn), up];
    });
  });
  return drawnOver(
    rings,
    cuts.map(([middle]) => middle),
    paint,
  );
}

/** A cut square to the way that something round runs: its middle, half as wide as it is there, and half as high. */
export type Slice = readonly [middle: Corner, wide: number, high: number];

/**
 * The skin of something round that runs from slice to slice, ahead or back, up or down, but never straight to a side. A
 * first or a last slice of no size closes it. It is lit as `skin` is.
 */
export function tube(slices: readonly Slice[], paint: Paint, corners = 8): readonly Face[] {
  const each = (2 * Math.PI) / corners;
  const out = Math.sqrt(each / Math.sin(each));
  const middles = slices.map(([middle]) => middle);
  const rings = slices.map(([middle, wide, high], at) => {
    const runs = from(
      middles[Math.max(at - 1, 0)] as Corner,
      middles[Math.min(at + 1, middles.length - 1)] as Corner,
    );
    const up = ofLength1(crossed([1, 0, 0], runs));
    const aside = ofLength1(crossed(runs, up));
    return Array.from({ length: corners }, (_, corner): Corner => {
      const turn = (corner + 0.5) * each;
      const [over, along] = [out * high * Math.cos(turn), out * wide * Math.sin(turn)];
      return [0, 1, 2].map((axis) => {
        return (middle[axis] as number) + over * (up[axis] as number) + along * (aside[axis] as number);
      }) as unknown as Corner;
    });
  });
  return drawnOver(rings, middles, paint);
}

/** A skin over rings with as many corners, each leftward round for whoever it runs toward. It is lit as round. */
function drawnOver(rings: readonly Ring[], middles: Ring, paint: Paint): readonly Face[] {
  const corners = (rings[0] as Ring).length;
  const looks = rings.map((ring, at) => {
    const [below, above] = [
      rings[Math.max(at - 1, 0)] as Ring,
      rings[Math.min(at + 1, rings.length - 1)] as Ring,
    ];
    return ring.map((_, corner): Corner => {
      const [next, last] = [ring[(corner + 1) % corners], ring[(corner + corners - 1) % corners]];
      const round = from(last as Corner, next as Corner);
      // The tip that closes it looks on, away from the rest.
      if (Math.hypot(...round) < 1e-9) {
        return from(middles[at === 0 ? 1 : at - 1] as Corner, middles[at] as Corner);
      }
      return crossed(round, from(below[corner] as Corner, above[corner] as Corner));
    });
  });
  return rings.slice(1).flatMap((high, at) => {
    const low = rings[at] as Ring;
    const [under, over] = [looks[at] as Ring, looks[at + 1] as Ring];
    const faces = low.map((corner, one): Face => {
      const other = (one + 1) % corners;
      return {
        corners: [corner, low[other] as Corner, high[other] as Corner, high[one] as Corner],
        round: [under[one] as Corner, under[other] as Corner, over[other] as Corner, over[one] as Corner],
        paint,
        isPlain: true,
      };
    });
    return faces.filter(isSeen);
  });
}

/** Whether somebody who looks down ever sees a face. */
export function isSeen({ corners }: Face): boolean {
  const out = outOf(corners);
  return out[2] > UNSEEN * Math.hypot(...out);
}

/** A corner that lies this far off the plane of the others, in metres, bends a face. */
const BENT = 0.01;

/** The same faces, but each one that is bent comes as two of three corners, which are always flat. */
export function flat(faces: readonly Face[]): readonly Face[] {
  type Four = Face['corners'];
  const halves = ([one, two, three, four]: Four): readonly [Four, Four] => [
    [one, two, three, three],
    [three, four, one, one],
  ];
  return faces.flatMap((face): readonly Face[] => {
    const [first, ...others] = face.corners;
    const out = ofLength1(outOf(face.corners));
    const off = others.map((corner) => {
      return from(first, corner).reduce((sum, way, axis) => sum + way * (out[axis] as number), 0);
    });
    if (off.every((far) => Math.abs(far) < BENT)) return [face];
    const [corners, round] = [halves(face.corners), face.round && halves(face.round)];
    return [0, 1].map((half) => {
      return { ...face, corners: corners[half] as Four, ...(round && { round: round[half] as Four }) };
    });
  });
}

/** The same way, 1 long. */
export function ofLength1([x, y, z]: Corner): Corner {
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}

/** Faces that meet more bluntly than this are one round piece. It is the cosine of the angle between them. */
const BLUNT = Math.cos((38 * Math.PI) / 180);

/** The same faces, lit as round where they meet bluntly. Ink stays where they meet at a sharper angle. */
export function smoothed(faces: readonly Face[]): readonly Face[] {
  const outs = faces.map(({ corners }) => outOf(corners));
  const name = (corner: Corner) => corner.map((part) => Math.round(part * 1000)).join();
  const meeting = new Map<string, Corner[]>();
  for (const [at, { corners }] of faces.entries()) {
    for (const place of new Set(corners.map(name))) {
      meeting.set(place, [...(meeting.get(place) ?? []), outs[at] as Corner]);
    }
  }
  return faces.map((face, at) => {
    const own = outs[at] as Corner;
    const at4 = face.corners.map((corner): Corner => {
      const blunt = (meeting.get(name(corner)) as Corner[]).filter((other) => {
        return along(own, other) > BLUNT * Math.hypot(...own) * Math.hypot(...other);
      });
      return blunt.reduce(([a, b, c], [d, e, f]): Corner => [a + d, b + e, c + f], [0, 0, 0]);
    });
    return { ...face, round: at4 as unknown as Face['corners'] };
  });
}

/** How far one way goes along another, times how long that one is. */
function along([a, b, c]: Corner, [d, e, f]: Corner): number {
  return a * d + b * e + c * f;
}

/** The way from one corner to another. */
export function from(one: Corner, other: Corner): Corner {
  return [other[0] - one[0], other[1] - one[1], other[2] - one[2]];
}

/** A way that is square to two others, as long as the area between them. */
export function crossed([a, b, c]: Corner, [d, e, f]: Corner): Corner {
  return [b * f - c * e, c * d - a * f, a * e - b * d];
}

/** Which way a flat face looks: outward, where its corners go leftward round it. It is as long as twice its area. */
export function outOf([one, two, three, four]: Face['corners']): Corner {
  return crossed(from(one, three), from(two, four));
}

/** Something that several shapes have in common. It is made when the first of them asks for it, and then kept. */
export function kept<T extends object>(make: () => T): () => T {
  let made: T | undefined;
  return () => {
    made ??= make();
    return made;
  };
}

/** Everything within a ring, in pieces of four corners. No corner of the ring may lie further in than its neighbours. */
export function within(ring: Ring, paint: Paint): readonly Face[] {
  const faces: Face[] = [];
  for (let at = 1; at < ring.length - 1; at += 2) {
    const [first, one, other] = [ring[0], ring[at], ring[at + 1]] as [Corner, Corner, Corner];
    faces.push({ corners: [first, one, other, ring[at + 2] ?? other], paint });
  }
  return faces;
}

/** A block that stands on nothing: its sides and its top. The eye looks down, so it never sees an underside. */
export function block(
  low: Reach,
  [from, to]: readonly [number, number],
  paint: Paint,
  { high = low, top = paint }: { readonly high?: Reach; readonly top?: Paint } = {},
): readonly Face[] {
  const [below, above] = [level(low, from), level(high, to)];
  return [...sides(below, above, paint), ...within(above, top)];
}

/** The same shape seen in a mirror that stands along its middle. */
export function mirrored(faces: readonly Face[]): readonly Face[] {
  const across = ([right, ahead, up]: Corner): Corner => [-right, ahead, up];
  type Four = Face['corners'];
  const turned = ([one, two, three, four]: Four): Four => {
    return [across(two), across(one), across(four), across(three)];
  };
  return faces.map(({ corners, round, ...face }) => {
    return { ...face, corners: turned(corners), ...(round && { round: turned(round) }) };
  });
}

/** The same shape somewhere else: so far to the right, ahead and up. */
export function moved(faces: readonly Face[], [right, ahead, up]: Corner): readonly Face[] {
  return bent(faces, ([x, y, z]) => [x + right, y + ahead, z + up]);
}

/** The same shape turned leftward about its middle, as seen from above, by so many degrees. */
export function turned(faces: readonly Face[], degrees: number): readonly Face[] {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const turn = ([x, y, z]: Corner): Corner => [cos * x - sin * y, sin * x + cos * y, z];
  return bent(faces, turn, turn);
}

/** The same shape, so many times as large. */
export function times(much: number, faces: readonly Face[]): readonly Face[] {
  return bent(faces, ([x, y, z]) => [much * x, much * y, much * z]);
}

function bent(
  faces: readonly Face[],
  place: (corner: Corner) => Corner,
  way: (looks: Corner) => Corner = (looks) => looks,
): readonly Face[] {
  type Four = Face['corners'];
  return faces.map(({ corners, round, ...face }) => ({
    ...face,
    corners: corners.map(place) as unknown as Four,
    ...(round && { round: round.map(way) as unknown as Four }),
  }));
}

/** The same faces, each seen from behind as well, where anybody comes to see that. */
export function twoSided(faces: readonly Face[]): readonly Face[] {
  type Four = Face['corners'];
  const back = ([one, two, three, four]: Four): Four => [two, one, four, three];
  const away = ([x, y, z]: Corner): Corner => [-x, -y, -z];
  const all = faces.flatMap((face): Face[] => [
    face,
    {
      ...face,
      corners: back(face.corners),
      ...(face.round && { round: back(face.round).map(away) as unknown as Four }),
    },
  ]);
  return all.filter(isSeen);
}

/** A bar with four sides from one place to another, so thick at each end. Its ends are open. */
export function bar(one: Corner, other: Corner, thick: number, paint: Paint, end = thick): readonly Face[] {
  const runs = ofLength1(from(one, other));
  // Any way that is not along it leads to two that are square to it.
  const aside = ofLength1(crossed(runs, Math.abs(runs[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]));
  const over = crossed(aside, runs);
  const ring = (at: Corner, half: number): Ring => {
    return SQUARE.map(([a, b]) => {
      return [0, 1, 2].map((axis) => {
        return (at[axis] as number) + half * (a * (aside[axis] as number) + b * (over[axis] as number));
      }) as unknown as Corner;
    });
  };
  return sides(ring(one, thick / 2), ring(other, end / 2), paint).filter(isSeen);
}

/** The corners of a square, leftward round it for whoever looks at it. */
const SQUARE = [
  [-1, -1],
  [-1, 1],
  [1, 1],
  [1, -1],
] as const;

/** The same faces as some part. Those that say already which part they belong to keep that. */
export function asPart(part: NameOfPart, faces: readonly Face[]): readonly Face[] {
  return faces.map((face) => ({ part, ...face }));
}

/** The same faces as part of a limb. */
export function swinging(limb: Limb, faces: readonly Face[]): readonly Face[] {
  return faces.map((face) => ({ ...face, limb }));
}
