import type { PageAddress } from '../../contract/pages.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Stop } from '../plan/plan.ts';
import {
  type Errand,
  type Failure,
  type Fetchers,
  keyOf,
  type Line,
  type Told,
  type Wanted,
  type WantedContent,
} from './fetching.ts';
import { type Asked, Gauge } from './gauge.ts';

const MIB = 2 ** 20;
const { sending } = limits.trials;
/**
 * How much goes to the chip for one picture, in bytes, at any rate and at most. While the view moves, a quick machine
 * sends more than the first of these: until half of the time is gone that sending may take, in ms. While the view rests
 * nothing can stutter, and what is missing is seen. So the most of all goes then.
 */
const AT_ANY_RATE = sending.sentMiB * MIB;
const [WHILE_MOVING, AT_REST] = [2 * AT_ANY_RATE, 4 * AT_ANY_RATE];
const HALF_OF_ITS_TIME = sending.atMostMs / 2;
/** How much may wait for that at most, in bytes. */
const WAITING = limits.memory.page.waitingMiB * MIB;
/**
 * What these pages say names others that nobody could ask for before: the maps of all that lies in a thing, and the ground of
 * a globe that is made by its rules.
 */
const LEADS_ON: ReadonlySet<WantedContent['holds']> = new Set([
  'outsides',
  'outlines',
  'climate',
  'known ground',
  'typical',
  'here',
] as const);

/** So many pages may wait to be unpacked. With more, a view that jumps would wait for those of the one before. */
const UNPACKING = 32;
/**
 * While the view moves, so many bytes may be asked for at once, as fast as the line brings them. Then so many come back in
 * a ms that over any stretch of the time in the limits it is never more than they allow.
 */
const { atOnceMB, burstMB, burstSeconds } = limits.line.travelling;
const [AT_ONCE, COMES_BACK] = [atOnceMB * 1e6, ((burstMB - atOnceMB) * 1e6) / (burstSeconds * 1000)];
/** A page of the directory does not say beforehand how long it is. Most are about as long as this. */
const DIRECTORY_BYTES = 2_100;
/** While the view moves, the order is made anew for every so many pictures. */
const ANEW = 3;
/**
 * How long an order may take of one picture while the view moves, in ms. The time is only asked for between two looks at
 * what lies ahead, so the last of them goes over it. While the view rests nothing can stutter, and it goes on.
 */
const OF_A_PICTURE = limits.time.brain.atMostMs;
/**
 * Where nothing was missing in all of an order, the next one has more time, in ms. An order looks at what the view shows for
 * the next third of a second at least, so nothing comes too late for that. And most of the way nothing is missing.
 */
const AT_PEACE = 70;
/** What has not come after so many ms is given up. */
const OVERDUE = 10_000;
/** The waits before a page is asked for again, in ms. Each is twice the one before, up to the longest. */
const [FIRST_WAIT, LONGEST_WAIT] = [500, 30_000];
/** The same for the next page over a line that brought nothing. */
const [FIRST_TRY, LONGEST_TRY] = [250, 1_000];
/** A line that brought nothing for so many ms is worth a word to the visitor. Before that it may be a mere hiccup. */
const WORTH_A_WORD = 1_000;

/** Where the pages go once they are unpacked. What is in it changes only while `letIn` or `nothingAt` runs. */
export interface Room<Unpacked> {
  /** Whether a page is held, or nothing lies at its address. */
  has(key: string): boolean;
  /** Whether it would take a page in now. It would not where all that is held is needed more. */
  hasPlaceFor(key: string, wanted: Wanted): boolean;
  /** Takes a page in, and lets others go for it. Says how many bytes went to the chip. */
  letIn(key: string, wanted: Wanted, unpacked: Unpacked): number;
  /**
   * Is told that nothing lies at an address, as the host says. That is an answer and no fault (D-0043), and the room takes
   * note of it. Only where a page that is held says that there is one, it does not, and gives false.
   */
  nothingAt(key: string, address: PageAddress): boolean;
}

