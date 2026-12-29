/*
 * What a person does, done in the page itself. Each function goes over to the browser as text, so it uses nothing from
 * outside itself but the `ridden` that `listenInPage` leaves there.
 */

/** What `listenInPage` leaves in the page. */
type Ridden = { last(): { width: number; at: number; settled: string } | undefined; take(): unknown };

export interface Zoom {
  /** The width to end at, in metres. */
  readonly to: number;
  /** How many times the width doubles or halves in a second. */
  readonly aSecond: number;
  /** How far one pixel of the wheel goes, as a power of e. The page says it in `apps/omnia/hand.ts`. */
  readonly aPixel: number;
}

/**
 * Turns the wheel steadily, a little at each refresh, until the view is that wide. Gives back when it began.
 *
 * The page zooms at what the pointer is on. A browser gives a wheel its place in whole pixels, and the middle of a picture may
 * lie between two. From far out that would end many kilometres beside it, so the ride says its place as it is.
 */
export async function zoomInPage({ to, aSecond, aPixel }: Zoom): Promise<number> {
  const { ridden } = globalThis as unknown as { ridden: Ridden };
  const place = document.getElementById('place');
  const from = ridden.last()?.width;
  if (!place || from === undefined) throw new Error('There is no picture to zoom.');
  const way = Math.sign(Math.log2(to / from));
  const { left, top, width, height } = place.getBoundingClientRect();
  const middle = { clientX: left + width / 2, clientY: top + height / 2 };
  const longest = 2000 + (1500 * Math.abs(Math.log2(to / from))) / aSecond;
  const began = performance.now();
  await new Promise<void>((done) => {
    let last = began;
    const turn = () => {
      const now = performance.now();
      const left = way * Math.log2(to / (ridden.last()?.width ?? to));
      if (left <= 0 || now - began > longest) return done();
      const deltaY = (way * aSecond * Math.min(100, now - last) * Math.LN2) / 1000 / aPixel;
      last = now;
      const wheel = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
      for (const [name, value] of Object.entries(middle)) Object.defineProperty(wheel, name, { value });
      place.dispatchEvent(wheel);
      requestAnimationFrame(turn);
      return undefined;
    };
    requestAnimationFrame(turn);
  });
  return began;
}

/** How far the view lies beside what it is about, in the words of its link. It is empty where the two are the same. */
export function besideInPage(): string {
  return new URLSearchParams(location.hash.slice(1)).get('away') ?? '';
}

/** Waits until the picture has been settled for a moment. Gives back whether it came to that in time. */
export async function restInPage(patience: number): Promise<boolean> {
  const { ridden } = globalThis as unknown as { ridden: Ridden };
  const began = performance.now();
  for (;;) {
    const last = ridden.last();
    if (last && (last.settled === 'yes' || last.settled === 'time runs')) {
      if (performance.now() - Math.max(last.at, began) > 150) return true;
    }
    if (performance.now() - began > patience) return false;
    await new Promise((again) => setTimeout(again, 10));
  }
}

/** Sets the field of a form and hands the form in. Gives back when. */
export function writeInPage([id, words]: readonly [id: string, words: string]): number {
  const field = document.getElementById(id) as HTMLInputElement | null;
  if (!field?.form) throw new Error(`The page has no field "${id}".`);
  field.value = words;
  const at = performance.now();
  field.form.requestSubmit();
  return at;
}

/** Sets how time runs, by the words of the page for it. */
export function paceInPage(words: string): number {
  const field = document.getElementById('paces') as HTMLSelectElement | null;
  const index = [...(field?.options ?? [])].findIndex(({ textContent }) => textContent === words);
  if (!field || index < 0) throw new Error(`The page offers no pace "${words}".`);
  field.selectedIndex = index;
  const at = performance.now();
  field.dispatchEvent(new Event('change', { bubbles: true }));
  return at;
}

/** Writes some words of the link of the view anew, as somebody does who opens another link. Gives back when. */
export function linkInPage(changed: Readonly<Record<string, string>>): number {
  const words = new URLSearchParams(location.hash.slice(1));
  for (const [name, word] of Object.entries(changed)) words.set(name, word);
  const at = performance.now();
  location.hash = words.toString();
  return at;
}
