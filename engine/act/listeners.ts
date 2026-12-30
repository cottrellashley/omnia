import type { Notice, Opened, Shown } from './notices.ts';

/**
 * Told of each notice in turn. It may take its time, and may give a promise. Until it is done it hears nothing more, and
 * then only the last of the pictures that were shown meanwhile.
 */
export type Hear = (notice: Notice) => unknown;

/** All who hear the engine, each at a pace of its own. */
export interface Listeners {
  tell(notice: Notice): void;
  /** Adds one, which hears at once what holds now. What this gives back takes it out again. */
  add(hear: Hear): () => void;
  /** Nobody hears anything any more. */
  end(): void;
}

interface Listener {
  readonly hear: Hear;
  /** What it has yet to hear, in its order. Only the last picture stands here, and none before it. */
  readonly waiting: Notice[];
  isHearing: boolean;
}

type Sort = 'opened' | 'happened' | 'shown' | 'found' | 'refused' | 'chip' | 'line' | 'broken';

/** No engine shows two pictures closer together than this, in milliseconds. What comes faster had waited at the port. */
const SOONEST = 5;
/** If the sound of the bell takes this long, in milliseconds, something else held the thread meanwhile. */
const HELD = 20;
/** In a page that is busy all the time the bell is rung only so often. */
const RINGS = 3;

export function makeListeners(): Listeners {
  const listeners = new Set<Listener>();
  /** The last notice of each sort. */
  const last: Partial<Record<Sort, Notice>> = {};
  /** How many pictures were told of so far. */
  let pictures = 0;
  let isServing = false;
  const bell = makeBell();
  return {
    tell(notice) {
      const sort = sortOf(notice);
      if (sort === 'shown') pictures += 1;
      if (!isNews(notice, last[sort])) return;
      last[sort] = notice;
      for (const listener of listeners) {
        const { waiting } = listener;
        const missed = waiting.findIndex((other) => 'view' in notice && 'view' in other);
        if (missed >= 0) waiting.push(inPlaceOf(waiting.splice(missed, 1)[0] as Shown, notice as Shown));
        else waiting.push(notice);
      }
      void serve();
    },
    add(hear) {
      const holds = [last.opened, last.happened, last.chip, last.line, last.shown ?? last.broken];
      const listener = { hear, waiting: holds.filter((notice) => notice !== undefined), isHearing: false };
      listeners.add(listener);
      void serve();
      return () => leave(listener);
    },
    end() {
      for (const listener of listeners) leave(listener);
      bell.end();
    },
  };

  function leave(listener: Listener): void {
    listeners.delete(listener);
    listener.waiting.length = 0;
  }

  /** Lets one listener after another hear the next notice, until nobody who is free has any waiting. */
  async function serve(): Promise<void> {
    if (isServing) return;
    isServing = true;
    for (let next = nextFree(); next; next = nextFree()) {
      // Whoever heard the last one may have held the page with it.
      await whenAllIsIn();
      void tellNext(next);
    }
    isServing = false;
  }

  function nextFree(): Listener | undefined {
    return [...listeners].find(({ waiting, isHearing }) => waiting.length > 0 && !isHearing);
  }

  async function tellNext(listener: Listener): Promise<void> {
    const notice = listener.waiting.shift();
    if (!notice) return;
    // It goes to the end of the line, so that one that is slow in the page itself keeps nobody waiting for good.
    listeners.delete(listener);
    listeners.add(listener);
    listener.isHearing = true;
    try {
      await listener.hear(notice);
    } catch (error) {
      reportError(error);
    }
    listener.isHearing = false;
    void serve();
  }

  /**
   * Waits until what stands at the port has come in. While something holds the thread of the page, one notice after
   * another gathers there, and the oldest comes in first.
   */
  async function whenAllIsIn(): Promise<void> {
    for (let rings = 0; rings < RINGS; ) {
      const [since, before] = [performance.now(), pictures];
      // Twice, because a browser is free to look at the bell before it looks at the port.
      await bell.ring();
      await bell.ring();
      const took = performance.now() - since;
      const hadWaited = pictures - before > took / SOONEST;
      if (!hadWaited && took < HELD) return;
      // What had waited comes to an end by itself. A busy page may not.
      if (!hadWaited) rings += 1;
    }
  }
}

/** A picture for a listener that never hears of the one before it. Whatever that one was the first to show is named too. */
function inPlaceOf(missed: Shown, shown: Shown): Shown {
  if (!missed.done.length) return shown;
  const redirected = shown.redirected ?? missed.redirected;
  return { ...shown, ...(redirected && { redirected }), done: [...missed.done, ...shown.done] };
}

function sortOf(notice: Notice): Sort {
  if ('opened' in notice) return 'opened';
  if ('happened' in notice) return 'happened';
  if ('view' in notice) return 'shown';
  if ('found' in notice) return 'found';
  if ('refused' in notice) return 'refused';
  if ('line' in notice) return 'line';
  return 'chip' in notice ? 'chip' : 'broken';
}

/** Whether a notice says anything that the last one of its sort did not. An engine that starts anew repeats some. */
function isNews(notice: Notice, last: Notice | undefined): boolean {
  if (last === undefined || 'refused' in notice || 'found' in notice) return true;
  if ('view' in notice) return notice.picture >= (last as Shown).picture;
  if ('opened' in notice) return notice.opened.name !== (last as Opened).opened.name;
  return JSON.stringify(notice) !== JSON.stringify(last);
}

/** A bell that is heard only after all that stands in the line of the thread before it. */
function makeBell(): { ring(): Promise<void>; end(): void } {
  const { port1, port2 } = new MessageChannel();
  const rung: (() => void)[] = [];
  port1.onmessage = () => rung.shift()?.();
  return {
    ring() {
      return new Promise((heard) => {
        rung.push(heard);
        port2.postMessage(undefined);
      });
    },
    end: () => port1.close(),
  };
}