export interface LoaderParts<Unpacked> {
  readonly fetchers: Fetchers;
  readonly room: Room<Unpacked>;
  /**
   * The pages that are wanted now, first things first. The loader takes from it as long as the line has room. At a `pause`
   * it stops, and goes on after the next picture, because the order may take longer than one picture has time for. At a
   * `breath` it stops as well where that time is over.
   */
  readonly order: () => Iterator<Wanted | Stop, void>;
  /** The instant in ms since 1970. */
  readonly now: () => number;
}

/** A page that was asked for and is not unpacked yet. */
interface Coming {
  readonly key: string;
  readonly wanted: Wanted;
  /** What the gauge gave for it, until its last byte is here. A page that a fetcher has kept needs no line. */
  asked: Asked | undefined;
  /** What it took of the bytes that may be asked for while the view moves. */
  readonly took: number;
  readonly since: number;
  /** When it is given up. */
  readonly until: number;
}

/** A page that is unpacked, and waits for a picture that has time to send it to the chip. */
interface Ready<Unpacked> {
  readonly key: string;
  readonly wanted: Wanted;
  readonly unpacked: Unpacked;
  readonly bytes: number;
}

/** A page that did not come. */
interface Failed {
  readonly unavailable: boolean;
  readonly times: number;
  readonly failure: Failure;
  /** Until then it is not asked for again. */
  readonly until: number;
  readonly why: string;
}

/** What is known of a line that brings nothing. */
interface Dead {
  /** When the first page was asked for that it did not bring. */
  readonly since: number;
  /** How often it was tried. */
  readonly times: number;
  /** When it is tried again. */
  readonly until: number;
  readonly why: string;
}

/**
 * Asks for the pages that are wanted, first things first, and takes them in when they come (D-0069). What is wanted is
 * not decided here, and nothing here ever waits.
 */
export class Loader<Unpacked> {
  readonly #parts: LoaderParts<Unpacked>;
  readonly #gauge = new Gauge();
  readonly #coming = new Map<number, Coming>();
  readonly #ready: Ready<Unpacked>[] = [];
  /** The keys of all that is coming or ready. */
  readonly #keys = new Set<string>();
  readonly #failed = new Map<string, Failed>();
  #underWay = 0;
  #readyBytes = 0;
  #errands = 0;
  #order: Iterator<Wanted | Stop, void> | undefined;
  /** Whether the order goes on only after the next picture. */
  #isPaused = false;
  /** Whether the picture had no more time for it, and whether another one has to begin once this part is over. */
  #isCutShort = false;
  #isOutdated = false;
  /** Whether the order has come to its end, and whether pages have come in since it began. */
  #hasEnded = false;
  #hasTakenIn = false;
  /** Whether an order has begun since the last picture. */
  #hasBegun = false;
  /** When it was begun. */
  #orderedAt = 0;
  #pictures = 0;
  #isMoving = false;
  /** How many bytes may be asked for while the view moves, and since when that has been counted. */
  #saved = { bytes: AT_ONCE, at: 0 };
  #dead: Dead | undefined;
  /** Whether the line has brought an answer, or nothing was missing. A page that was kept says nothing about the line. */
  #isLineFine = false;
  /** Whether the order has named a page so far that is neither held nor on its way. */
  #isMissingSome = false;
  /** Pages that no fetcher has kept. While the line is dead, only the next try asks for one of them. */
  readonly #notKept = new Set<string>();
  /** When the first page may be asked for again that did not come. */
  #nextTry = Number.POSITIVE_INFINITY;

  constructor(parts: LoaderParts<Unpacked>) {
    this.#parts = parts;
  }

  /** How long it takes until a page is here that is asked for now, in ms. */
  get wait(): number {
    return this.#gauge.wait;
  }

  /** Whether something is ready that the next picture can take in. */
  get hasNews(): boolean {
    return this.#ready.length > 0;
  }

  /** Whether a page is held or on its way. */
  isComing(wanted: Wanted): boolean {
    const key = keyOf(wanted);
    return this.#keys.has(key) || this.#parts.room.has(key);
  }

