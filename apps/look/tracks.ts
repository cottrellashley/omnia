/** Moments of a film, each with a number that it goes through. Between two of them the number moves gently. */
export type Track = readonly (readonly [number, number])[];

/** The number of a track at some seconds. It leaves each moment slowly, and comes to the next one slowly. */
export function on(track: Track, seconds: number): number {
  const [first] = track;
  if (first === undefined || seconds <= first[0]) return first?.[1] ?? 0;
  for (const [nth, [start, from]] of track.entries()) {
    const after = track[nth + 1];
    if (after === undefined) return from;
    const [end, to] = after;
    if (seconds < end) return from + (to - from) * soft((seconds - start) / (end - start));
  }
  return 0;
}

/** The same, for widths, which are told apart by how often one doubles into the other. */
export function widthOn(track: Track, seconds: number): number {
  return (
    2 **
    on(
      track.map(([at, width]) => [at, Math.log2(width)]),
      seconds,
    )
  );
}

function soft(share: number): number {
  return share * share * (3 - 2 * share);
}
