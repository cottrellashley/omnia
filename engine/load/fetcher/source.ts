import type { PageName } from '../../../contract/pages.ts';
import type { Failure } from '../fetching.ts';

/** A page as it is kept, still packed. */
export interface Fetched {
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** When its last byte came, in ms since 1970. */
  readonly here: number;
  /** Whether it came over the line. */
  readonly cameOverLine: boolean;
}

export interface How {
  /** Whether the copy that the browser keeps is passed over. */
  readonly isAnew: boolean;
  /** Whether it is a page of the directory. The name of such a page says what it speaks of, and not what it holds. */
  readonly isOfDirectory: boolean;
  /** Told when nobody wants the page any more. */
  readonly signal: AbortSignal;
}

/** Where pages come from. They are files today and may lie in packs later, and nobody else has to know which. */
export interface Source {
  get(name: PageName, how: How): Promise<Fetched>;
}

/** A page did not come, or is not what it has to be. */
export class PageFailed extends Error {
  readonly failure: Failure;

  constructor(failure: Failure, why: string) {
    super(why);
    this.failure = failure;
  }
}

/** The page is not at the host. With any other answer that is no page, the host may only be busy. */
const NOT_THERE = [404, 410];

/**
 * Pages that lie as files under one address, each by its name. Behind the question mark of that address stands the
 * revision of the world, and it goes along with each page of the directory. The name of such a page stays the same when
 * the world is cooked anew. So without it a browser would answer with the page that it has kept of an older one (D-0197).
 */
export function filesUnder(base: string): Source {
  const { search: revision } = new URL(base);
  const records = new Map<string, PerformanceResourceTiming>();
  /** The browser's own record of a request. It keeps 250, so all are taken out each time and wait here for their page. */
  const recordOf = (address: string): PerformanceResourceTiming | undefined => {
    for (const record of performance.getEntriesByType('resource')) {
      records.set(record.name, record as PerformanceResourceTiming);
    }
    performance.clearResourceTimings();
    const record = records.get(address);
    records.delete(address);
    return record;
  };
  return {
    async get(name, { isAnew, isOfDirectory, signal }) {
      const address = new URL(isOfDirectory ? `${name}${revision}` : name, base).href;
      const ask = async (cache: RequestCache) => {
        const answer = await fetch(address, { cache, signal });
        const bytes = new Uint8Array(await answer.arrayBuffer());
        const record = recordOf(address);
        return {
          answer,
          bytes,
          here: performance.timeOrigin + (record?.responseEnd || performance.now()),
          // Without a record of its size nobody can tell, as with another host that does not allow it.
          cameOverLine: (record?.transferSize ?? 0) > 0,
        };
      };
      try {
        // A page never changes while its address stays, so whatever page the browser still has is right.
        let { answer, ...fetched } = await ask(isAnew ? 'reload' : 'force-cache');
        // It also keeps the word that there is no page, for as long as it may keep one. The host may have the page by
        // now, so that word counts only when it comes from the host itself.
        if (!answer.ok && !fetched.cameOverLine && !isAnew) ({ answer, ...fetched } = await ask('reload'));
        if (!answer.ok) {
          const failure = NOT_THERE.includes(answer.status) ? 'not there' : 'no answer';
          throw new PageFailed(failure, `The host answered ${answer.status} to ${address}.`);
        }
        return fetched;
      } catch (error) {
        recordOf(address);
        if (error instanceof PageFailed) throw error;
        throw new PageFailed('no answer', `No answer came from ${address}: ${error}`);
      }
    },
  };
}
