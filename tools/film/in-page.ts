/*
 * What a film does in the page itself. Each function goes over to the browser as text, so it uses nothing from outside
 * itself. The page and the engine know nothing of it, so it works on the public pages as well as on our own.
 */

/** What the engine tells the page of each picture, as far as a film needs it. */
interface Heard {
  readonly picture: number;
  readonly settled: string;
  readonly view: {
    readonly chosen: string;
    readonly width: number;
    readonly date: { readonly day: number; readonly nanoseconds: number };
  };
}

/** One view to draw. */
export interface Shot {
  /** What it is called in a table and under its picture. */
  readonly label: string;
  /** The words of the link that differ from those of the view before. */
  readonly words: Readonly<Record<string, string>>;
}

/** One picture of a film. */
export interface Drawn {
  readonly label: string;
  /** How wide its view is, in metres. */
  readonly width: number;
  /** While time runs, how many seconds it has run. */
  readonly at?: number;
  /** Its mean light, in steps of 255. */
  readonly light: number;
  /** How far it is from the picture before it, or nothing for the first one. See `stepBetween`. */
  readonly step: number | undefined;
  /** Whether it came to rest in time, as fine as it gets. */
  readonly isSettled: boolean;
  /** How many milliseconds that took. */
  readonly took: number;
  /** The picture as a file in JPEG, as the address of its data. While time runs only one a second is kept. */
  readonly picture: string | undefined;
}

/** What `filmInPage` leaves in the page. */
export interface Filmed {
  readonly drawn: Drawn[];
  isOver: boolean;
}

/** What a film is made of. */
export interface Asked {
  readonly shots: readonly Shot[];
  /** How many seconds time runs by itself over the last of the shots, and whether it runs back. */
  readonly runs: number;
  readonly isBack: boolean;
  /** Where the screen waits for the film: how many pictures a second it shows, and by which line it hears that. */
  readonly held?: { readonly aSecond: number; readonly line: string } | undefined;
  /** How large a picture is kept, in pixels. */
  readonly kept: readonly [across: number, down: number];
  /** How long to wait for one picture, in milliseconds. */
  readonly patience: number;
}

/** Runs in the page before anything of ours does, and keeps what the engine told last in `omniaHeard`. */
export function hearInPage(): void {
  const own = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage');
  if (!own?.set) throw new Error('This browser has no ports that can be listened at.');
  const { set } = own;
  Object.defineProperty(MessagePort.prototype, 'onmessage', {
    ...own,
    set(this: MessagePort, hear: ((event: MessageEvent) => void) | null) {
      set.call(this, (event: MessageEvent) => {
        if (event.data?.view && event.data.settled) Object.assign(globalThis, { omniaHeard: event.data });
        hear?.call(this, event);
      });
    },
  });
}

/**
 * Opens one view after the other by its link, waits until each is as fine as it gets, and takes its picture. It goes on
 * by itself, and what it has so far can be read in `omniaFilmed`.
 *
 * A step says how far two pictures are apart once the zoom itself is taken out. The picture before is drawn again at the
 * width of this one, and both are brought down to 40 by 30 cells, so that a point of light counts for little. The step is
 * the mean over all cells and colours of how much they differ. Where the zoom moves nothing, as in a sky, the pictures are
 * held against each other as they are, and the smaller of the two counts.
 */
