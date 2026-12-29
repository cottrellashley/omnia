/*
 * How bright a picture is while only a part is there of something that shines.
 *
 * A cloud may glow ten thousand times brighter than all the stars behind it, and so may a galaxy. It comes evenly, but the
 * first hundredth of it already outshines those stars a hundred times. A picture that went by that would grow dark at once,
 * and show all of what has hardly begun.
 *
 * So the picture is mixed of the one without it and the one with it, as one picture goes over into another. What comes is
 * in the first share of the mix, and what goes is in the last. So what comes together is there together, and where one
 * hands over to another, every part of the mix has one of the two.
 */

/** Something that shines, and that not all of the mix may have. */
export interface Partly {
  /** The share of the mix that has it: more than 0, and up to 1. */
  readonly share: number;
  /** Whether that grows less. */
  readonly goes: boolean;
}

export interface Mixed {
  /** How bright a light of one watt is drawn that is one metre away, or 0 where nothing shines. */
  readonly exposure: number;
  /** With how much of its light each of them is drawn, from 0 up to 1. */
  readonly lit: readonly number[];
}

/**
 * The light of all goes over by even steps of how many times brighter it is. Each thing is drawn as brightly as in the mix,
 * so its share alone says how much of it shows. `exposureWith` gives the exposure of a picture that has just some of them,
 * or 0 where nothing shines in it.
 */
export function mixedOf(all: readonly Partly[], exposureWith: (has: readonly boolean[]) => number): Mixed {
  const ends = all.flatMap(({ share, goes }) => (share < 1 ? [goes ? 1 - share : share] : []));
  const cuts = [0, ...new Set(ends.toSorted((a, b) => a - b)), 1];
  const parts = cuts.slice(1).map((to, before) => {
    const from = cuts[before] as number;
    const middle = (from + to) / 2;
    const has = all.map(({ share, goes }) => share >= 1 || (goes ? middle > 1 - share : middle < share));
    return { much: to - from, has, light: exposureWith(has) };
  });
  const dimmest = Math.min(...parts.flatMap(({ light }) => (light > 0 ? [light] : [])));
  if (parts.length === 1 || dimmest === Number.POSITIVE_INFINITY) {
    return { exposure: parts[0]?.light ?? 0, lit: all.map(() => 1) };
  }
  // What shines alone in the dark goes out as it goes, and is not made up for by a brighter picture.
  const lit = parts.map(({ light }) => light || dimmest);
  const exposure = Math.exp(parts.reduce((sum, { much }, at) => sum + much * Math.log(lit[at] as number), 0));
  return {
    exposure,
    lit: all.map(({ share }, one) => {
      if (share >= 1) return 1;
      const own = parts.reduce(
        (sum, { much, has }, at) => sum + (has[one] ? much * (lit[at] as number) : 0),
        0,
      );
      return Math.min(1, own / (share * exposure));
    }),
  };
}
