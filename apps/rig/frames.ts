import type { Thread } from '../../engine/run/threads.ts';
import type { Rhythm } from './pictures.ts';

/*
 * Some things that the rig measures are pages of their own. The rig opens each in a frame over its whole stage, says in
 * the address what it wants, and waits for the one thing that the page tells.
 */

/** What the rig asks of a page in a frame. */
export interface AskedOfPage {
  readonly thread: Thread;
  readonly isTiny: boolean;
  readonly rhythm: Rhythm;
}

/** A page in a frame comes from the host when its turn comes, and only the newest version is there. */
const NEWER =
  'A newer version of this page was published while this one ran. This part would come from the newer one, so no number is given.';

/** The commit that a page was built from. */
export function engineOf(page: Document | null): string {
  return page?.querySelector<HTMLMetaElement>('meta[name=engine]')?.content ?? 'not a published one';
}

/** Opens a page of ours in a frame, and gives back what it tells. The frame is gone after that. */
export async function framed<Told>(
  stage: HTMLElement,
  page: string,
  { thread, isTiny, rhythm }: AskedOfPage,
  patience: number,
): Promise<Told> {
  const { refresh, every, soonest } = rhythm;
  const asked = new URLSearchParams({ thread, refresh: String(refresh), every: String(every) });
  if (soonest !== undefined) asked.set('soonest', String(soonest));
  if (isTiny) asked.set('size', 'tiny');
  const frame = document.createElement('iframe');
  frame.src = `${page}?${asked}`;
  const listening = new AbortController();
  try {
    return await within(
      patience,
      new Promise<Told>((answer, fail) => {
        const listen = ({ source, data }: MessageEvent<Told | { failed: string }>) => {
          if (source !== frame.contentWindow) return;
          if (engineOf(frame.contentDocument) !== engineOf(document)) fail(new Error(NEWER));
          else if (typeof data === 'object' && data !== null && 'failed' in data)
            fail(new Error(data.failed));
          else answer(data as Told);
        };
        addEventListener('message', listen, listening);
        stage.replaceChildren(frame);
      }),
    );
  } finally {
    listening.abort();
    frame.remove();
  }
}

/** Reads, in the page, what the rig asked of it. */
export function askedOf(search: string): AskedOfPage {
  const asked = new URLSearchParams(search);
  const soonest = asked.get('soonest');
  return {
    thread: asked.get('thread') === 'page' ? 'page' : 'worker',
    isTiny: asked.get('size') === 'tiny',
    rhythm: {
      refresh: Number(asked.get('refresh') ?? 1000 / 60),
      every: Number(asked.get('every') ?? 1),
      ...(soonest !== null && { soonest: Number(soonest) }),
    },
  };
}

/** Tells the rig the one thing that it waits for, or why there is none. */
export function tellRig(told: object | { readonly failed: string }): void {
  parent.postMessage(told, location.origin);
}

/** Waits for something, and gives up on it when it takes too long. */
export function within<Value>(ms: number, promise: Promise<Value>): Promise<Value> {
  return new Promise((answer, fail) => {
    const late = setTimeout(() => fail(new Error(`It did not end within ${ms / 1000} s.`)), ms);
    promise.then(answer, fail).finally(() => clearTimeout(late));
  });
}