  /** Told where something else is wanted though the view has not moved, as in a window of another size. */
  wantsElse(): void {
    this.#order = undefined;
  }

  /** Why a page is not here, in the words of whoever tried to fetch it. Nothing, if it only takes its time. */
  whyNot(wanted: Wanted): string | undefined {
    return this.#failed.get(keyOf(wanted))?.why ?? this.#dead?.why;
  }

  /** Only the host can establish that a page is missing or unusable. A broken
   * connection says nothing about the page, and a bad cached copy gets a fresh read. */
  unavailable(wanted: Wanted): boolean {
    return this.#failed.get(keyOf(wanted))?.unavailable ?? false;
  }

  /** What has become of the line, as soon as anybody can tell. */
  get line(): Line | undefined {
    if (!this.#dead) return this.#isLineFine ? { line: 'sound' } : undefined;
    const isLong = this.#parts.now() - this.#dead.since >= WORTH_A_WORD;
    return isLong ? { line: 'dead', why: this.#dead.why } : undefined;
  }

  /**
   * Takes in what is ready, as much as one picture has time for. This comes before each picture is planned, and what
   * is on the chip changes at no other time.
   */
  takeIn(): void {
    const { now } = this.#parts;
    const began = now();
    let sent = 0;
    const hasTimeFor = (bytes: number) => {
      if (sent === 0 || sent + bytes <= AT_ANY_RATE) return true;
      if (!this.#isMoving) return sent + bytes <= AT_REST;
      return sent + bytes <= WHILE_MOVING && now() - began < HALF_OF_ITS_TIME;
    };
    while (this.#ready[0] && hasTimeFor(this.#ready[0].bytes)) {
      const { key, wanted, unpacked, bytes } = this.#ready[0];
      this.#ready.shift();
      this.#readyBytes -= bytes;
      this.#keys.delete(key);
      // What was asked for before the view went elsewhere may find no place any more, and then it is dropped.
      if (!this.#parts.room.hasPlaceFor(key, wanted)) continue;
      sent += this.#parts.room.letIn(key, wanted, unpacked);
      this.#hasTakenIn = true;
      if ('page' in wanted && LEADS_ON.has(wanted.holds)) this.wantsElse();
    }
  }

  /**
   * Asks for what is wanted, after a picture. `hasJumped` says that the view is another one, and not a little further
   * on, or that the chip has lost what it held.
   */
  moved(isMoving: boolean, hasJumped = false): void {
    const now = this.#parts.now();
    this.#giveUpOverdue(now);
    const isAnother = hasJumped || isMoving !== this.#isMoving;
    if (isAnother) {
      this.#isMoving = isMoving;
      this.#pictures = 0;
      if (this.#dead) this.#dead = { ...this.#dead, until: now };
    }
    if (hasJumped) this.#failed.clear();
    // A part that was cut short goes on first. Otherwise those after it would never have their turn on a slow machine.
    const goesOn = this.#isCutShort && !isAnother;
    if (!goesOn) this.#pictures += 1;
    const isAtPeace = this.#hasEnded && !this.#isMissingSome && now < this.#orderedAt + AT_PEACE;
    const isTurn = isMoving && this.#pictures % ANEW === 1 && !goesOn;
    const isDue = (isTurn && !isAtPeace) || now >= this.#nextTry;
    // A page can say what else is wanted once it is held, as a house says what it is made of. An order that began before
    // that may have passed it over. So whoever has come to its end looks once more.
    const mayWantMore = this.#hasEnded && this.#hasTakenIn;
    if (isAnother || isDue || mayWantMore) this.#order = undefined;
    [this.#isPaused, this.#isCutShort] = [false, false];
    this.#hasBegun = false;
    this.#askForMore(now);
  }

  /** Takes note of what the fetchers tell. All that has come is handed over at once, before more is asked for. */
  told(news: readonly Told<Unpacked>[]): void {
    const now = this.#parts.now();
    for (const one of news) {
      const coming = this.#coming.get(one.errand);
      // It was given up, so this comes too late.
      if (!coming) continue;
      if ('here' in one) this.#arrive(coming, one.here, one.cameOverLine);
      else {
        this.#coming.delete(one.errand);
        if ('failed' in one) this.#fail(coming, one.failed, one.why, now);
        else this.#keep(coming, one.unpacked, one.bytes);
      }
    }
    // A page that came without the line, or that nobody has kept, leaves the next try to the first that is missing.
    if (this.#isTryDue(now)) this.#order = undefined;
    // While the view moves the pages of the directory come one by one, and each could begin an order anew. To look at all
    // that lies ahead takes about as long as a whole picture may. So that is done once for each picture, and the next is soon.
    if (this.#order || !this.#isMoving || !this.#hasBegun) this.#askForMore(now);
  }

  #arrive(coming: Coming, at: number, cameOverLine: boolean): void {
    if (!coming.asked) return;
    if (cameOverLine) {
      this.#gauge.came(coming.asked, at);
      this.#lineIsFine();
    } else {
      this.#gauge.leave(coming.asked);
      this.#saved.bytes += coming.took;
    }
    this.#underWay -= 1;
    coming.asked = undefined;
  }

  /** The line has brought an answer. Or nothing is missing, and then nobody waits for it, whatever has become of it. */
  #lineIsFine(): void {
    this.#isLineFine = true;
    if (!this.#dead) return;
    // Pages that did not come while the line was dead were not at fault, so none of them has to wait any longer.
    if (this.#dead.times > 1) {
      for (const [key, { failure }] of this.#failed) if (failure === 'no answer') this.#failed.delete(key);
    }
    this.#dead = undefined;
    this.#notKept.clear();
    this.#order = undefined;
  }

  #keep({ key, wanted }: Coming, unpacked: Unpacked, bytes: number): void {
    this.#failed.delete(key);
    if ('page' in wanted) {
      this.#ready.push({ key, wanted, unpacked, bytes });
      this.#readyBytes += bytes;
      return;
    }
    // Nothing of the directory goes to the chip, and it names what to ask for next. So it is taken in at once.
    this.#keys.delete(key);
    this.#parts.room.letIn(key, wanted, unpacked);
    if (this.#isCutShort) this.#isOutdated = true;
    else this.#order = undefined;
  }

  #fail({ key, wanted, asked, since }: Coming, failure: Failure, why: string, now: number): void {
    if (asked) {
      this.#gauge.leave(asked);
      this.#underWay -= 1;
    }
    this.#keys.delete(key);
    if (failure === 'not kept') {
      if (this.#dead) this.#notKept.add(key);
      // The line is back already, and the order has passed this page over because it was on its way.
      else this.#order = undefined;
      return;
    }
    if (failure === 'not there') {
      this.#lineIsFine();
      if ('address' in wanted && this.#parts.room.nothingAt(key, wanted.address)) {
        this.#order = undefined;
        return;
      }
    }
    const before = this.#failed.get(key);
    const times = before?.times ?? 0;
    // A wrong copy may lie in the browser's own store. So the first time it is asked for again at once, from the host.
    const isAtOnce = failure === 'wrong' && before?.failure !== 'wrong';
    const wait = isAtOnce ? 0 : waitAfter(times, FIRST_WAIT, LONGEST_WAIT);
    if (isAtOnce) this.#order = undefined;
    const unavailable = failure === 'not there' || (failure === 'wrong' && !isAtOnce);
    this.#failed.set(key, { times: times + 1, failure, until: now + wait, why, unavailable });
    this.#nextTry = Math.min(this.#nextTry, now + wait);
    if (failure !== 'no answer') return;
    // When a line dies, all that was under way fails at once. That counts as one try.
    const { since: first, times: tries, until } = this.#dead ?? { since, times: 0, until: now };
    if (now < until) return;
    const next = now + waitAfter(tries, FIRST_TRY, LONGEST_TRY);
    this.#dead = { since: first, times: tries + 1, until: next, why };
    this.#nextTry = Math.min(this.#nextTry, this.#dead.until);
  }

  #giveUpOverdue(now: number): void {
    for (const [errand, coming] of this.#coming) {
      if (now < coming.until) continue;
      this.#parts.fetchers.callBack(errand);
      this.#coming.delete(errand);
      this.#fail(coming, 'no answer', `Nothing came within ${Math.round(now - coming.since)} ms.`, now);
    }
  }

  #askForMore(now: number): void {
    while (this.#mayAsk(now)) {
      if (this.#order && this.#isPaused) return;
      this.#order ??= this.#newOrder(now);
      const { value } = this.#order.next();
      if (value === 'breath') {
        this.#isCutShort = this.#isMoving && this.#parts.now() - now >= OF_A_PICTURE;
        this.#isPaused = this.#isCutShort;
        continue;
      }
      this.#isPaused = value === 'pause';
      this.#hasEnded = !value;
      if (!value && !this.#isMissingSome && !this.#hasTakenIn) this.#lineIsFine();
      if (value && value !== 'pause') {
        this.#ask(value, now);
        continue;
      }
      if (this.#isOutdated) this.#order = undefined;
      return;
    }
  }

  #newOrder(now: number): Iterator<Wanted | Stop, void> {
    // Whatever failed and is still wanted sets this again as the order comes to it. A dead line that is due is tried
    // right now, if anything is missing.
    const { until = now } = this.#dead ?? {};
    this.#nextTry = now < until ? until : Number.POSITIVE_INFINITY;
    this.#isMissingSome = false;
    this.#isOutdated = false;
    this.#hasBegun = true;
    [this.#hasEnded, this.#hasTakenIn, this.#orderedAt] = [false, false, now];
    return this.#parts.order();
  }

  #mayAsk(now: number): boolean {
    const unpacking = this.#coming.size - this.#underWay;
    if (unpacking >= UNPACKING || this.#readyBytes >= WAITING) return false;
    // What the fetchers have kept needs no line.
    if (this.#dead) return true;
    if (!this.#gauge.mayAsk) return false;
    if (!this.#isMoving) return true;
    const { bytes, at } = this.#saved;
    this.#saved = { bytes: Math.min(AT_ONCE, bytes + (now - at) * COMES_BACK), at: now };
    return this.#saved.bytes > 0;
  }

  /** Over a line that brings nothing, one page at a time finds out when it is back. */
  #isTryDue(now: number): boolean {
    return this.#dead !== undefined && this.#underWay === 0 && now >= this.#dead.until;
  }

  #ask(wanted: Wanted, now: number): void {
    const key = keyOf(wanted);
    const { room } = this.#parts;
    if (this.#keys.has(key) || room.has(key) || !room.hasPlaceFor(key, wanted)) return;
    this.#isMissingSome = true;
    const { failure, until = now } = this.#failed.get(key) ?? {};
    if (this.#dead) {
      if (!this.#notKept.has(key)) this.#send(key, wanted, 'kept', now);
      else if (this.#isTryDue(now)) this.#send(key, wanted, 'anywhere', now);
    } else if (now < until) this.#nextTry = Math.min(this.#nextTry, until);
    else this.#send(key, wanted, failure === 'wrong' ? 'host' : 'anywhere', now);
  }

  #send(key: string, wanted: Wanted, from: Errand['from'], now: number): void {
    this.#errands += 1;
    this.#keys.add(key);
    let asked: Asked | undefined;
    let took = 0;
    if (from !== 'kept') {
      const bytes = 'page' in wanted ? wanted.bytes : DIRECTORY_BYTES;
      asked = this.#gauge.ask(bytes, now);
      this.#underWay += 1;
      if (this.#isMoving) took = bytes;
      this.#saved.bytes -= took;
    }
    const until = now + OVERDUE * 2 ** (this.#failed.get(key)?.times ?? 0);
    this.#coming.set(this.#errands, { key, wanted, asked, took, since: now, until });
    const get = 'page' in wanted ? { page: wanted.page } : { address: wanted.address };
    this.#parts.fetchers.send({ errand: this.#errands, get, from });
  }
}

function waitAfter(times: number, first: number, longest: number): number {
  return Math.min(longest, first * 2 ** times);
}
