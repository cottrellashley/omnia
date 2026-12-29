import { hashOf, nameAt, type PageAddress, type PageName, VERSION } from '../../contract/pages.ts';
import type { Form, Opened } from '../../engine/load/fetcher/fetcher.ts';

/*
 * Pages in a form of the tests' own. A page of content is some words. A page of the directory has its header on the
 * first line, and some words below it.
 */

export interface MadeUpPage {
  readonly name: PageName;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

const bytesOf = (words: string) => new TextEncoder().encode(words);

export async function contentPage(words: string): Promise<MadeUpPage> {
  const bytes = bytesOf(words);
  return { name: await hashOf(bytes), bytes };
}

export async function directoryPage(address: PageAddress, words: string): Promise<MadeUpPage> {
  const header = { contract: VERSION, address, hash: await hashOf(bytesOf(words)), entries: 1 };
  return { name: await nameAt(address), bytes: bytesOf(`${JSON.stringify(header)}\n${words}`) };
}

/** What a page of the tests turns into: its words, and their letters as numbers that can be given away. */
export interface MadeUp {
  readonly words: string;
  readonly letters: Uint8Array<ArrayBuffer>;
}

export const form: Form<MadeUp> = {
  async content(bytes, name) {
    if ((await hashOf(bytes)) !== name) throw new Error('It is not what its name says.');
    return opened(new TextDecoder().decode(bytes));
  },
  async toMake(name, bring) {
    const rules = new TextDecoder().decode(await bring('the rules'));
    return () => opened(`${name} of ${rules}`);
  },
  async directory(bytes, address) {
    const [head = '', ...rest] = new TextDecoder().decode(bytes).split('\n');
    const words = rest.join('\n');
    const header = JSON.parse(head);
    if ((await nameAt(header.address)) !== (await nameAt(address))) throw new Error('It is another page.');
    if ((await hashOf(bytesOf(words))) !== header.hash) throw new Error('It is not all of the page.');
    return opened(words);
  },
};

function opened(words: string): Opened<MadeUp> {
  const letters = bytesOf(words);
  return { unpacked: { words, letters }, bytes: letters.byteLength, given: [letters.buffer] };
}
