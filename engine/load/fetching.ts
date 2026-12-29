import type { PageAddress, PageLink, PageName } from '../../contract/pages.ts';

/** A page that is wanted: one of content by its link, or one of the directory by its address. */
export type Wanted = WantedContent | { readonly address: PageAddress };

export interface WantedContent extends PageLink {
  /**
   * Said of a page with all that lies in a thing, with the coarse look or the outlines of a map, with the climate of a
   * globe, its known ground or the rules for its ground, with what is there on a piece of that, with a tile of a picture,
   * with the heights of the ground, with what stands on it, with what a sample of matter is built from, or with the lights
   * of a catalogue. Every other page of content is a tile of a layer.
   */
  readonly holds?:
    | 'outsides'
    | 'looks'
    | 'outlines'
    | 'climate'
    | 'typical'
    | 'here'
    | 'known ground'
    | 'picture'
    | 'heights'
    | 'stays'
    | 'specimen'
    | 'catalogue';
}

/** What a page is known by while it is wanted, on its way or here. */
export function keyOf(wanted: Wanted): string {
  if ('page' in wanted) return wanted.page;
  const { release, holds, of, part, tile, piece } = wanted.address;
  return JSON.stringify([release, holds, of, part, tile && [tile.face, tile.level, tile.x, tile.y], piece]);
}

/** One errand of a fetcher. */
export interface Errand {
  /** Its number. Whatever is told of it names that. */
  readonly errand: number;
  readonly get: { readonly page: PageName } | { readonly address: PageAddress };
  /**
   * Where the page may come from. It is the `host` where a copy that lay nearer was wrong. While the line brings
   * nothing, it is what the fetcher has `kept`.
   */
  readonly from: 'anywhere' | 'host' | 'kept';
}

/**
 * Why a page did not come: the line gave no answer, the host does not have it, it is not what it has to be, or it was
 * only to come if the fetcher had kept it.
 */
export type Failure = 'no answer' | 'not there' | 'wrong' | 'not kept';

/** What has become of the line over which the pages come, and why nothing comes over a dead one. */
export type Line = { readonly line: 'sound' } | { readonly line: 'dead'; readonly why: string };

/** What is told of an errand: that the page is here, and then that it is unpacked. Or that it failed, at any time. */
export type Told<Unpacked> =
  | {
      readonly errand: number;
      /** When its last byte came, in ms since 1970, because each thread has a clock of its own. */
      readonly here: number;
      /** Whether it came over the line. If not, the browser or the fetcher still had it, or nobody can tell. */
      readonly cameOverLine: boolean;
    }
  | {
      readonly errand: number;
      readonly unpacked: Unpacked;
      /** The bytes of it now. */
      readonly bytes: number;
    }
  | { readonly errand: number; readonly failed: Failure; readonly why: string };

/** Whoever fetches pages, checks them and unpacks them. What is told of them comes later, and in any order. */
export interface Fetchers {
  send(errand: Errand): void;
  /** Gives an errand up. Whatever is still told of it, nobody looks at. */
  callBack(errand: number): void;
}
