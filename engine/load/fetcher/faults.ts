import type { PageName } from '../../../contract/pages.ts';
import { type Fetched, PageFailed, type Source } from './source.ts';

/**
 * What can be made to go wrong with pages, so that a test or the rig sees what the engine does then. It is plain data,
 * so it can be sent to a worker while that runs.
 */
export interface Faults {
  /**
   * The line is `cut`, so every request fails at once, or it is `silent`. Then nothing comes, and nobody says so, until
   * the fault is over.
   */
  readonly line?: 'cut' | 'silent';
  /** Every answer comes so many ms late. */
  readonly lateMs?: number;
  /**
   * What is wrong with the answers: some of the page is `changed`, its second half is `cut short`, or it is `out of
   * date` and holds another page that came before. */
  readonly answers?: 'changed' | 'cut short' | 'out of date';
  /** Of how many answers one is wrong in that way. Without it, all are. */
  readonly oneIn?: number;
  /** Pages that the host does not have. */
  readonly missing?: readonly PageName[];
}

/** A source with faults that can be switched on and off. With none, it is the source that it was given. */
export function withFaults(source: Source): Source & { set(faults: Faults): void } {
  let faults: Faults = {};
  let answers = 0;
  let before: Fetched | undefined;
  /** Whatever waits for the line to say something again. */
  let waiting: (() => void)[] = [];
  return {
    set(next) {
      faults = next;
      if (faults.line === 'silent') return;
      for (const go of waiting) go();
      waiting = [];
    },
    async get(name, how) {
      while (faults.line === 'silent') await new Promise<void>((go) => waiting.push(go));
      if (faults.line === 'cut')
        throw new PageFailed('no answer', 'The line is cut, by a fault that is switched on.');
      if (faults.missing?.includes(name)) {
        throw new PageFailed('not there', `The host does not have ${name}, by a fault that is switched on.`);
      }
      const { lateMs, answers: wrong, oneIn = 1 } = faults;
      const fetched = await source.get(name, how);
      if (lateMs) await new Promise((go) => setTimeout(go, lateMs));
      answers += 1;
      const last = before;
      before = fetched;
      if (!wrong || answers % oneIn !== 0) return fetched;
      return { ...fetched, bytes: spoiled(wrong, fetched.bytes, last?.bytes) };
    },
  };
}

function spoiled(
  how: NonNullable<Faults['answers']>,
  bytes: Uint8Array<ArrayBuffer>,
  before = bytes.slice(1),
): Uint8Array<ArrayBuffer> {
  if (how === 'out of date') return before;
  if (how === 'cut short') return bytes.slice(0, bytes.length / 2);
  const changed = bytes.slice();
  const at = Math.floor(bytes.length / 2);
  changed[at] = (changed[at] ?? 0) ^ 1;
  return changed;
}
