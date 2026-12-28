/**
 * The fixed room, for one role: so many slots, and which page stands in each of them. The brain decides what goes in and
 * what goes out, and the loader carries it out.
 *
 * A page keeps its slot for as long as it is held. A page of the directory goes by the word that its address is written as.
 */
export interface Table {
  /** The slot that a page stands in, or nothing where it is not held. */
  slotOf(page: string): number | undefined;
  /** Starts a picture. All that it rests on is in use from now on. */
  start(restsOn: Iterable<string>): void;
  /**
   * Gives a page a slot, in place of the one that was in use the longest time ago. A page that has a slot keeps it. Either
   * way it is in use as of now. So whoever loads can say of a page that is here already that it is still wanted, for a
   * picture that lies ahead.
   *
   * It gives nothing where every page that is held has been in use since the picture started. So a finer page never drives
   * out the coarser one that is drawn in its place, and what is let in first never goes out for what comes after it.
   */
  letIn(page: string): number | undefined;
  /** Whether `letIn` would give a page a slot now. Asking changes nothing. */
  hasPlaceFor(page: string): boolean;
  /** The page that goes out if this one is let in now, or nothing where none has to. Asking changes nothing. */
  wouldGoOut(page: string): string | undefined;
}