export function filmInPage({ shots, runs, isBack, held, kept: [across, down], patience }: Asked): void {
  const CELLS = [40, 30] as const;
  const [WIDE, TALL] = [4 * CELLS[0], 4 * CELLS[1]];
  const filmed: Filmed = { drawn: [], isOver: false };
  Object.assign(globalThis, { omniaFilmed: filmed });
  const sheet = (width: number, height: number) => {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    if (!pen) throw new Error('This browser gives no canvas to draw on.');
    pen.imageSmoothingQuality = 'high';
    return { canvas, pen };
  };
  const [cells, kept] = [sheet(...CELLS), sheet(across, down)];
  const inCells = (canvas: HTMLCanvasElement): Uint8ClampedArray => {
    cells.pen.drawImage(canvas, 0, 0, ...CELLS);
    return cells.pen.getImageData(0, 0, ...CELLS).data;
  };
  const mean = (list: Uint8ClampedArray, of: (at: number) => number): number => {
    let sum = 0;
    for (let at = 0; at < list.length; at += 4) sum += of(at) + of(at + 1) + of(at + 2);
    return sum / ((3 * list.length) / 4);
  };
  const apart = (one: Uint8ClampedArray, other: Uint8ClampedArray): number => {
    return mean(one, (at) => Math.abs((one[at] ?? 0) - (other[at] ?? 0)));
  };
  const pause = (ms: number) => new Promise((again) => setTimeout(again, ms));
  const heard = () => (globalThis as unknown as { omniaHeard: Heard }).omniaHeard;
  const isFine = () => ['yes', 'time runs'].includes(heard().settled);
  /**
   * Whether the picture that stands is that of a link. Until its pages have come, the one before it stays, as wide as that
   * was. On an early date all there is may be smaller than the view of the link, and then the page shows no wider one.
   */
  const isOf = (link: URLSearchParams, before: number): boolean => {
    const { chosen, width, date } = heard().view;
    const wide = Number(link.get('width'));
    return (
      (Math.abs(width - wide) <= 1e-9 * wide || (width < wide && width !== before)) &&
      [chosen, null].includes(link.get('chosen')) &&
      [`${date.day},${date.nanoseconds}`, null].includes(link.get('date'))
    );
  };
  /**
   * Waits until the picture of a link has stood for a moment as fine as it gets, and gives back whether it came to that.
   * The picture before it is the `last`.
   */
  const settle = async (link: URLSearchParams, { picture: last, view }: Heard): Promise<boolean> => {
    const began = performance.now();
    let since: number | undefined;
    for (;;) {
      const now = performance.now();
      // A link that changes nothing brings no new picture.
      const isNew = heard().picture > last || now - began > 1000;
      since = isNew && isOf(link, view.width) && isFine() ? (since ?? now) : undefined;
      if (since !== undefined && now - since > 120) return true;
      if (now - began > patience) return false;
      await pause(8);
    }
  };
  let before: { readonly canvas: HTMLCanvasElement; readonly width: number } | undefined;
  /** Takes the picture that stands, and says how far it is from the one before it. */
  const take = (of: Pick<Drawn, 'label' | 'width' | 'at' | 'isSettled' | 'took'>, isKept: boolean): void => {
    const place = document.querySelector('canvas');
    if (!place) throw new Error('The page has no picture.');
    const now = sheet(WIDE, TALL);
    now.pen.drawImage(place, 0, 0, WIDE, TALL);
    const here = inCells(now.canvas);
    let step: number | undefined;
    if (before) {
      step = apart(here, inCells(before.canvas));
      const larger = before.width / of.width;
      if (larger !== 1) {
        const again = sheet(WIDE, TALL);
        again.pen.fillRect(0, 0, WIDE, TALL);
        const [wide, tall] = [WIDE * larger, TALL * larger];
        again.pen.drawImage(before.canvas, (WIDE - wide) / 2, (TALL - tall) / 2, wide, tall);
        step = Math.min(step, apart(here, inCells(again.canvas)));
      }
    }
    if (isKept) kept.pen.drawImage(place, 0, 0, across, down);
    const picture = isKept ? kept.canvas.toDataURL('image/jpeg', 0.88) : undefined;
    filmed.drawn.push({ ...of, light: mean(here, (at) => here[at] ?? 0), step, picture });
    before = { canvas: now.canvas, width: of.width };
  };
  const goThrough = async () => {
    // A link needs all its words. The page writes them itself once its first view has come to rest.
    const opened = performance.now();
    while (!location.hash.includes('width=')) {
      if (performance.now() - opened > patience) throw new Error('The page wrote no link of its first view.');
      await pause(50);
    }
    for (const { label, words } of shots) {
      const began = performance.now();
      const link = new URLSearchParams(location.hash.slice(1));
      for (const [name, word] of Object.entries(words)) link.set(name, word);
      const last = heard();
      location.hash = link.toString();
      const isSettled = await settle(link, last);
      const took = Math.round(performance.now() - began);
      take({ label, width: heard().view.width, isSettled, took }, true);
    }
  };
  /** Gives a tenth of a second at a time on a screen that waits, and waits itself until its pictures are drawn. */
  const tenths = ({ aSecond, line }: NonNullable<Asked['held']>) => {
    const screen = new BroadcastChannel(line);
    const pictures = Math.max(1, Math.round(aSecond / 10));
    return async () => {
      for (let one = 0; one < pictures; one++) {
        const isDrawn = new Promise((drawn) => screen.addEventListener('message', drawn, { once: true }));
        screen.postMessage(100 / pictures);
        await isDrawn;
        // What the engine has asked for meanwhile comes in. That takes no time of the film.
        await pause(20);
      }
      // The page shows a picture of its worker at its own next one.
      for (const _ of [1, 2]) await new Promise(requestAnimationFrame);
    };
  };
  /** Lets time run by itself, and looks at the picture ten times a second. */
  const letRun = async () => {
    const { width } = heard().view;
    const wordsOf = (id: string) => document.getElementById(id)?.textContent ?? '';
    const aTenth = held && tenths(held);
    await aTenth?.();
    document.getElementById(isBack ? 'back' : 'pause')?.click();
    const began = performance.now();
    for (let looks = 0, second = -1; second < runs; looks++) {
      if (!aTenth) await pause(Math.max(0, began + 100 * looks - performance.now()));
      else if (looks > 0) await aTenth();
      const at = aTenth ? looks / 10 : (performance.now() - began) / 1000;
      const label = `${wordsOf('moment')}, ${wordsOf('speed')}`;
      take({ label, width, at, isSettled: isFine(), took: 0 }, Math.floor(at) > second);
      second = Math.floor(at);
    }
  };
  const film = async () => {
    await goThrough();
    if (runs > 0) await letRun();
  };
  film().then(
    () => {
      filmed.isOver = true;
    },
    (fault) => {
      filmed.isOver = true;
      console.error(`The film broke off: ${fault}`);
    },
  );
}
