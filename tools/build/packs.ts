import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Say } from '../../cook/command/cook.ts';
import { type PackAsked, packsAsked } from '../../cook/command/pack.ts';
import { openPack, type Pack } from '../../cook/pack/pack.ts';

/*
 * The packs that a build brings to the worlds of a site. A pack holds a piece of ground that was cooked before, such as a
 * whole city. It is looked for at the address that a file beside the recipes of that ground gives.
 *
 * No pack is ever needed. Where the one that fits is not there, or cannot be used, the build says so in one loud line, and
 * the world keeps the ground that its own recipes tell of.
 */

/** Gives the file at an address, or says why there is none. */
export type Fetching = (address: string) => Promise<Uint8Array | { readonly fault: string }>;

/** So long a build waits for a pack, in milliseconds. That of a whole city has half a gigabyte. */
const PATIENCE = 300_000;

/** So often it asks again after a failure that may pass. */
const AGAIN = 2;

export const fetched: Fetching = async (address) => {
  let fault = '';
  for (let round = 0; round <= AGAIN; round += 1) {
    try {
      const answer = await fetch(address, { signal: AbortSignal.timeout(PATIENCE) });
      if (answer.ok) return new Uint8Array(await answer.arrayBuffer());
      fault = answer.status === 404 ? 'There is none at' : `The answer was ${answer.status} at`;
      if (answer.status < 500) break;
    } catch (error) {
      fault = `${saidBy(error)} at`;
    }
  }
  return { fault: `${fault} ${address}` };
};

/** Fetches the packs that fit a world, and does something with those that can be used. They are gone after that. */
export async function withPacks<Came>(
  world: string,
  fetching: Fetching,
  say: Say,
  use: (packs: readonly Pack[]) => Promise<Came>,
): Promise<Came> {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-packs-'));
  try {
    const packs: Pack[] = [];
    for (const asked of await packsAsked(world).catch((error) => [{ fault: saidBy(error) }])) {
      const pack = 'fault' in asked ? asked : await packFor(asked, folder, fetching);
      if ('fault' in pack) say(withoutPack(world, asked, pack.fault));
      else {
        say(`The ground of "${pack.of}" in ${world} comes out of the pack ${pack.key}.\n`);
        packs.push(pack);
      }
    }
    return await use(packs);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function packFor(
  asked: PackAsked,
  folder: string,
  fetching: Fetching,
): Promise<Pack | { readonly fault: string }> {
  const { address, key } = asked;
  let file = await fetching(`${address}${key}.tar.gz`);
  if ('fault' in file) {
    // Some browsers unpack such a file for whoever fetches it, and then it is laid there like that.
    const { fault } = file;
    file = await fetching(`${address}${key}.tar`);
    if ('fault' in file) return { fault };
  }
  const [packed, into] = [join(folder, `${key}.tar`), join(folder, key)];
  writeFileSync(packed, file);
  mkdirSync(into);
  try {
    execFileSync('tar', ['-xf', packed, '-C', into], { stdio: 'pipe' });
    return await openPack(into, asked);
  } catch (error) {
    return { fault: `It cannot be opened: ${saidBy(error)}` };
  }
}

function saidBy(error: unknown): string {
  return error instanceof Error ? error.message.trim() : `${error}`;
}

function withoutPack(world: string, asked: PackAsked | { readonly fault: string }, fault: string): string {
  const which =
    'of' in asked ? `The pack with the ground of "${asked.of}" and the key ${asked.key}` : 'A pack';
  return `NO PACK. ${which} is not used in ${world}, which keeps the ground that its own recipes tell of. ${fault}\n`;
}
