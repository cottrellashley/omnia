import { visitLink } from '../../contract/link.ts';
import { requestedTracking, type Shown } from '../../engine/act/notices.ts';

/*
 * The site is published anew many times a day. A page that stands open keeps the world that it was opened with, and the
 * host no longer has all the pages of that one. Then the picture stays coarse wherever somebody goes with it. So such a
 * page opens the new one in its own place.
 */

/** A picture that has stood coarse for so long, in milliseconds, may wait for what the site no longer has. */
const COARSE = 4_000;
/** While pictures stay coarse, the site is asked again no sooner than after so many milliseconds. */
const APART = 30_000;
/** What says of a page which one it is: the commit that it was built from, and the revisions of its worlds. */
const MARKS = ['engine', 'worlds'];
/** Under this name the browser keeps which page this tab was opened anew for. */
const TAKEN = 'omnia.taken';

/**
 * Asks the site for its page of now when somebody comes back to this one, and when a picture stands that does not get
 * whole. `openAnew` is called where the site has another one. It never is while the view moves, while time runs, or while
 * somebody writes something.
 *
 * What comes back wants to hear of each picture.
 */
export function openNewer(openAnew: () => void, hasNewer = siteHasNewer): (shown: Shown) => void {
  let last: Shown | undefined;
  let next = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  /** What stands in the picture, or nothing while something moves there. Before the first picture nothing can move. */
  const standing = () => {
    if (!last) return '';
    return last.settled === 'on its way' || last.settled === 'time runs'
      ? undefined
      : `${visitLink(last.view, last.intent)}&tracking=${requestedTracking(last.tracking) ?? ''}`;
  };
  const ask = async () => {
    const before = standing();
    if (document.hidden || isWriting() || before === undefined) return;
    next = performance.now() + APART;
    if ((await hasNewer()) && standing() === before && !isWriting()) openAnew();
  };
  const askLater = () => {
    waiting = setTimeout(ask, Math.max(COARSE, next - performance.now()));
  };
  document.addEventListener('visibilitychange', ask);
  askLater();
  return (shown) => {
    last = shown;
    clearTimeout(waiting);
    if (shown.settled === 'still coarse' || shown.settled === 'not here yet') askLater();
  };
}

function isWriting(): boolean {
  return document.activeElement?.matches('input, textarea') ?? false;
}

/**
 * Whether the site gives another page by now than this one. Where the tab was opened anew for that page already and still
 * has this one, some host in between is behind, and it would only be opened anew for ever.
 */
async function siteHasNewer(): Promise<boolean> {
  const own = marksOf(document);
  // A page that no build has made says nothing of itself.
  if (own === '') return false;
  try {
    const answer = await fetch(location.pathname, { cache: 'no-store' });
    if (!answer.ok) return false;
    const now = marksOf(new DOMParser().parseFromString(await answer.text(), 'text/html'));
    if (now === '' || now === own || sessionStorage.getItem(TAKEN) === now) return false;
    sessionStorage.setItem(TAKEN, now);
    return true;
  } catch {
    // Without a line, or without room to remember anything, the page stays as it is.
    return false;
  }
}

function marksOf(page: Document): string {
  return MARKS.flatMap((mark) => {
    return page.querySelector<HTMLMetaElement>(`meta[name=${mark}]`)?.content ?? [];
  }).join(' ');
}
