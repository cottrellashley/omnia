import { promisify } from 'node:util';
import { isMainThread } from 'node:worker_threads';
import { deflateRaw, deflateRawSync } from 'node:zlib';
import type { AddressOf, Entries } from '../contract/directory.ts';
import { asWritten, layOut, listOf } from '../contract/page-file.ts';
import {
  type ContentHeader,
  type DirectoryHeader,
  hashOf,
  nameAt,
  type PageName,
  VERSION,
} from '../contract/pages.ts';

/** A page as it goes into its file, with the name that the file bears. */
export interface PageFile {
  readonly name: PageName;
  /** Packed, just as it comes over the line. */
  readonly file: Uint8Array<ArrayBuffer>;
}

/** A page of content. It is named by the hash of what it holds. */
export async function contentPage(
  head: ContentHeader,
  entries: readonly unknown[],
  grids: readonly Uint8Array[],
): Promise<PageFile> {
  const page = layOut(head, entries, grids);
  return { name: await hashOf(page), file: await packed(page) };
}

/** What a page of the directory is to say, and at which address. */
export type DirectoryPage = {
  readonly [Sort in keyof Entries]: {
    readonly address: AddressOf<Sort>;
    readonly entries: readonly Entries[Sort][];
  };
}[keyof Entries];

/** A page of the directory, and how many bytes it takes once it is unpacked. */
export interface DirectoryFile extends PageFile {
  readonly unpacked: number;
}

/** A page of the directory. It is named by the hash of its address. */
export async function directoryPage({ address, entries }: DirectoryPage): Promise<DirectoryFile> {
  const written = asWritten(address, entries);
  const head: DirectoryHeader = {
    contract: VERSION,
    address,
    hash: await hashOf(listOf(written)),
    entries: entries.length,
  };
  const page = layOut(head, written);
  return { name: await nameAt(address), file: await packed(page), unpacked: page.length };
}

/** The last level, 9, makes a tile smaller by 2 parts in 100 and takes twice as long. */
const EFFORT = 8;

const beside = promisify(deflateRaw) as (page: Uint8Array, how: { level: number }) => Promise<Uint8Array>;

/**
 * Packs a page. The thread that leads the cook goes on meanwhile, and leaves this to the helpers that Node keeps. Those are
 * four on any machine, so a hand of the crew does not wait for them: it packs its own pages, and there is a hand on each
 * processor.
 */
async function packed(page: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const how = { level: EFFORT };
  return new Uint8Array(isMainThread ? await beside(page, how) : deflateRawSync(page, how));
}
