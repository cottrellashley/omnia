/** A page that has stood for less than this, in milliseconds, and loses the chip once more would only lose it again. */
const WORTH_ANOTHER = 10_000;

/**
 * Loads the page again where nothing on it can draw any more. The address holds the view, so it opens where it was. The
 * browser takes the chip away after a breakdown or a long sleep, and what was on it is gone. It may also keep a page that
 * was left, and bring it back with its engine ended.
 */
export function loadAgain(canvas: HTMLElement, say: (what: string) => void): void {
  addEventListener('pageshow', ({ persisted }) => {
    if (persisted) location.reload();
  });
  canvas.addEventListener('webglcontextlost', () => {
    if (performance.now() >= WORTH_ANOTHER) location.reload();
    else say('The graphics chip of this computer has stopped drawing. Load the page again.');
  });
}
