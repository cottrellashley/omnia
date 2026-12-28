import type { Page, Table } from './markdown.ts';
import { type Entry, type Reading, type Result, readRow } from './readings.ts';

/** The names that tests give the numbers of each gate on docs/gates.md. A gate that is not here has none. */
const MARKS: Readonly<Record<string, Reading>> = {
  1: {
    '# random settled views': 'views',
    'reached by # routes': 'routes',
    'at least #% of pixels are within # step in # bits': ['samePercent', 'withinSteps', 'bits'],
  },
  2: { '# changes of date, choice and width': 'changes' },
  3: { 'at # random things and dates': 'sweeps', 'stretched beyond # times its size': 'stretchTimes' },
  4: {
    'at # widths': 'widths',
    'A jump of # pixel or less': 'jumpPixels',
    'drifts # pixel or less': 'driftPixels',
    'agrees within #%': 'lightPercent',
  },
  5: { 'when it is #, #, # and # pixels across': 'chosenAtPixels' },
  6: { '# random dates': 'dates' },
  7: { 'Cut the line for # s': 'cutSeconds' },
  8: { '# things in detail at most': 'thingsInDetail' },
  12: {
    'swept through #, #, # and # cycles a second': 'cyclesPerSecond',
    'with light within #%': 'lightPercent',
  },
  15: { 'town of # lives': 'lives' },
  16: {
    '# #-minute journeys': ['journeys', 'minutesEach'],
    'at # pictures a second': 'picturesPerSecond',
    '# cold starts': 'coldStarts',
  },
  17: { '# random pixels': 'pixels' },
  18: { 'over a # of the picture': 'overShare', 'more than # times a second': 'timesPerSecond' },
  19: { 'returns within # s': 'withinSeconds' },
  20: {
    'stray # pixel or less for #% of cases': ['strayPixels', 'forPercent'],
    'None jumps more than # pixel': 'jumpPixels',
    'drifts # pixel or less': 'driftPixels',
  },
  23: {
    'in at most # requests': 'requests',
    'just chosen needs #, and is # KiB or less': ['firstPageRequests', 'firstPageKiB'],
  },
};

/** The columns whose numbers measure nothing. */
const NO_MARKS = ['No.', 'Promise', 'Runs on', 'First must pass'];

const WHERE = 'The words that code knows a mark by are in tools/verify/gates.ts.';

/** Reads the table of gates on docs/gates.md. */
export function gatesFrom(page: Page): Result<Record<string, Entry>> {
  const value: Record<string, Entry> = {};
  const faults: string[] = [];
  const table = tableOfPromises(page);
  if (table === undefined) return { value, faults: [' has lost the table of gates.'] };
  for (const row of table.rows) {
    const number = row.cells[0]?.words ?? '';
    if (number in value) faults.push(`:${row.line} has gate ${number} for the second time.`);
    const gate = readRow(table, row, MARKS[number] ?? {}, NO_MARKS);
    value[number] = gate.value;
    faults.push(...gate.faults.map((fault) => `:${row.line} Gate ${number} ${fault} ${WHERE}`));
  }
  return { value, faults };
}

/** Each promise of docs/design.md has a gate of the same number, and each gate has its promise. */
export function gatesAgainst(design: Page, gates: Page): string[] {
  const [promises = [], held = []] = [design, gates].map(
    (page) => tableOfPromises(page)?.rows.map((row) => row.cells[0]?.words ?? '') ?? [],
  );
  const lost = promises.filter((number) => !held.includes(number));
  const extra = held.filter((number) => !promises.includes(number));
  return [
    ...lost.map((number) => `docs/design.md has promise ${number}, and docs/gates.md has no gate for it.`),
    ...extra.map((number) => `docs/gates.md has gate ${number}, and docs/design.md has no such promise.`),
  ];
}

/** Both pages list the promises in a table with their numbers in front. */
function tableOfPromises(page: Page): Table | undefined {
  return page.sections.flatMap((section) => section.tables).find(({ columns }) => columns[1] === 'Promise');
}
