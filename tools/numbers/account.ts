import { basename } from 'node:path';
import {
  journeysIn,
  judgeJourney,
  judgeLoss,
  judgeTrials,
  type Said,
  type Verdict,
  whyNoMeasure,
  wordsOf,
} from '../../apps/rig/judge.ts';
import { type Numbers, nameOf, readNumbers } from '../../apps/rig/numbers.ts';

/** What one run of the rig comes to, in words for a person. */
export interface Account {
  readonly lines: readonly string[];
  /** Whether the run is a measure of its laptop, and no limit is missed or left without a number from a worker. */
  readonly isGood: boolean;
}

export function accountOf(numbers: Numbers): Account {
  const reasons = whyNoMeasure(numbers);
  const trials = judgeTrials(numbers);
  const journeys = journeysIn(numbers).map((name) => ({ name, verdicts: judgeJourney(numbers, name) }));
  const loss = judgeLoss(numbers);
  const all = [...trials, ...journeys.flatMap(({ verdicts }) => verdicts), loss];
  // The engine draws from a worker, so the numbers from the page are there to compare with.
  const that = (said: Said) => {
    return [...new Set(all.filter(({ from }) => from.worker.said === said).map(({ what }) => what))];
  };
  const [missed, unread, unoffered] = [that('missed'), that('not measured'), that('not offered')];

  const end = [
    ...(reasons.length > 0 ? ['No limit is held or missed by numbers that do not count.'] : []),
    ...(missed.length > 0
      ? [`MISSED from a worker: ${missed.join('; ')}. docs/limits.md says what the design does then.`]
      : []),
    ...(unread.length > 0 ? [`WITHOUT A NUMBER from a worker: ${unread.join('; ')}.`] : []),
    ...(unoffered.length > 0
      ? [`This browser has no timer on the chip to tell of: ${unoffered.join('; ')}.`]
      : []),
  ];
  const isGood = reasons.length + missed.length + unread.length === 0;
  return {
    isGood,
    lines: [
      ...(reasons.length > 0 ? ['THESE NUMBERS DO NOT COUNT.', ...reasons, ''] : []),
      ...aboutRun(numbers),
      '',
      ...tableOf('The ten trials', trials),
      ...journeys.flatMap(({ name, verdicts }) => ['', ...tableOf(`The journey ${name}`, verdicts)]),
      '',
      ...tableOf('A lost chip', [loss]),
      '',
      ...(numbers.troubles.length > 0 ? ['What gave no numbers', ...numbers.troubles, ''] : []),
      ...end,
      ...(isGood ? ['Every limit that this browser can tell of is held from a worker.'] : []),
    ],
  };
}

function aboutRun({ laptop, browser, chip, screen, begun, lasted, engine }: Numbers): string[] {
  const { version, agent, system } = browser;
  const named = [chip.vendor, chip.architecture, chip.description].filter((word) => word !== '').join(', ');
  return [
    `Laptop   ${laptop}`,
    `Browser  ${version ?? agent}${system ? `, on ${system}` : ''}`,
    `Chip     ${named || 'The browser gives it no name'}`,
    `Screen   ${screen.width} x ${screen.height}, ${(1000 / screen.refresh).toFixed(1)} refreshes a second`,
    `Run      ${begun}, for ${(lasted / 60).toFixed(1)} minutes`,
    `Engine   ${engine}`,
  ];
}

/** A table for a screen of letters, under a head for each of its columns. */
function tableOf(name: string, verdicts: readonly Verdict[]): string[] {
  const rows = [
    [name, 'The limit', 'From a worker', 'From the page'],
    ...verdicts.map(({ what, limit, unit, from }) => [
      what,
      limit,
      wordsOf(from.worker, unit),
      wordsOf(from.page, unit),
    ]),
  ];
  const widths = [0, 1, 2, 3].map((column) => Math.max(...rows.map((row) => row[column]?.length ?? 0)));
  return rows.map((row) => {
    return row
      .map((words, column) => words.padEnd(widths[column] ?? 0))
      .join('  ')
      .trimEnd();
  });
}

/** What is wrong with a file that docs/measurements keeps. Only a run that measures a laptop belongs there. */
export function faultsOfKept(file: string, text: string): string[] {
  const { value, faults } = readNumbers(text);
  if (value === undefined) return faults.map(({ line, said }) => `${file}:${line}: ${said}`);
  const said = whyNoMeasure(value);
  const name = nameOf(value);
  if (basename(file) !== name) said.push(`Keep this file under the name that the page gave it, ${name}.`);
  return said.map((words) => `${file}: ${words}`);
}
