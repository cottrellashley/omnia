import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { buildSite, commitOf, serveSite } from '../tools/build/site.ts';
import { WORLDS } from '../tools/build/worlds.ts';

/** Whether to open the pages where they are published. The workflow says so. Anywhere else they are built and served here. */
const PUBLISHED = process.env.OMNIA_PUBLISHED === 'yes';
/** How long the host may take to publish a commit, in milliseconds. */
const PATIENCE_WITH_THE_HOST = 300_000;

/** How long until there are pages and a browser. The workflow waits for the host, and has the browser still to fetch. */
export const PATIENCE_AT_FIRST = PUBLISHED ? 2 * PATIENCE_WITH_THE_HOST : 60_000;

/** The pages as a visitor finds them. */
export interface Site {
  readonly address: string;
  /** What the pages are built from. It is read once, because somebody may commit something while the tests run. */
  readonly commit: string;
  /** The names of the worlds that have to be there. The first is the one that opens where nobody names another. */
  readonly worlds: readonly string[];
  close(): Promise<void>;
}

/**
 * The pages of a repository, built and served with the headers of vercel.json. The worlds that are named are cooked
 * beside them, by the folders of their recipes. Where the pages are published, it is the site there.
 */
export async function openSite(repository: string, worlds: readonly string[] = []): Promise<Site> {
  const commit = commitOf(repository);
  if (PUBLISHED) {
    const all = WORLDS.filter((world) => existsSync(join(repository, world)));
    return {
      address: await sitePublished(repository, commit),
      commit,
      worlds: namesOf(all),
      close: async () => {},
    };
  }
  const folder = mkdtempSync(join(tmpdir(), 'omnia-site-'));
  const clear = () => rmSync(folder, { recursive: true, force: true });
  try {
    await buildSite(repository, folder, worlds);
    const site = await serveSite(repository, folder);
    return {
      address: site.address,
      commit,
      worlds: namesOf(worlds),
      close: () => site.close().finally(clear),
    };
  } catch (error) {
    clear();
    throw error;
  }
}

function namesOf(worlds: readonly string[]): string[] {
  return worlds.map((world) => basename(world));
}

/** The site behind the link that the owner is given, as soon as it gives the pages of this very commit. */
async function sitePublished(repository: string, commit: string): Promise<string> {
  const steps = readFileSync(join(repository, 'docs/measurements/README.md'), 'utf8');
  const link = /https?:\/\/\S+?\/rig\//.exec(steps)?.[0] ?? '';
  const until = Date.now() + PATIENCE_WITH_THE_HOST;
  let there = '';
  while (Date.now() < until) {
    const answer = await fetch(link);
    const engine = /name="engine" content="([^"]*)"/.exec(await answer.text())?.[1];
    if (engine === commit) return new URL('/', link).href;
    there = engine ?? `${answer.status} from ${answer.url}`;
    await new Promise((later) => setTimeout(later, 5000));
  }
  throw new Error(
    `${link} should give the engine of commit ${commit}, and gives "${there}". See at the host whether the commit was published.`,
  );
}
