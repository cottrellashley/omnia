/*
 * What somebody sees of a level roof that lies inside a low rim, and how much of a lamp reaches it there. One straight line
 * is followed at a time. The shader works with whole sides instead.
 */

type Pair = readonly [along: number, across: number];
type Three = readonly [along: number, across: number, up: number];

/** A roof in metres: how large it is with its rim, how wide the top of that is, and how deep the roof lies inside it. */
export interface InsideRim {
  readonly size: Pair;
  readonly wide: number;
  readonly deep: number;
}

export interface MetOnRoof {
  readonly isDeck: boolean;
  /** How much of the lamp comes there, against what a level place in the open has. More than that counts as much. */
  readonly lamp: number;
}

/**
 * What a line meets that comes to a spot as high as the top of the rim. On its way down it moves so far for each metre.
 * `lamp` is the way to the lamp, with a length of 1.
 */
export function metOnRoof(roof: InsideRim, at: Pair, behind: Pair, lamp: Three): MetOnRoof {
  const { size, wide, deep } = roof;
  if (at.some((far, axis) => far < wide || far > (size[axis] as number) - wide)) {
    return { isDeck: false, lamp: 1 };
  }
  const met = sideMet(roof, at, behind);
  if (met.after < deep) {
    // Its inner side looks back into the roof.
    const faces = (-met.way * lamp[met.axis]) / lamp[2];
    return { isDeck: false, lamp: Math.min(1, Math.max(0, faces)) };
  }
  const foot = [at[0] + deep * behind[0], at[1] + deep * behind[1]] as const;
  const outward = [lamp[0] / lamp[2], lamp[1] / lamp[2]] as const;
  return { isDeck: true, lamp: sideMet(roof, foot, outward).after < deep ? 0 : 1 };
}

/** The first side that a line comes to from inside the rim: after how many metres, on which axis, and at which end of it. */
function sideMet(
  { size, wide }: InsideRim,
  at: Pair,
  moves: Pair,
): { after: number; axis: 0 | 1; way: number } {
  const [one, other] = ([0, 1] as const).map((axis) => {
    const way = Math.sign(moves[axis]);
    const end = way > 0 ? size[axis] - wide : wide;
    return { after: way === 0 ? Number.POSITIVE_INFINITY : (end - at[axis]) / moves[axis], axis, way };
  }) as [ReturnType<typeof sideMet>, ReturnType<typeof sideMet>];
  return one.after < other.after ? one : other;
}
