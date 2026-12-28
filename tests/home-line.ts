/** What the host sends at first before anything is confirmed: ten packets. */
const FIRST_WINDOW = 14_600;

/** The share of a line that is left for answers, after the heads of the packets. */
const FOR_ANSWERS = 0.95;

/** The bytes that an answer has on top of its page. */
const HEAD = 200;

/** How long nothing is sent, on top of a round trip, before the host trusts the line less. In ms. */
const REST = 200;

/**
 * The line into a home, with one connection over it, imitated in steps of 1 ms.
 *
 * What is asked for reaches the host after half a round trip. The host answers at once and in the order asked, and what
 * it sends takes half a round trip as well. It sends no faster than the line, and never has more under way than its
 * window. That starts small, doubles in each round trip in which it holds the host back, and halves while the line
 * rests. No packet is lost.
 */
export class HomeLine<Page> {
  /** The bytes of all pages that were asked for and are not here. */
  underWay = 0;
  #speed = 0;
  #roundTrip = 0;
  #now = 0;
  #window = FIRST_WINDOW;
  #heldBackAt = Number.NEGATIVE_INFINITY;
  #sentAt = 0;
  readonly #asked: { page: Page; bytes: number; left: number; from: number }[] = [];
  readonly #unconfirmed: { bytes: number; until: number }[] = [];
  readonly #coming: { page: Page; bytes: number; at: number }[] = [];

  constructor(megabitsPerSecond: number, roundTripMs: number) {
    this.become(megabitsPerSecond, roundTripMs);
  }

  /** The most bytes of answers that come in 1 ms. */
  get speed(): number {
    return this.#speed;
  }

  get roundTrip(): number {
    return this.#roundTrip;
  }

  /** Changes the line, as when a visitor goes from one network to another. What is on its way still comes as it was sent. */
  become(megabitsPerSecond: number, roundTripMs: number): void {
    this.#speed = Math.floor((megabitsPerSecond * 1e6 * FOR_ANSWERS) / 8 / 1000);
    this.#roundTrip = roundTripMs;
  }

  ask(page: Page, bytes: number): void {
    this.underWay += bytes;
    this.#asked.push({ page, bytes, left: bytes + HEAD, from: this.#now + this.#roundTrip / 2 });
  }

  /** Goes on by 1 ms, and gives the pages that are whole by then. */
  step(): Page[] {
    this.#now += 1;
    this.#confirm();
    this.#send();
    const here = this.#coming.filter(({ at }) => at <= this.#now);
    this.#coming.splice(0, here.length);
    for (const { bytes } of here) this.underWay -= bytes;
    return here.map(({ page }) => page);
  }

  #confirm(): void {
    while (this.#unconfirmed[0] && this.#unconfirmed[0].until <= this.#now) {
      const confirmed = this.#unconfirmed.shift()?.bytes ?? 0;
      if (this.#now - this.#heldBackAt <= this.#roundTrip) this.#window += confirmed;
    }
    const isResting = this.#unconfirmed.length === 0 && this.#now - this.#sentAt > this.#roundTrip + REST;
    if (!isResting) return;
    this.#window = Math.max(FIRST_WINDOW, this.#window / 2);
    this.#sentAt = this.#now;
  }

  #send(): void {
    const open = this.#unconfirmed.reduce((sum, { bytes }) => sum + bytes, 0);
    const most = Math.min(this.#speed, this.#window - open);
    let sent = 0;
    while (this.#asked[0] && this.#asked[0].from <= this.#now) {
      const [answer] = this.#asked;
      const some = Math.min(answer.left, most - sent);
      answer.left -= some;
      sent += some;
      if (answer.left > 0) {
        if (most < this.#speed) this.#heldBackAt = this.#now;
        break;
      }
      this.#coming.push({ page: answer.page, bytes: answer.bytes, at: this.#now + this.#roundTrip / 2 });
      this.#asked.shift();
    }
    if (sent === 0) return;
    this.#unconfirmed.push({ bytes: sent, until: this.#now + this.#roundTrip });
    this.#sentAt = this.#now;
  }
}
