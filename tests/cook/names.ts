import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import type { ContentHeader, DirectoryHeader } from '../../contract/pages.ts';
import type { Shelf } from '../../cook/shelf.ts';
import { fileOf } from './cooked.ts';

/**
 * The names of all the pages of a cooked world, in lines that a person can compare: how many pages there are of one
 * sort, a hash of their names, and what they hold. A page of the directory is named by its address, whatever it says,
 * so there the hash is of what it says. How many bytes a page takes is left out of that, because two machines may pack
 * one page to two sizes.
 */
export function namesOn(shelf: Shelf): string {
  const lines = new Map<string, string[]>();
  for (const name of shelf.names()) {
    const { head, list } = headAndList(shelf, name);
    const line = 'address' in head ? directoryLine(head) : contentLine(head);
    const says =
      'address' in head ? JSON.stringify(list, (key, value) => (key === 'bytes' ? undefined : value)) : name;
    lines.set(line, [...(lines.get(line) ?? []), says]);
  }
  const written = [...lines].map(([line, says]) => {
    const hash = createHash('sha256').update(says.sort().join('\n')).digest('hex').slice(0, 16);
    return `${line}: ${says.length === 1 ? 'one page' : `${says.length} pages`}, ${hash}\n`;
  });
  return written.sort().join('');
}

function headAndList(shelf: Shelf, name: string) {
  const page = inflateRawSync(fileOf(shelf, name));
  const pieces: unknown[] = [];
  for (let at = 0; pieces.length < 2; ) {
    const size = page.readUInt32LE(at);
    pieces.push(JSON.parse(page.toString('utf8', at + 4, at + 4 + size)));
    at += 4 + size;
  }
  const [head, list] = pieces as [ContentHeader | DirectoryHeader, unknown[]];
  return { head, list };
}

function contentLine(head: ContentHeader): string {
  if (head.holds === 'outsides') return `What lies in ${head.of}`;
  if (head.holds === 'looks') return `Looks of ${head.of}, map "${head.part}", on earlier dates`;
  if (head.holds === 'outlines') return `Outlines of ${head.of}, map "${head.part}", whole`;
  if (head.holds === 'climate') return `Climate of ${head.of}`;
  if (head.holds === 'known ground') return `Known ground of ${head.of}`;
  if (head.holds === 'stays')
    return `What stands on ${head.of}, plate "${head.plate}", level ${head.tile.level}`;
  if (head.holds === 'specimen') return `Specimen ${head.of}`;
  if (head.holds === 'catalogue') return `Lights in the catalogue of ${head.of}`;
  if (head.holds === 'typical') return `Rules for the ground of ${head.of}`;
  const { of, part, tile } = head;
  const layer = head.holds === 'tile' ? head.layer : head.holds;
  const carried = 'plate' in head ? ` on plate "${head.plate}"` : '';
  return `Tiles of ${of}, map "${part}", layer "${layer}"${carried}, level ${tile.level}`;
}

function directoryLine({ address }: DirectoryHeader): string {
  const { holds, of, part, tile, piece } = address;
  if (holds === 'lives')
    return `Directory, lives of ${of}, plate "${part}", piece ${piece}, level ${tile?.level}`;
  const words = [
    holds,
    of,
    part && `"${part}"`,
    tile && JSON.stringify(tile),
    piece !== undefined && `piece ${piece}`,
  ];
  return `Directory, ${words.filter(Boolean).join(' ')}`;
}
