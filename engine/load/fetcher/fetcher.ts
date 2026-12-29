import { nameAt, type PageAddress, type PageName } from '../../../contract/pages.ts';
import type { Errand, Fetchers, Told } from '../fetching.ts';
import type { Kept } from './kept.ts';
import { PageFailed, type Source } from './source.ts';

/** A page that was taken apart. */
export interface Opened<Unpacked> {
  readonly unpacked: Unpacked;
  readonly bytes: number;
  /** What of it is handed to the thread of the engine, and not copied. */
  readonly given: Transferable[];
}

/**
 * How pages are written. The cook writes them, and this takes them apart. It throws where a page is not what it has to
 * be.
 */
export interface Form<Unpacked> {
  /** Takes a page of content apart, and holds it against its name. A page is named by what it holds before it is packed. */
  content(bytes: Uint8Array<ArrayBuffer>, name: PageName): Promise<Opened<Unpacked>>;
  /** Takes a page of the directory apart. It throws where that is not the page of this address, or not all of it. */
  directory(bytes: Uint8Array<ArrayBuffer>, address: PageAddress): Promise<Opened<Unpacked>>;
}

export interface FetcherParts<Unpacked> {
  readonly source: Source;
  readonly form: Form<Unpacked>;
  /** Where it keeps the pages that it has fetched. */
  readonly kept: Kept;
  readonly tell: (told: Told<Unpacked>, given: Transferable[]) => void;
}

/** Fetches pages, checks them and unpacks them, in the thread that it is called in. */
export function makeFetcher<Unpacked>({ source, form, kept, tell }: FetcherParts<Unpacked>): Fetchers {
  const underWay = new Map<number, AbortController>();
  return {
    send(errand) {
      const giveUp = new AbortController();
      underWay.set(errand.errand, giveUp);
      void run(errand, giveUp.signal);
    },
    callBack(errand) {
      underWay.get(errand)?.abort();
      underWay.delete(errand);
    },
  };

  async function run({ errand, get, from }: Errand, signal: AbortSignal): Promise<void> {
    try {
      const name = 'page' in get ? get.page : await nameAt(get.address);
      let bytes = from === 'host' ? undefined : kept.get(name);
      if (bytes) tellOf({ errand, here: performance.timeOrigin + performance.now(), cameOverLine: false });
      else {
        if (from === 'kept') throw new PageFailed('not kept', `The page ${name} is not kept here.`);
        const { here, cameOverLine, ...fetched } = await source.get(name, {
          isAnew: from === 'host',
          isOfDirectory: 'address' in get,
          signal,
        });
        tellOf({ errand, here, cameOverLine });
        bytes = fetched.bytes;
      }
      const { unpacked, bytes: large, given } = await opened(get, bytes);
      kept.keep(name, bytes);
      tellOf({ errand, unpacked, bytes: large }, given);
    } catch (error) {
      const { failure, message } =
        error instanceof PageFailed ? error : new PageFailed('wrong', `A page cannot be read: ${error}`);
      tellOf({ errand, failed: failure, why: message });
    } finally {
      underWay.delete(errand);
    }
  }

  function opened(get: Errand['get'], bytes: Uint8Array<ArrayBuffer>): Promise<Opened<Unpacked>> {
    return 'page' in get ? form.content(bytes, get.page) : form.directory(bytes, get.address);
  }

  /** Tells of an errand, unless it was called back. */
  function tellOf(told: Told<Unpacked>, given: Transferable[] = []): void {
    if (underWay.has(told.errand)) tell(told, given);
  }
}
