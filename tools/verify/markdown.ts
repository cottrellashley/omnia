import MarkdownIt, { type Token } from 'markdown-it';

/** One page of the documents, as the checks see it. */
export interface Page {
  readonly links: readonly Link[];
  /** The part of an address after `#` for each heading, made as GitHub makes it. */
  readonly anchors: ReadonlySet<string>;
  readonly sections: readonly Section[];
}

export interface Link {
  readonly to: string;
  readonly line: number;
}

/** What stands under one heading, down to the next one. */
export interface Section {
  readonly heading: string;
  /** Each paragraph, and each item of a list. */
  readonly passages: readonly Passage[];
  readonly tables: readonly Table[];
}

export interface Words {
  /** The words as a reader sees them. */
  readonly words: string;
  /** The words as they are written in the file, with their marks. */
  readonly source: string;
}

export interface Passage extends Words {
  readonly line: number;
  /** Whether it is an item of a numbered list. */
  readonly numbered: boolean;
}

export interface Table {
  readonly line: number;
  readonly columns: readonly string[];
  readonly rows: readonly Row[];
}

export interface Row {
  readonly line: number;
  readonly cells: readonly Words[];
}

// Like GitHub, only a full address in the text is a link. Without this, a file called plan.md would be one too.
const markdown = new MarkdownIt({ html: true, linkify: true });
markdown.linkify.set({ fuzzyLink: false, fuzzyEmail: false, fuzzyIP: false });
// It would pass over a link to file:, which is one that the links check has to see.
markdown.validateLink = () => true;

export function readPage(text: string): Page {
  const links: Link[] = [];
  const anchors = new Set<string>();
  const sections = [{ heading: '', passages: [] as Passage[], tables: [] as Table[] }];
  const lists: string[] = [];
  let line = 1;
  let rows: Row[] = [];
  let cells: Words[] = [];

  const tokens = markdown.parse(text, {});
  for (const [at, token] of tokens.entries()) {
    if (token.map) line = token.map[0] + 1;
    const section = sections[sections.length - 1];
    if (section === undefined) break;

    if (token.type === 'ordered_list_open' || token.type === 'bullet_list_open') lists.push(token.type);
    if (token.type === 'ordered_list_close' || token.type === 'bullet_list_close') lists.pop();
    if (token.type === 'table_open') rows = [];
    if (token.type === 'tr_open') cells = [];
    if (token.type === 'tr_close') rows.push({ line, cells });
    if (token.type === 'table_close') {
      const [head, ...body] = rows;
      if (head) section.tables.push({ line: head.line, columns: head.cells.map((c) => c.words), rows: body });
    }
    if (token.type === 'html_block') links.push(...linksInHtml(token.content, line));
    if (token.type !== 'inline') continue;

    links.push(...linksIn(token, line));
    const words = { words: wordsOf(token), source: token.content };
    const inside = tokens[at - 1]?.type;
    if (inside === 'heading_open') {
      anchors.add(freshAnchor(words.words, anchors));
      sections.push({ heading: words.words, passages: [], tables: [] });
    } else if (inside === 'td_open' || inside === 'th_open') {
      cells.push(words);
    } else {
      section.passages.push({ ...words, line, numbered: lists.at(-1) === 'ordered_list_open' });
    }
  }
  return { links, anchors, sections };
}

function wordsOf(token: Token): string {
  return (token.children ?? [])
    .filter((part) => part.type !== 'html_inline')
    .map((part) => (part.type === 'softbreak' || part.type === 'hardbreak' ? ' ' : part.content))
    .join('');
}

function linksIn(token: Token, firstLine: number): Link[] {
  const links: Link[] = [];
  let line = firstLine;
  for (const part of token.children ?? []) {
    const to = part.attrGet(part.type === 'image' ? 'src' : 'href');
    if (to !== null) links.push({ to: `${to}`, line });
    if (part.type === 'html_inline') links.push(...linksInHtml(part.content, line));
    if (part.type === 'softbreak' || part.type === 'hardbreak') line += 1;
  }
  return links;
}

function linksInHtml(html: string, line: number): Link[] {
  return [...html.matchAll(/\b(?:href|src)\s*=\s*["']?([^"'\s>]+)/gi)].map(([, to = '']) => ({ to, line }));
}

function freshAnchor(heading: string, taken: ReadonlySet<string>): string {
  const plain = heading
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
  let anchor = plain;
  for (let again = 1; taken.has(anchor); again += 1) anchor = `${plain}-${again}`;
  return anchor;
}
