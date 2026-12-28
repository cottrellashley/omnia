import { type AboutChip, type Chip, openChip } from './chip.ts';

/** What the page is told of the chip. */
export type ChipNotice =
  | { readonly chip: 'open'; readonly about: AboutChip }
  /** The chip is gone, and another is being asked for. */
  | { readonly chip: 'lost'; readonly why: string }
  /** There is no chip to draw with, so there will be no picture. */
  | { readonly chip: 'missing'; readonly why: string }
  /** The engine asked the chip for something wrong. The mistake is in the engine, and not in the machine. */
  | { readonly chip: 'misused'; readonly why: string };

export interface KeptChip<Built> {
  /** What was built on the chip. There is nothing before the first chip is open, and while a lost one is replaced. */
  readonly built: Built | undefined;
  /** A fault that the tests and the rig switch on: the chip is lost, as when its driver breaks down. */
  lose(): void;
  close(): void;
}

/** A chip that has lasted this long is sound, in milliseconds. If it is lost, another is asked for at once. */
const SOUND = 10_000;
/** The waits before asking again, in milliseconds. They grow from the first to the longest. */
const [FIRST_WAIT, LONGEST_WAIT] = [50, 2_000];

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
    try {
      chip = await openChip();
    } catch (error) {
      tell({ chip: 'missing', why: wordsOf(error) });
      return;
    }
    let wait = 0;
    while (!isClosed) {
      const opened = performance.now();
      const why = await buildUntilLost(chip);
      if (isClosed) return;
      tell({ chip: 'lost', why });
      // A chip that is lost again and again is asked for less and less often, so that a poor driver is not driven hard.
      wait = performance.now() - opened > SOUND ? 0 : longer(wait);
      chip = await openAnother(wait);
    }
    chip.device.destroy();
  }

  /** Builds on the chip, and answers only when the chip is lost: with the reason. */
  async function buildUntilLost(chip: Chip): Promise<string> {
    const { device, about } = chip;
    const lost = device.lost.then(({ message }) => message);
    device.addEventListener('uncapturederror', ({ error }) => tell({ chip: 'misused', why: error.message }));
    try {
      const made = await Promise.race([build(chip), lost.then(() => undefined)]);
      if (made !== undefined) {
        built = made;
        tell({ chip: 'open', about });
      }
    } catch (error) {
      tell({ chip: 'misused', why: wordsOf(error) });
    }
    const why = await lost;
    built = undefined;
    return why;
  }
}

/** Asks until there is a chip again. It may take a moment, for example while a driver starts anew. */
async function openAnother(wait: number): Promise<Chip> {
  await new Promise((go) => setTimeout(go, wait));
  try {
    return await openChip();
  } catch {
    return openAnother(longer(wait));
  }
}

function longer(wait: number): number {
  return Math.min(Math.max(2 * wait, FIRST_WAIT), LONGEST_WAIT);
}

function wordsOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
