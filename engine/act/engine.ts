import { type Reading, read } from '../../contract/reading.ts';
import { THEMES, type Theme } from '../../contract/theme.ts';
import type { View } from '../../contract/view.ts';
import { type Action, action, type OpenView } from './actions.ts';
import { keepWorker } from './keep.ts';
import { type Hear, makeListeners } from './listeners.ts';
import { type Notice, requestedTracking, type Shown } from './notices.ts';
import { fillPlace } from './place.ts';
import type { HearStays } from './stays.ts';
import type { Asked, Opening, Terrain } from './threads.ts';

export { type PlanPage, preloadPlans } from './preload.ts';
export type { HearStays, StayEvent, StaysInView } from './stays.ts';
export type { Hear };

/** The one door to the engine. Whatever is built on it can do what a person can do, and hears what is shown. */
export interface Engine {
  /**
   * Does what a person could do. An action may answer what a picture showed. Such an answer counts for nothing once a
   * person has done something since that picture.
   */
  act(action: Action, answers?: Shown): void;
  /** Draws everything in this theme from the next picture on. Nothing else about the view changes. */
  paint(theme: Theme): void;
  /** Hears the engine from now on, until what this gives back is called. */
  listen(hear: Hear): () => void;
  /** Ends the engine, and takes its canvas out of the page. */
  end(): void;
}

export interface Wanted extends Pick<OpenView, 'intent' | 'source' | 'tracking'> {
  /** The address of the folder of the release, which bears its name. The cook leaves it so. */
  readonly release: string;
  /** An optional height survey for one body. This comes from the host, never from a visitor's link. */
  readonly terrain?: Terrain;
  /** What is to be seen first. Where there is none, or where it does not fit the release, its first view is. */
  readonly view?: View;
  /** What the first picture is drawn in. Where none is named, it is the first of all themes. */
  readonly theme?: Theme;
  /** Whether everything stands still while the view and the date do. Without this, water and samples of matter move gently. */
  readonly isStill?: boolean;
  /**
   * Lets the application draw the whole picture. The worker plans it without opening WebGPU. It sends each page
   * of stays as it arrives, then the choices of the brain for each picture. The engine canvas still measures the place.
   */
  readonly onStays?: HearStays;
  /** In a stage using preloadPlans, admit stays normally but leave their forms to the preloader. */
  readonly deferForms?: boolean;
}

/** After a breakdown it can take a moment until there is a chip again. The page hears of none after so many ms. */
const PATIENCE = 5_000;

const NOT_OURS = [
  { path: [], said: 'This answers a picture that this engine never showed. Answer one that it told of.' },
];

/**
 * Starts the engine in a worker, on a canvas of its own that fills the place it is given. A canvas is replaced after a
 * breakdown of the chip. So whoever listens to the hand of a person listens to the place, and not to the canvas.
 */
export function openEngine(
  place: HTMLElement,
  {
    release,
    terrain,
    view,
    intent,
    tracking,
    source,
    theme = THEMES[0],
    isStill,
    onStays,
    deferForms,
  }: Wanted,
): Engine {
  const listeners = makeListeners();
  /** What was asked for and is neither done nor refused yet, by its number. */
  const asked = new Map<number, Asked>();
  /** The views of the pictures that this engine told of. Each notice has one of its own. */
  const ours = new WeakSet<View>();
  let last: Shown | undefined;
  let painted = theme;
  let count = 0;
  let isLost = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  if (view)
    ask({ open: view, ...(intent && { intent }), ...(source && { source }), ...(tracking && { tracking }) });
  const picture = fillPlace(place, (size) => worker.say({ size }));
  const worker = keepWorker({ freshCanvas: picture.freshCanvas, opening, hear, ...(onStays && { onStays }) });
  return {
    act(given, answers) {
      const next = ask(given, answers);
      if (next) worker.say(next);
    },
    paint(next) {
      painted = next;
      worker.say({ theme: next });
    },
    listen: listeners.add,
    end() {
      clearTimeout(timer);
      worker.end();
      picture.end();
      listeners.end();
    },
  };

  /** Counts an action, and answers one that is not sound. */
  function ask(given: Action, answers?: Shown): Asked | undefined {
    count += 1;
    const number = count;
    const reading: Reading<Action> =
      answers && !ours.has(answers.view) ? { faults: NOT_OURS } : read(action, given);
    const { value, faults } = reading;
    if (faults) {
      // Whoever opens an engine can only listen to it afterwards, so no answer comes at once.
      queueMicrotask(() => listeners.tell({ refused: given, number, why: faults }));
      return undefined;
    }
    const next: Asked = { action: value, number, ...(answers && { answers: answers.picture }) };
    asked.set(number, next);
    return next;
  }

  /** The view that stood comes first, and then all that nobody has seen done. */
  function opening(): Opening {
    const tracking = requestedTracking(last?.tracking);
    const stood: Asked[] = last
      ? [
          {
            action: {
              open: last.view,
              ...(tracking && { tracking }),
              ...(last.intent && { intent: last.intent }),
            },
            number: 0,
          },
        ]
      : [];
    return {
      release: new URL(release, document.baseURI).href,
      ...(terrain && { terrain }),
      size: picture.size,
      first: [...stood, ...asked.values()],
      picture: last?.picture ?? 0,
      theme: painted,
      ...(isStill && { isStill }),
      ...(onStays && { followStays: true, ...(deferForms && { deferForms: true }) }),
    };
  }

  function hear(notice: Notice): void {
    if ('view' in notice) {
      for (const number of notice.done) asked.delete(number);
      ours.add(notice.view);
      last = notice;
    }
    if ('refused' in notice || 'found' in notice) asked.delete(notice.number);
    if ('chip' in notice) {
      clearTimeout(timer);
      if (notice.chip === 'missing' && isLost) {
        timer = setTimeout(() => listeners.tell(notice), PATIENCE);
        return;
      }
      isLost = notice.chip === 'lost';
    }
    listeners.tell(notice);
  }
}
