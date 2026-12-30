import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, relative } from 'node:path';
import { build, type Plugin } from 'vite';
import type { Say } from '../../cook/command/cook.ts';
import { shelfIn } from '../../cook/shelf.ts';
import { pagesOfOpening } from '../prove/opening.ts';
import type { Fetching } from './packs.ts';
import { cookWorlds } from './worlds.ts';

/**
 * The pages that are published, by their files under apps/. Each stands on the site where it stands there, so
 * `rig/index.html` is found at `/rig/`.
 */
const PAGES = ['omnia/index.html', 'look/index.html'];
const PAGES_THAT_MEASURE = ['rig/index.html', 'rig/first/index.html'];

/**
 * The module that a page opens with, for each page whose first script only chooses one. A browser would hear of that module,
 * of what it imports and of its workers one after the other, and each time a round trip goes by.
 */
const OPENS_WITH: Readonly<Record<string, string>> = { 'omnia/index.html': 'omnia/page.ts' };

/**
 * Builds the pages into a folder, as plain files that any host can serve, and cooks worlds beside them. What was in the
 * folder is taken out first. The page finds each world at `/worlds/`, under the name of its release. With `fetching` the
 * worlds take in the packs that fit them.
 */
export async function buildSite(
  repository: string,
  into: string,
  worlds: readonly string[] = [],
  say: Say = console.warn,
  fetching?: Fetching,
  /** Whether every function keeps its name, for whoever wants to read what each of them costs. */
  hasNames = false,
): Promise<void> {
  rmSync(into, { recursive: true, force: true });
  const told: Record<string, string> = { engine: commitOf(repository) };
  let ahead: readonly string[] = [];
  if (worlds.length > 0) {
    const { first, there } = await cookWorlds(repository, join(into, 'worlds'), worlds, say, fetching);
    const beside = [...there].map(([name, revision]) => `${name}=${revision}`);
    Object.assign(told, { world: first, worlds: beside.join(' ') });
    // Where the first world is missing, the page opens the next one.
    const [opens = first] = there.has(first) ? [first] : there.keys();
    ahead = await openingOf(into, opens, there.get(opens) ?? '');
  }
  const apps = join(repository, 'apps');
  const put = async (pages: readonly string[], assetsDir: string) => {
    await build({
      root: apps,
      configFile: false,
      logLevel: 'warn',
      publicDir: false,
      plugins: [tellPages(told), askAhead(apps, ahead)],
      worker: { format: 'es' },
      build: {
        outDir: into,
        assetsDir,
        emptyOutDir: false,
        minify: !hasNames,
        rolldownOptions: { input: pages.map((page) => join(apps, page)) },
      },
    });
  };
  // A browser keeps the code of a visitor's page. What measures a first visit has code of its own, and none of it is kept.
  await put(PAGES, 'assets');
  await put(PAGES_THAT_MEASURE, 'rig/assets');
  // A harness can inspect a shared address with no page or worker. Keep this
  // opt-in module out of the opening imports and immutable asset cache.
  await build({
    root: apps,
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    build: {
      outDir: into,
      emptyOutDir: false,
      minify: !hasNames,
      lib: { entry: join(apps, 'omnia/change-api.ts'), formats: ['es'], fileName: () => 'omnia/change.js' },
    },
  });
}

/**
 * Writes into each page which engine it was built from, for the file of numbers, and which worlds lie beside it, each with
 * its revision.
 */
function tellPages(told: Readonly<Record<string, string>>): Plugin {
  return {
    name: 'what the build knows',
    transformIndexHtml: () => {
      return Object.entries(told).map(([name, content]) => {
        return { tag: 'meta', attrs: { name, content }, injectTo: 'head' as const };
      });
    },
  };
}

/** The addresses of all that the first picture of a world rests on, as the engine asks for them. */
async function openingOf(site: string, world: string, revision: string): Promise<string[]> {
  const folder = `worlds/${world}/pages`;
  const pages = await pagesOfOpening(shelfIn(join(site, folder)), world);
  return pages.map(({ name, isOfDirectory }) => {
    return `/${folder}/${name}${isOfDirectory ? `?revision=${revision}` : ''}`;
  });
}

/**
 * Asks for what a world opens with. A link leads to another view, and a word behind the question mark may name another
 * world, so then nothing is asked for. The engine finds each page in what the browser keeps, or on its way already.
 */
const ASKS = `if (!location.hash && !location.search)
  for (const page of PAGES)
    fetch(page, { cache: 'force-cache', priority: 'high' }).then((answer) => answer.arrayBuffer()).catch(() => {});`;

/**
 * Opens the page again where some of its code did not come. The site is published anew many times a day. Whoever opens it
 * in that very second has a page that names files which the host no longer has. And once a version was taken back, it may
 * name some that the host will only have again later. A browser keeps the word that a file is not there for as long as it
 * may keep the file, so to load the page again would not help by itself. So each such file is asked for once more, at the
 * host itself. After the last try the page stays, and says that it has not started.
 */
const OPENS_AGAIN = `{
  const TRIES = 4;
  const missed = [];
  addEventListener('error', ({ target }) => {
    if (!target.matches?.('script, link')) return;
    if (missed.push(target.src || target.href) > 1) return;
    const [times, last] = (sessionStorage.getItem('omnia.again') ?? '0 0').split(' ').map(Number);
    const tried = Date.now() - last < 60_000 ? times : 0;
    if (tried === TRIES) return;
    sessionStorage.setItem('omnia.again', tried + 1 + ' ' + Date.now());
    setTimeout(async () => {
      await Promise.allSettled(missed.map((file) => fetch(file, { cache: 'reload' })));
      location.reload();
    }, 500 * 2 ** tried);
  }, true);
}`;

