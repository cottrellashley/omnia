import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { dot } from '../../../contract/directions.ts';
import type { Id } from '../../../contract/names.ts';
import type { Child } from '../../../contract/outside.ts';
import { contentIn } from '../../../contract/page-file.ts';
import { hashOf, type PageName } from '../../../contract/pages.ts';
import { type Direction, FACES } from '../../../contract/tiles.ts';
import { compareDates } from '../../../contract/time/dates.ts';
import { MOST_UNPACKED } from '../../../cook/directory/heavy.ts';
import { pageOfChildren } from '../../../cook/outside/page.ts';
import type { PageFile } from '../../../cook/page.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };
import { type Cache, fixedLeaf, type Group, type Regions, type Span, type Tree } from './selection.ts';

const most = limits.line.firstPage.atMostKiB * 1024;
const slots = 32;
interface Item {
  child: Child;
  point: Direction;
  reach: number;
}
function bounds(items: readonly Item[]): Span {
  const first = items[0];
  if (!first) throw Error('Empty branch.');
  const low: [number, number, number] = [...first.point],
    high: [number, number, number] = [...first.point];
  let from = first.child.outside.life.start.date;
  let until = first.child.outside.life.end?.date;
  let reach = 0;
  for (const item of items) {
    const { start, end } = item.child.outside.life;
    if (compareDates(start.date, from) < 0) from = start.date;
    if (!end) until = undefined;
    else if (until && compareDates(end.date, until) > 0) until = end.date;
    reach = Math.max(reach, item.reach);
    for (const axis of [0, 1, 2] as const) {
      low[axis] = Math.min(low[axis], item.point[axis]);
      high[axis] = Math.max(high[axis], item.point[axis]);
    }
  }
  return { low, high, reach, from, ...(until && { until }) };
}

/** The parent carries at most one descriptor per cube face. Interior splits cost CPU, not serial requests. */
export async function pack(body: Id, children: readonly Child[]) {
  const files = new Map<PageName, Uint8Array<ArrayBuffer>>();
  const branches = new Set<PageName>();
  const seen = new Set<Id>();
  const ordinary: Child[] = [];
  const faces: Item[][] = FACES.map(() => []);
  for (const child of children) {
    const id = child.outside.id;
    if (seen.has(id)) throw Error(`Duplicate child ${id}`);
    seen.add(id);
    const fixed = fixedLeaf(body, child);
    if (!fixed) {
      ordinary.push(child);
      continue;
    }
    const { point, reach } = fixed;
    let best = Number.NEGATIVE_INFINITY;
    let at = 0;
    for (const [i, face] of FACES.entries()) {
      const score = dot(face.middle, point);
      if (score > best) {
        best = score;
        at = i;
      }
    }
    faces[at]?.push({ child, point, reach });
  }
  function save(page: PageFile) {
    if (page.file.length > most) throw Error('Regional page over the first-page limit.');
    files.set(page.name, page.file);
    return page.name;
  }
  async function cut(items: Item[]): Promise<Tree> {
    const span = bounds(items);
    if (items.length <= slots) {
      const rows = items.map(({ child }) => ({
        outside: child.outside,
        looks: [],
        pictures: [],
        earlier: [],
      }));
      const page = await pageOfChildren(body, rows);
      if (page.file.length <= most && inflateRawSync(page.file).length <= MOST_UNPACKED)
        return { ...span, page: save(page) };
      if (items.length === 1) throw Error('Oversized ground entry.');
    }
    const width = (i: 0 | 1 | 2) => span.high[i] - span.low[i];
    const axis = ([0, 1, 2] as const).reduce((a, b) => (width(a) >= width(b) ? a : b));
    items.sort(
      (a, b) =>
        a.point[axis] - b.point[axis] ||
        compareDates(a.child.outside.life.start.date, b.child.outside.life.start.date) ||
        compareId(a.child, b.child),
    );
    const mid = Math.floor(items.length / 2);
    const sides = await Promise.all([cut(items.slice(0, mid)), cut(items.slice(mid))] as const);
    return { ...span, sides };
  }
  const groups: Group[] = [];
  for (const items of faces) {
    if (!items.length) continue;
    const tree = await cut(items.sort((a, b) => compareId(a.child, b.child)));
    if ('page' in tree) {
      groups.push({ ...tree, direct: true });
      continue;
    }
    const { sides, ...span } = tree;
    const data = encode({ version: 1, body, sides });
    if (data.length > MOST_UNPACKED) throw Error('Regional directory over the unpacked limit.');
    const page = save({ name: await hashOf(data), file: zip(data) });
    branches.add(page);
    groups.push({ ...span, direct: false, page });
  }
  const root: Regions = { body, groups };
  const header = zip(encode(root));
  if (header.length > most) throw Error('Region header over the first-page limit.');
  return { root, header, ordinary, files, branches };
}

const compareId = (a: Child, b: Child) =>
  a.outside.id < b.outside.id ? -1 : a.outside.id > b.outside.id ? 1 : 0;
const encode = (o: object) => new TextEncoder().encode(JSON.stringify(o));
export const zip = (bytes: Uint8Array) => new Uint8Array(deflateRawSync(bytes, { level: 8 }));
export type Archive = Awaited<ReturnType<typeof pack>>;

/** The loader is deliberately separate from the synchronous query. Only the experiment reads this format. */
export function reader({ root, files }: Archive) {
  const held = new Map<PageName, Tree>();
  const rows = new Map<PageName, readonly Child[]>();
  const parents = new Map(root.groups.filter((g) => !g.direct).map((g) => [g.page, g]));
  const cache: Cache = { branch: (page) => held.get(page), leaves: (page) => rows.get(page) };
  async function load(page: PageName) {
    const file = files.get(page);
    if (!file) throw Error('Missing region page.');
    const bytes = new Uint8Array(inflateRawSync(file, { maxOutputLength: MOST_UNPACKED }));
    if ((await hashOf(bytes)) !== page) throw Error('Damaged region page.');
    const group = parents.get(page);
    if (group) {
      const { direct: _, page: __, ...span } = group;
      const part = JSON.parse(new TextDecoder().decode(bytes));
      if (part.version !== 1 || part.body !== root.body || part.sides?.length !== 2)
        throw Error('Invalid index.');
      held.set(page, { ...span, sides: part.sides });
      return;
    }
    const { value } = await contentIn(page, bytes);
    if (!value || !('children' in value) || value.header.of !== root.body) throw Error('Wrong child page.');
    rows.set(page, value.children);
  }
  function evict(page: PageName) {
    held.delete(page);
    rows.delete(page);
  }
  return { cache, load, evict };
}
