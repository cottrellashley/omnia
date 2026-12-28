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

/**
 * The room for a role whose pages stand in no slots. It goes by their bytes, because one of them may weigh a hundred times
 * as much as another. So a picture may rest on any number of light ones.
 */
export interface WeighedTable {
  /** How many bytes all that is held takes. */
  readonly bytes: number;
  has(page: string): boolean;
  /** Starts a picture. All that it rests on is in use from now on. */
  start(restsOn: Iterable<string>): void;
  /** Says of a page that is held that it is still wanted, for a picture that lies ahead. */
  use(page: string): void;
  /**
   * Whether `letIn` would let a page in now that is as heavy as any may be. Nobody knows how heavy a page is before it is
   * here. So one that has a place when it is asked for is not turned away once it comes. Asking changes nothing.
   */
  hasPlaceFor(page: string): boolean;
  /**
   * Lets a page in that takes so many bytes, and names those that go out for it: first the one that was in use the longest
   * time ago. It is in use as of now. It says nothing where the page finds no place, because all the rest is in use since the
   * picture started. Then none goes out either.
   */
  letIn(page: string, bytes: number): readonly string[] | undefined;
  /** Lets go of a page before its time. Its bytes are free at once. */
  drop(page: string): void;
}

/** Where a page stands whose rows are as many as they are: its slot, and the pieces of its rows. */
export interface Stand {
  readonly slot: number;
  /** The first of its pieces, and how many of them it has. They lie one behind the other. */
  readonly first: number;
  readonly pieces: number;
}

/**
 * The room for a role whose pages stand on the chip, each with a slot and with as many pieces as its rows need. The pieces
 * lie in blocks, and a page never needs more than one block has. So wherever the pages of a picture stand, each of them
 * keeps no more than one block from the others.
 */
export interface PiecedTable {
  /** Where a page stands, or nothing where it is not held. */
  standOf(page: string): Stand | undefined;
  /** Starts a picture. All that it rests on is in use from now on. */
  start(restsOn: Iterable<string>): void;
  /** Says of a page that is held that it is still wanted, for a picture that lies ahead. */
  use(page: string): void;
  /**
   * Whether `letIn` would let a page in now that needs a whole block. Nobody knows how much a page needs before it is here.
   * Asking changes nothing.
   */
  hasPlaceFor(page: string): boolean;
  /**
   * Lets a page in that needs so many pieces, and names those that go out for it. It takes the lowest free place. Where
   * none is free, those go out that were in use the longest time ago. It is in use as of now. It says nothing where the
   * page finds no place, because all the rest is in use since the picture started. Then none goes out either.
   */
  letIn(page: string, pieces: number): readonly string[] | undefined;
}

/** How large such a room is. */
export interface PiecedRoom {
  readonly slots: number;
  readonly blocks: number;
  /** How many pieces a block has. It is a power of two. */
  readonly inBlock: number;
}
