import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { hashOf } from '../pieces.ts';
import { writeWhole } from '../shelf.ts';
import { codeOf } from '../version.ts';
import type { Crew } from './crew.ts';
import type { Memory } from './record.ts';
import type { Gave, Given, StepName } from './steps.ts';

/** The long steps that give an answer and no page, each with the file that all of its work is told in. */
const WORK = {
  'raise buildings': 'cook/ground/raise.ts',
  'gather clusters': 'cook/ground/clusters.ts',
} as const satisfies Partial<Record<StepName, string>>;

type Kept = keyof typeof WORK;

/** A memory that lies in a folder, and outlives the program. */
export interface KeptMemory extends Memory {
  /** Throws away whatever nobody has asked for since the start, such as what belongs to an older recipe. */
  tidy(): void;
}

/**
 * Keeps what the long steps gave in a folder, a file for each. So whoever changes a few houses of a city waits for those
 * and not for the city. It is kept by what the step was given and by the code that did it, and no other change to the cook
 * makes it work again. All other steps are left to `others`.
 */
export function keptIn(folder: string, crew: Crew, others: Memory): KeptMemory {
  mkdirSync(folder, { recursive: true });
  const underWay = new Map<string, Promise<unknown>>();
  const asked = new Set<string>();
  const codes = new Map(Object.entries(WORK).map(([name, path]) => [name, codeOf(path)]));

  async function done<Name extends Kept>(name: Name, given: Given<Name>, file: string): Promise<Gave<Name>> {
    const path = join(folder, file);
    if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8')) as Gave<Name>;
    const text = JSON.stringify((await crew.work(name, given)).gave);
    writeWhole(path, text);
    // Read back, so that whatever is lost in writing is missing in the first cook as well.
    return JSON.parse(text) as Gave<Name>;
  }

  return {
    async work<Name extends StepName>(name: Name, given: Given<Name>) {
      const code = codes.get(name);
      if (code === undefined) return others.work(name, given);
      const file = `${hashOf([code, given])}.json`;
      asked.add(file);
      const answer = underWay.get(file) ?? done(name as Kept, given as Given<Kept>, file);
      underWay.set(file, answer);
      try {
        return (await answer) as Gave<Name>;
      } finally {
        // It lies in the folder now, and the answers for a whole city would fill the memory.
        underWay.delete(file);
      }
    },
    steps: () => others.steps(),
    tidy() {
      for (const file of readdirSync(folder)) if (!asked.has(file)) rmSync(join(folder, file));
    },
  };
}
