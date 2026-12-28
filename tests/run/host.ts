import { unpacked } from '../../contract/page-file.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import type { Shelf } from '../../cook/shelf.ts';
import { type CookedPage, cookedForm } from '../../engine/load/fetcher/cooked.ts';
import type { Opened } from '../../engine/load/fetcher/fetcher.ts';
import { type Errand, type Failure, type Fetchers, keyOf, type Told } from '../../engine/load/fetching.ts';
import { fileOf } from '../cook/cooked.ts';
import { HomeLine } from '../home-line.ts';

/** How long a page takes to unpack, in ms, and what a host sends that has no such page. */
const [UNPACKING, NOT_THERE] = [5, 300];

/** A page as a fetcher tells of it, and how many bytes come over the line for it. */
interface PageAtHost extends Opened<CookedPage> {
  readonly name: PageName;
  readonly file: number;
}

/** Everything that a cook has left, taken apart by the form that the fetchers use, by the key of the loader. */
export async function pagesOn(shelf: Shelf): Promise<ReadonlyMap<string, PageAtHost>> {
  const pages = shelf.names().map(async (name): Promise<[string, PageAtHost]> => {
    const file = fileOf(shelf, name);
    const address = await addressIn(file);
    const opened = await (address ? cookedForm.directory(file, address) : cookedForm.content(file, name));
    return [address ? keyOf({ address }) : name, { ...opened, name, file: file.length }];
  });
  return new Map(await Promise.all(pages));
}

/** The address at the head of a page of the directory. One of content has none. */
async function addressIn(file: Uint8Array<ArrayBuffer>): Promise<PageAddress | undefined> {
  const { value: page = new Uint8Array() } = await unpacked(file);
  const size = new DataView(page.buffer).getUint32(0, true);
  return JSON.parse(new TextDecoder().decode(page.subarray(4, 4 + size))).address;
}

/** What was asked of the host over the line. */
export interface AskedOfHost {
  readonly key: string;
  readonly at: number;
  /** How many answers in a row had to come before it could be asked for. */
  readonly after: number;
}

/**
 * A host and the fetchers that ask it, over an imitated line, by steps of 1 ms. The fetchers keep what they had, so they
 * can serve one engine after another.
 */
export class Host {
  now = 0;
  /** While the line is cut, every request fails at once. While it is silent nothing comes, and nobody says so. */
  line: 'sound' | 'cut' | 'silent' = 'sound';
  /** What goes wrong with an answer, if anything does. */
  faultOf: (key: string) => Failure | undefined = () => undefined;
  /** By how many ms an answer is late. */
  lateOf: (key: string) => number = () => 0;
  /** How many answers did not come, or came late or not as they have to be. */
  wentWrong = 0;
  readonly asked: AskedOfHost[] = [];
  readonly #pages: ReadonlyMap<string, PageAtHost>;
  readonly #homeLine: HomeLine<Errand>;
  readonly #kept = new Set<string>();
  #hear: (news: readonly Told<CookedPage>[]) => void = () => {};
  #news: { readonly at: number; readonly told: Told<CookedPage> }[] = [];
  /** The most answers in a row that lie behind anything that is here. */
  #after = 0;
  readonly #afterOf = new Map<number, number>();

  constructor(pages: ReadonlyMap<string, PageAtHost>, [megabits, roundTrip] = [30, 60]) {
    this.#pages = pages;
    this.#homeLine = new HomeLine(megabits, roundTrip);
  }

  /** The fetchers, for an engine that starts. Whatever the one before asked for goes unheard. */
  fetchersFor(hear: (news: readonly Told<CookedPage>[]) => void): Fetchers {
    this.#hear = hear;
    this.#news = [];
    const calledBack = new Set<number>();
    const say = (told: Told<CookedPage>, after: number) => {
      if (this.#hear === hear && !calledBack.has(told.errand))
        this.#news.push({ at: this.now + after, told });
    };
    this.#say = say;
    return {
      send: (errand) => {
        const key = keyOfErrand(errand);
        const page = this.#pages.get(key);
        if (page && this.#kept.has(key) && errand.from !== 'host') {
          say({ errand: errand.errand, here: this.now, cameOverLine: false }, 1);
          this.#unpack(errand, page);
        } else if (errand.from === 'kept') {
          say({ errand: errand.errand, failed: 'not kept', why: 'It is not kept.' }, 1);
        } else if (this.line === 'cut') {
          this.wentWrong += 1;
          say({ errand: errand.errand, failed: 'no answer', why: 'The line is cut.' }, 1);
        } else {
          this.asked.push({ key, at: this.now, after: this.#after });
          this.#afterOf.set(errand.errand, this.#after + 1);
          this.#homeLine.ask(errand, page?.file ?? NOT_THERE);
        }
      },
      callBack: (errand) => calledBack.add(errand),
    };
  }

  #say: (told: Told<CookedPage>, after: number) => void = () => {};

  /** The bytes that were asked for over the line and have not come. */
  get underWay(): number {
    return this.#homeLine.underWay;
  }

  step(): void {
    this.now += 1;
    if (this.line !== 'silent') for (const errand of this.#homeLine.step()) this.#bring(errand);
    else if (this.#homeLine.underWay > 0) this.wentWrong += 1;
    const due = this.#news.filter(({ at }) => at <= this.now);
    if (due.length === 0) return;
    this.#news = this.#news.filter(({ at }) => at > this.now);
    for (const { told } of due) {
      if (!('here' in told)) this.#after = Math.max(this.#after, this.#afterOf.get(told.errand) ?? 0);
    }
    this.#hear(due.map(({ told }) => told));
  }

  #bring(errand: Errand): void {
    const key = keyOfErrand(errand);
    const [late, fault] = [this.lateOf(key), this.faultOf(key)];
    if (this.line === 'cut' || late > 0 || fault) this.wentWrong += 1;
    if (this.line === 'cut') {
      this.#say({ errand: errand.errand, failed: 'no answer', why: 'The line was cut.' }, 0);
      return;
    }
    this.#say({ errand: errand.errand, here: this.now + late, cameOverLine: true }, late);
    const page = this.#pages.get(key);
    if (fault) this.#say({ errand: errand.errand, failed: fault, why: `It is ${fault}.` }, late + UNPACKING);
    else if (page) this.#unpack(errand, page, late);
    else this.#say({ errand: errand.errand, failed: 'not there', why: 'Nothing lies there.' }, late);
  }

  #unpack(errand: Errand, { unpacked, bytes }: PageAtHost, late = 0): void {
    this.#kept.add(keyOfErrand(errand));
    this.#say({ errand: errand.errand, unpacked, bytes }, late + UNPACKING);
  }
}

function keyOfErrand({ get }: Errand): string {
  return 'page' in get ? get.page : keyOf(get);
}
