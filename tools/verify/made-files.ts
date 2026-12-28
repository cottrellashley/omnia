import { type Check, count, type Outcome } from './check.ts';
import { foldersFrom } from './folder-table.ts';
import { gatesAgainst, gatesFrom } from './gates.ts';
import { limitsFrom } from './limits.ts';
import { type Page, readPage } from './markdown.ts';
import type { Result } from './readings.ts';
import type { Repository } from './repository.ts';

/** A file that code reads, made from a page. The page is the authority, and the file only follows it. */
export interface MadeFile {
  readonly page: string;
  readonly file: string;
  read(page: Page): Result<object>;
}

export const LIMITS: MadeFile = { page: 'docs/limits.md', file: 'limits/limits.json', read: limitsFrom };
export const GATES: MadeFile = { page: 'docs/gates.md', file: 'tests/gates.json', read: gatesFrom };
export const FOLDERS: MadeFile = {
  page: 'docs/plan.md',
  file: 'tools/verify/folders.json',
  read: foldersFrom,
};

export function readMade(made: MadeFile, repository: Repository): Result<object> {
  const { value, faults } = made.read(readPage(repository.text(made.page)));
  return { value, faults: faults.map((fault) => made.page + fault) };
}

/** Where a file differs from its page, or why the page cannot be read. */
export function faultsOfMade(made: MadeFile, repository: Repository): string[] {
  const { value, faults } = readMade(made, repository);
  if (faults.length > 0) return [...faults];
  if (!repository.files.includes(made.file)) return [`${made.file} is missing. Run \`npm run tables\`.`];
  const differences = differencesBetween(value, JSON.parse(repository.text(made.file)));
  if (differences.length === 0) return [];
  return [
    ...differences.map(
      ({ at, page, file }) => `${at}: ${made.page} says ${page}, and ${made.file} says ${file}.`,
    ),
    `${made.page} is the authority. If it is right, run \`npm run tables\`. A limit, a gate or a folder changes only by a decision note.`,
  ];
}

function made(
  name: string,
  file: MadeFile,
  said: (value: object) => string,
  moreFaults: (repository: Repository) => string[] = () => [],
): Check {
  return {
    name,
    run: (repository): Outcome => {
      const { value } = readMade(file, repository);
      return {
        said: `${said(value)}, on ${file.page} and in ${file.file}`,
        faults: [...moreFaults(repository), ...faultsOfMade(file, repository)],
      };
    },
  };
}

const entries = (value: object) => Object.values(value).flatMap((table) => Object.keys(table)).length;

export const limits = made('limits', LIMITS, (value) => count(entries(value), 'limit'));

/** The page and its file can agree when both have lost the same gate, so they are held against the promises too. */
export const gates = made(
  'gates',
  GATES,
  (value) => count(Object.keys(value).length, 'gate'),
  ({ text }) => gatesAgainst(readPage(text('docs/design.md')), readPage(text(GATES.page))),
);

interface Difference {
  readonly at: string;
  readonly page: string;
  readonly file: string;
}

/** Every place where two values differ, named by the way to it: `time.interval.atMostMs`. */
export function differencesBetween(page: unknown, file: unknown, at = ''): Difference[] {
  if (isObject(page) && isObject(file)) {
    const keys = new Set([...Object.keys(page), ...Object.keys(file)]);
    return [...keys].flatMap((key) => differencesBetween(page[key], file[key], at ? `${at}.${key}` : key));
  }
  const [inPage, inFile] = [page, file].map((value) =>
    value === undefined ? 'nothing' : JSON.stringify(value),
  );
  return inPage === inFile ? [] : [{ at, page: `${inPage}`, file: `${inFile}` }];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