/**
 * Names in a page all the code that it opens with, so that the browser asks for all of it at once, and the pages of the
 * world as well.
 */
function askAhead(apps: string, world: readonly string[]): Plugin {
  return {
    name: 'code that is asked for ahead',
    transformIndexHtml: {
      order: 'post',
      handler(_, { filename, bundle = {} }) {
        const opensWith = OPENS_WITH[relative(apps, filename)];
        if (opensWith === undefined) return [];
        const chunks = Object.values(bundle).filter((file) => file.type === 'chunk');
        const first = chunks.find(({ facadeModuleId }) => facadeModuleId === join(apps, opensWith));
        if (!first) throw new Error(`The page ${filename} opens with ${opensWith}, and that was not built.`);
        const needed = new Set([first]);
        for (const { imports } of needed) {
          for (const chunk of chunks) if (imports.includes(chunk.fileName)) needed.add(chunk);
        }
        const workers = Object.keys(bundle).filter((name) => {
          return /\bworker\b.*\.js$/.test(name) && [...needed].some(({ code }) => code.includes(name));
        });
        const links = [
          ...workers.map((name) => ({ rel: 'prefetch', fetchpriority: 'high', href: `/${name}` })),
          ...Array.from(needed, ({ fileName }) => ({ rel: 'modulepreload', href: `/${fileName}` })),
        ].map((attrs) => ({ tag: 'link', attrs, injectTo: 'head' as const }));
        // It has to listen before anything is asked for.
        const again = { tag: 'script', children: OPENS_AGAIN, injectTo: 'head-prepend' as const };
        const children = ASKS.replace('PAGES', JSON.stringify(world));
        const asks = world.length === 0 ? [] : [{ tag: 'script', children, injectTo: 'head' as const }];
        return [again, ...links, ...asks];
      },
    },
  };
}

/** The commit that the pages are built from, and whether anything was changed since then. Vercel says it on its own. */
export function commitOf(repository: string): string {
  const told = process.env.VERCEL_GIT_COMMIT_SHA;
  if (told) return told;
  const git = (...words: string[]) => {
    return execFileSync('git', words, { cwd: repository, encoding: 'utf8' }).trim();
  };
  const commit = git('rev-parse', 'HEAD');
  return git('status', '--porcelain') === '' ? commit : `${commit}, and changes that are not committed`;
}

/** What vercel.json says of how the site is served. */
interface Settings extends Readonly<Record<string, unknown>> {
  readonly headers: readonly {
    readonly source: string;
    readonly headers: readonly { readonly key: string; readonly value: string }[];
  }[];
  readonly redirects: readonly { readonly source: string; readonly destination: string }[];
}

/** All that vercel.json may say here, with what tells the host how to build and says nothing of how it serves. */
const KNOWN = [
  '$schema',
  'framework',
  'installCommand',
  'buildCommand',
  'outputDirectory',
  'github',
  'headers',
  'redirects',
];

export interface ServedSite {
  readonly address: string;
  close(): Promise<void>;
}

/** What each sort of file is served as. */
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.atlas': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mvt': 'application/vnd.mapbox-vector-tile',
  '.bin': 'application/octet-stream',
  // The pages of a world have names of their own, and none of them is about a sort of file.
  '': 'application/octet-stream',
};

/** Serves a folder of built pages on this machine, with the headers and the redirects that vercel.json gives them. */
export async function serveSite(repository: string, folder: string): Promise<ServedSite> {
  const settings: Settings = JSON.parse(readFileSync(join(repository, 'vercel.json'), 'utf8'));
  for (const name of Object.keys(settings)) {
    if (KNOWN.includes(name)) continue;
    throw new Error(
      `vercel.json sets "${name}", and tools/build/site.ts cannot do as the host does there yet.`,
    );
  }
  const headers = settings.headers.map(({ source, headers }) => ({ paths: pathsOf(source), headers }));
  const redirects = settings.redirects.map(({ source, destination }) => ({
    paths: pathsOf(source),
    destination,
  }));
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://here');
    for (const { key, value } of headers.flatMap((rule) => (rule.paths.test(pathname) ? rule.headers : []))) {
      response.setHeader(key, value);
    }
    const to = redirects.find(({ paths }) => paths.test(pathname));
    if (to) return response.writeHead(307, { Location: to.destination }).end();
    const file = join(folder, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    const type = TYPES[extname(file)];
    if (type === undefined || !existsSync(file)) return response.writeHead(404).end();
    return response.writeHead(200, { 'Content-Type': type }).end(readFileSync(file));
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const { port } = server.address() as AddressInfo;
  return {
    address: `http://127.0.0.1:${port}/`,
    close: () =>
      new Promise((closed) => {
        server.close(() => closed());
        server.closeAllConnections();
      }),
  };
}

/** The paths that a rule of vercel.json is about. Only plain ones are understood here, with `(.*)` for any words. */
function pathsOf(source: string): RegExp {
  if (!/^(?:[\w/.-]|\(\.\*\))+$/.test(source)) {
    throw new Error(`vercel.json names "${source}", and tools/build/site.ts cannot read such a pattern yet.`);
  }
  return new RegExp(`^${source.replace(/\(\.\*\)|\./g, (found) => (found === '.' ? '\\.' : '.*'))}$`);
}
