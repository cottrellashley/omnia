/**
 * Works on many things, so many at a time, and gives what came of each in their order. What a thing needs for its work is
 * made only when its turn comes, so the things of a whole city never lie in the memory at once.
 */
export async function inTurns<Thing, Came>(
  things: readonly Thing[],
  atOnce: number,
  work: (thing: Thing, at: number) => Promise<Came>,
): Promise<Came[]> {
  const came: Came[] = Array(things.length);
  let next = 0;
  async function goOn(): Promise<void> {
    while (next < things.length) {
      const at = next;
      next += 1;
      came[at] = await work(things[at] as Thing, at);
    }
  }
  await Promise.all(Array.from({ length: Math.min(atOnce, things.length) }, goOn));
  return came;
}
