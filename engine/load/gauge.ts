/** How many bytes may be under way while nothing is known of the line. */
const FIRST = 200_000;

/**
 * How many round trips a page may take. A line is just full when as much is under way as it brings in one round trip.
 * A third more keeps it full. With much more it loses packets, and all that comes behind a lost one is held back.
 */
const FULL = 4 / 3;

/** A page that took no more round trips than the first number found the line free, so this many times as much may be under way. */
const [FREE, MORE] = [1.25, 1.5];

/** How long a page takes while nothing is known of the line, in ms. */
const GUESS = 100;

/** A page that was asked for. Whoever loads keeps it, and hands it back when the page is here. */
export interface Asked {
  readonly bytes: number;
  readonly at: number;
  /** The bytes that were under way then, with its own. */
  readonly underWay: number;
  /** Nothing else was under way, so it takes one round trip. */
  readonly isAlone: boolean;
  /** Enough was under way for the page to tell something of the line. */
  readonly isCounted: boolean;
}

/**
 * Says how many bytes may be under way at once, and learns it from the pages that come over the line (D-0067).
 *
 * With too little under way the line stands idle. With too much, a page that is wanted at once waits behind the others.
 * So each page tells how much should have been under way for it to take as long as it may, and the gauge goes by the mean
 * of what the last pages told. All times are in ms, by any clock that never goes back.
 */
export class Gauge {
  #allowed = FIRST;
  /** The most that was allowed since the round trip was measured. */
  #mostAllowed = FIRST;
  #underWay = 0;
  #roundTrip = Number.POSITIVE_INFINITY;

  /**
   * Whether one more page may be asked for. When what is allowed has halved, either the line brings less or the way has
   * become longer. Only a page that has the line to itself can tell which, and so the next one waits for that.
   */
  get mayAsk(): boolean {
    if (this.#underWay === 0) return true;
    return this.#underWay < this.#allowed && this.#allowed > this.#mostAllowed / 2;
  }

  /** How long it takes until a page is here that is asked for now, in ms. */
  get wait(): number {
    if (this.#roundTrip === Number.POSITIVE_INFINITY) return GUESS;
    return this.#roundTrip * Math.max(1, (FULL * this.#underWay) / this.#allowed);
  }

  ask(bytes: number, now: number): Asked {
    const isAlone = this.#underWay === 0;
    this.#underWay += bytes;
    const isCounted = this.#underWay >= this.#allowed / 2;
    return { bytes, at: now, underWay: this.#underWay, isAlone, isCounted };
  }

  /** The page is here, and came over the line. */
  came(page: Asked, now: number): void {
    this.leave(page);
    const took = Math.max(1, now - page.at);
    if (page.isAlone || took < this.#roundTrip) this.#roundTrip = took;
    if (page.isAlone) this.#mostAllowed = this.#allowed;
    if (!page.isCounted) return;
    const trips = took / this.#roundTrip;
    const told = page.underWay * (trips <= FREE ? MORE : FULL / trips);
    // A page counts by its bytes. One that tells less than is allowed counts half, because pages also come late while a
    // connection is new.
    const share = Math.min(1, page.bytes / this.#allowed) * (told < this.#allowed ? 0.5 : 1);
    this.#allowed += share * (told - this.#allowed);
    this.#mostAllowed = Math.max(this.#mostAllowed, this.#allowed);
  }

  /** The page did not come over the line: the browser still had it, or it failed. That tells nothing of the line. */
  leave({ bytes }: Asked): void {
    this.#underWay -= bytes;
  }
}
