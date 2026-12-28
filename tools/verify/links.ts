import { posix } from 'node:path';
import { type Check, count } from './check.ts';
import { type Page, readPage } from './markdown.ts';
import type { Repository } from './repository.ts';

/**
 * Every link on every page points to a file in the repository, or to a public web address. And no page sends a
 * builder to a file that the repository does not hold.
 */
export const links: Check = {
  name: 'links',
  run(repository) {
    const pages = new Map(
      repository.files
        .filter((path) => path.endsWith('.md'))
        .map((path) => [path, readPage(repository.text(path))]),
    );
    const faults: string[] = [];
    let links = 0;
    for (const [path, page] of pages) {
      links += page.links.length;
      for (const { to, line } of page.links) {
        const fault = faultOfLink(to, path, repository, pages);
        if (fault) faults.push(`${path}:${line} links to ${to}. ${fault}`);
      }
      faults.push(...filesNotHeld(path, page, repository, pages));
    }
    return { said: `${count(links, 'link')} on ${count(pages.size, 'page')}`, faults };
  },
};

/** Addresses that open only for somebody who has signed in. The list grows whenever one is found. */
const SIGNED_IN_ONLY = ['claude.ai', 'docs.google.com', 'drive.google.com', 'notion.so'];

function faultOfLink(
  to: string,
  from: string,
  repository: Repository,
  pages: ReadonlyMap<string, Page>,
): string | undefined {
  if (/^https?:/i.test(to)) {
    return isPublic(to) ? undefined : 'That is not a public web address, so a reader cannot open it.';
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(to)) return 'That is neither a file in the repository nor a web address.';

  const [path = '', anchor] = to.split('#');
  const target = path === '' ? from : posix.join(posix.dirname(from), decodeURIComponent(path));
  if (path.startsWith('/') || target.startsWith('..')) {
    return 'That leaves the repository. Write the link from the folder of the page.';
  }
  if (repository.files.some((file) => file.startsWith(`${target.replace(/\/$/, '')}/`))) {
    return 'That is a folder. Link to a file in it, such as its README.md.';
  }
  if (!repository.files.includes(target)) return `There is no file ${target} in the repository.`;
  if (anchor && pages.get(target)?.anchors.has(anchor) === false)
    return `${target} has no heading #${anchor}.`;
  return undefined;
}

function isPublic(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const host = new URL(address).hostname;
  const isName =
    /\.[a-z][a-z\d-]+$/i.test(host) && !/\.(local|localhost|internal|lan|test|invalid)$/i.test(host);
  return isName && !SIGNED_IN_ONLY.some((private_) => host === private_ || host.endsWith(`.${private_}`));
}

/** The pages that may name a file from outside: the ones that record sources, and the note that made the rule. */
const RECORDS_OF_SOURCES = ['docs/sources.md', 'docs/review/', 'docs/decisions/0001-one-source-of-truth.md'];

const A_PATH_ON_SOMEBODYS_MACHINE = /(?:^|[\s(`'"])((?:~|\/Users|\/home|\/mnt|\/tmp|[A-Z]:)[\\/][^\s)`'"]*)/g;
const A_NAMED_FILE = /(?<![\w./:-])[\w./-]*\w\.(?:md|txt|pdf|docx|json|ya?ml|ts|mjs|py|wgsl)\b(?![\w/-])/g;

/** Decision note D-0001: a builder needs nothing that is not in the repository. */
function filesNotHeld(
  path: string,
  page: Page,
  repository: Repository,
  pages: ReadonlyMap<string, Page>,
): string[] {
  if (!path.startsWith('docs/') || RECORDS_OF_SOURCES.some((record) => path.startsWith(record))) return [];
  const faults: string[] = [];
  for (const section of page.sections) {
    if (section.heading === 'Sources') continue;
    const passages = [
      ...section.passages,
      ...section.tables.flatMap((table) =>
        table.rows.map((row) => ({ line: row.line, words: row.cells.map((cell) => cell.words).join(' | ') })),
      ),
    ];
    for (const { words, line } of passages) {
      for (const [, place] of words.matchAll(A_PATH_ON_SOMEBODYS_MACHINE)) {
        faults.push(`${path}:${line} names ${place}, which is a path on somebody's own machine.`);
      }
      for (const [file] of words.matchAll(A_NAMED_FILE)) {
        if (isHeld(file, repository) || isPlanned(file, pages)) continue;
        faults.push(
          `${path}:${line} names ${file}, which is not in the repository, so a builder cannot open it. ` +
            'Copy what is needed onto a page, or name the file under a heading "Sources".',
        );
      }
    }
  }
  return faults;
}

function isHeld(file: string, repository: Repository): boolean {
  return repository.files.some(
    (held) => held === file || held.endsWith(`/${file.replace(/^(\.\.?\/)+/, '')}`),
  );
}

/** A page in docs/changes names the files that its change will add. */
function isPlanned(file: string, pages: ReadonlyMap<string, Page>): boolean {
  return [...pages].some(
    ([path, page]) =>
      path.startsWith('docs/changes/') &&
      page.sections.some((section) => section.passages.some((passage) => passage.words.includes(file))),
  );
}
