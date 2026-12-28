import { type AboutChip, type Chip, openChip } from './chip.ts';

/** What the page is told of the chip. */
export type ChipNotice =
  | { readonly chip: 'open'; readonly about: AboutChip }
  /** The chip is gone, and another is being asked for. */
  | { readonly chip: 'lost'; readonly why: string }
  /** There is no chip to draw with, and so no picture. One is still asked for, so `open` may follow. */
  | { readonly chip: 'missing'; readonly why: string }
  /** The engine asked the chip for something wrong. The mistake is in the engine, and not in the machine. */
  | { readonly chip: 'misused'; readonly why: string };

export interface KeptChip<Built> {
  /** What was built on the chip. There is nothing before the first chip is open, and while a lost one is replaced. */
  readonly built: Built | undefined;
  /**
   * A fault that the tests and the rig switch on: the chip is lost, and nothing else. A real breakdown takes the
   * refreshes and the canvas of a worker as well, and then only the page can help (D-0051).
   */
  lose(): void;
  close(): void;
}

/** A chip that has lasted this long is sound, in milliseconds. If it is lost, another is asked for at once. */
const SOUND = 10_000;
/** The waits before asking again, in milliseconds. They grow from the first to the longest. */
const [FIRST_WAIT, LONGEST_WAIT] = [50, 2_000];
/** How long word of a lost chip may take, in milliseconds. What was being built on it may fail before that. */
const WORD_OF_LOSS = 200;

/**
 * Opens the chip, and builds on it everything that draws. When the chip is lost, it opens another and builds
 * everything again, because nothing that was made on a chip outlives it.
 */
export function keepChip<Built>(
  build: (chip: Chip) => Promise<Built>,
  tell: (notice: ChipNotice) => void,
): KeptChip<Built> {
  let chip: Chip | undefined;
  let built: Built | undefined;
  let isClosed = false;
  void keep();
  return {
    get built() {
      return built;
    },
    lose: () => chip?.device.destroy(),
    close() {
      isClosed = true;
      chip?.device.destroy();
    },
  };

  async function keep(): Promise<void> {
    let wait = 0;
    while (!isClosed) {
      chip = await openAnother(wait);
      if (chip === undefined) return;
      const opened = performance.now();
      const why = await buildUntilLost(chip);
      if (isClosed) return;
      tell({ chip: 'lost', why });
      // A chip that is lost again and again is asked for less and less often, so that a poor driver is not driven hard.
      wait = performance.now() - opened > SOUND ? 0 : longer(wait);
    }
  }

  /**
   * Asks until there is a chip, or until nobody wants one any more. It may take a moment, for example while a driver
   * starts anew. The page hears once that there is none: at once where there never was one, and else after some seconds.
   */
  async function openAnother(first: number): Promise<Chip | undefined> {
    let isTold = false;
    for (let wait = first; ; wait = longer(wait)) {
      if (wait > 0) await pause(wait);
      if (isClosed) return undefined;
      try {
        const another = await openChip();
        if (!isClosed) return another;
        another.device.destroy();
        return undefined;
      } catch (error) {
        const isTime = chip === undefined || wait === LONGEST_WAIT;
        if (isClosed || isTold || !isTime) continue;
        isTold = true;
        tell({ chip: 'missing', why: wordsOf(error) });
      }
    }
  }

  /** Builds on the chip, and answers only when the chip is lost: with the reason. */
  async function buildUntilLost(chip: Chip): Promise<string> {
    const { device, about } = chip;
    device.addEventListener('uncapturederror', ({ error }) => tell({ chip: 'misused', why: error.message }));
    try {
      const made = await unlessLost(chip, build(chip));
      if (made !== undefined) {
        built = made;
        tell({ chip: 'open', about });
      }
    } catch (error) {
      tell({ chip: 'misused', why: wordsOf(error) });
    }
    const { message } = await device.lost;
    built = undefined;
    return message;
  }
}

/** Gives what work on a chip makes. Where the chip is lost before that is done, it gives nothing, and no fault either. */
export async function unlessLost<Made>({ device }: Chip, work: Promise<Made>): Promise<Made | undefined> {
  const lost = device.lost.then(() => undefined);
  try {
    return await Promise.race([work, lost]);
  } catch (error) {
    const isLost = await Promise.race([lost.then(() => true), pause(WORD_OF_LOSS)]);
    if (isLost) return undefined;
    throw error;
  }
}

function pause(ms: number): Promise<void> {
  return new Promise((go) => setTimeout(go, ms));
}

function longer(wait: number): number {
  return Math.min(Math.max(2 * wait, FIRST_WAIT), LONGEST_WAIT);
}

function wordsOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
