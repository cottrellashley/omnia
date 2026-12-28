import { type Battery, seeBattery } from './machine.ts';
import type { Rhythm } from './pictures.ts';

/*
 * What makes the numbers of a run say too little or too much of the laptop, although every step of it ends. Each is a
 * plain sentence. It is shown to the person, and it goes into the file.
 */

/** The limits are for 60 pictures a second. A screen that shows fewer or more than these is no fair test of them. */
const [FEWEST, MOST] = [58, 66];

/** What to do about a screen that keeps another rhythm, or nothing where it keeps the right one. */
export function wrongRhythm({ refresh, every }: Pick<Rhythm, 'refresh' | 'every'>): string | undefined {
  const pictures = 1000 / refresh / every;
  if (pictures >= FEWEST && pictures <= MOST) return undefined;
  const shows = `This screen shows ${Math.round(pictures)} pictures a second, and the limits are for 60.`;
  return pictures < FEWEST
    ? `${shows} The laptop may be saving power. Plug it in, and turn its power saving off.`
    : `${shows} Set the screen to 60 refreshes a second in the settings of the laptop.`;
}

/** Whether the screen kept its rhythm until the end of the run. */
export function changedRhythm(
  first: Pick<Rhythm, 'refresh'>,
  last: Pick<Rhythm, 'refresh'>,
): string | undefined {
  if (Math.abs(last.refresh / first.refresh - 1) < 0.02) return undefined;
  const [before, after] = [first, last].map(({ refresh }) => Math.round(1000 / refresh));
  return `The screen refreshed ${before} times a second at the start of the run, and ${after} times at its end.`;
}

/** Whether a run draws at least so large a share of the screen as it would when it fills it. */
export function tooSmall(stage: Size, whole: Size): string | undefined {
  if (stage.width * stage.height >= 0.9 * whole.width * whole.height) return undefined;
  return 'The page did not fill the screen, so it drew fewer pixels than it should. Let it fill the screen.';
}

interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Watch {
  /** What was seen since the watch began. */
  readonly seen: ReadonlySet<string>;
  stop(): void;
}

/** Watches the page and the laptop during a run. */
export async function watchOver(): Promise<Watch> {
  const seen = new Set<string>();
  const watching = new AbortController();
  const battery = await seeBattery();
  const lookAtPower = () => {
    if (isOnBattery(battery)) seen.add('The laptop ran on its battery, where it saves power. Plug it in.');
  };
  const lookAtPage = () => {
    if (document.hidden) seen.add('The page was out of sight for a while, and no picture is drawn there.');
  };
  lookAtPower();
  lookAtPage();
  battery?.addEventListener('chargingchange', lookAtPower, watching);
  document.addEventListener('visibilitychange', lookAtPage, watching);
  addEventListener('resize', () => seen.add('The window changed its size during the run.'), watching);
  return { seen, stop: () => watching.abort() };
}

/** Whether the browser says that the laptop is not plugged in. */
export function isOnBattery(battery: Battery | undefined): boolean {
  return battery?.charging === false;
}
