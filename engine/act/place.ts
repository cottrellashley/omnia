import type { Size } from './threads.ts';

/** The place in a page that a picture fills. */
export interface Place {
  /** The size of the picture in the pixels of the screen. While the place is hidden, it is the last one that was seen. */
  readonly size: Size;
  /** Puts a fresh canvas where the old one was. One that was handed over to a worker cannot be handed over again. */
  freshCanvas(): HTMLCanvasElement;
  /** Takes the canvas out of the page. */
  end(): void;
}

/** Fills a place with a canvas, and tells of each change of its size. */
export function fillPlace(place: HTMLElement, tell: (size: Size) => void): Place {
  let canvas = makeCanvas();
  // Whatever else the page puts there lies over the picture.
  place.prepend(canvas);
  const { width, height } = canvas.getBoundingClientRect();
  let size = sizeOf(width * devicePixelRatio, height * devicePixelRatio) ?? { across: 1, down: 1 };
  const observer = new ResizeObserver((entries) => {
    const seen = entries.flatMap((entry) => sizeIn(entry) ?? []).at(-1);
    if (!seen || (seen.across === size.across && seen.down === size.down)) return;
    size = seen;
    tell(size);
  });
  watch(observer, canvas);
  return {
    get size() {
      return size;
    },
    freshCanvas() {
      const fresh = makeCanvas();
      [fresh.width, fresh.height] = [size.across, size.down];
      canvas.replaceWith(fresh);
      observer.disconnect();
      canvas = fresh;
      watch(observer, canvas);
      return canvas;
    },
    end() {
      observer.disconnect();
      canvas.remove();
    },
  };
}

function makeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
  return canvas;
}

/** Safari cannot tell the size in pixels of the screen, so there it is worked out. */
function watch(observer: ResizeObserver, canvas: HTMLCanvasElement): void {
  try {
    observer.observe(canvas, { box: 'device-pixel-content-box' });
  } catch {
    observer.observe(canvas);
  }
}

function sizeIn({ devicePixelContentBoxSize, contentRect }: ResizeObserverEntry): Size | undefined {
  const [pixels] = devicePixelContentBoxSize ?? [];
  if (pixels) return sizeOf(pixels.inlineSize, pixels.blockSize);
  return sizeOf(contentRect.width * devicePixelRatio, contentRect.height * devicePixelRatio);
}

/** A size in whole pixels. While the place is hidden there is none. */
function sizeOf(width: number, height: number): Size | undefined {
  const [across, down] = [Math.round(width), Math.round(height)];
  return across > 0 && down > 0 ? { across, down } : undefined;
}
