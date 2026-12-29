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

/** Of so many pages the last times are kept, where the host takes another time for each. */
const KEPT = 32;

/** The host is uneven once more than this share of the last pages came after one that was asked for later. */
const UNEVEN = 1 / 2;

/** Over an uneven host, a page with no more bytes than this under way, its own among them, waits for no other. */
const HARDLY_ANY = 40_000;

/** A page that was asked for. Whoever loads keeps it, and hands it back when the page is here. */
export interface Asked {
  readonly bytes: number;
  readonly at: number;
  /** Its place in the row of all that was asked for. */
  readonly place: number;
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
 *
 * A host may take another time for each page. Then one page tells nothing, because it may be late without any line being
 * full. The pages come in another order then than they were asked for in, and so the gauge knows such a host. It goes by
 * many pages there: by how long the last ones took, against those that had hardly any others beside them (D-0216).
 */
export class Gauge {
  #allowed = FIRST;
  /** The most that was allowed since the round trip was measured. */
  #mostAllowed = FIRST;
  #underWay = 0;
  /** How long a page takes that waits for no other. */
  #roundTrip = Number.POSITIVE_INFINITY;
  #asked = 0;
  #came = 0;
  /** The furthest place in the row of which the page is here. */
  #furthest = 0;
  /** Which share of the last pages came after one that was asked for later. */
  #overtaken = 0;
  /** How long the last pages took: those that waited for no other, and those that tell something of the line. */
  readonly #free = new LastTimes();
  readonly #counted = new LastTimes();

  /**
   * Whether one more page may be asked for. When what is allowed has halved, either the line brings less or the way has
   * become longer. Only a page that has the line to itself can tell which, and so the next one waits for that. Over an
   * uneven host it takes several, and they need not wait for the last that is late.
   */
  get mayAsk(): boolean {
    if (this.#underWay === 0) return true;
    if (this.#allowed > this.#mostAllowed / 2) return this.#underWay < this.#allowed;
    return this.#isUneven && this.#underWay < HARDLY_ANY;
  }

  /** How long it takes until a page is here that is asked for now, in ms. */
  get wait(): number {
    if (this.#roundTrip === Number.POSITIVE_INFINITY) return GUESS;
    return this.#roundTrip * Math.max(1, (FULL * this.#underWay) / this.#allowed);
  }

  ask(bytes: number, now: number): Asked {
    const isAlone = this.#underWay === 0;
    this.#underWay += bytes;
    this.#asked += 1;
    const isCounted = this.#underWay >= this.#allowed / 2;
    return { bytes, at: now, place: this.#asked, underWay: this.#underWay, isAlone, isCounted };
  }

  /** The page is here, and came over the line. */
  came(page: Asked, now: number): void {
    this.leave(page);
    const took = Math.max(1, now - page.at);
    this.#noteOrder(page);
    const isFree = page.isAlone || page.underWay <= HARDLY_ANY;
    if (isFree) this.#free.add(took);
    if (page.isCounted) this.#counted.add(took);
    if (this.#isUneven) {
      this.#roundTrip = this.#free.usual;
      if (isFree) this.#mostAllowed = this.#allowed;
    } else {
      if (page.isAlone || took < this.#roundTrip) this.#roundTrip = took;
      if (page.isAlone) this.#mostAllowed = this.#allowed;
    }
    if (!page.isCounted) return;
    const trips = (this.#isUneven ? this.#counted.usual : took) / this.#roundTrip;
    const told = this.#toldBy(page, trips);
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

  /** How many bytes should have been under way for a page to take as long as it may. */
  #toldBy({ underWay }: Asked, trips: number): number {
    if (trips > FREE) return (underWay * FULL) / trips;
    // Over an uneven host many pages have found the line free, and none of them speaks for less than is allowed.
    return Math.max(underWay * MORE, this.#isUneven ? this.#allowed : 0);
  }

  get #isUneven(): boolean {
    return this.#overtaken > UNEVEN;
  }

  #noteOrder({ place }: Asked): void {
    this.#came += 1;
    const isOvertaken = place < this.#furthest ? 1 : 0;
    this.#overtaken += (isOvertaken - this.#overtaken) / Math.min(KEPT, this.#came);
    this.#furthest = Math.max(this.#furthest, place);
  }
}

/** How long the last pages took. */
class LastTimes {
  #times: readonly number[] = [];

  add(took: number): void {
    this.#times = [...this.#times, took].slice(-KEPT);
  }

  /**
   * What a quarter of them stayed below. A mean would go by the few that took longest of all. Of a handful it is rather
   * one too long than one too short, because with too short a time as little as nothing would be under way in the end.
   */
  get usual(): number {
    const sorted = this.#times.toSorted((one, other) => one - other);
    return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length / 4))] ?? Number.POSITIVE_INFINITY;
  }
}
