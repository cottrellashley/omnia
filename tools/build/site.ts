import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { build, type Plugin } from 'vite';

/**
 * The pages that are published, by their files under apps/. Each stands on the site where it stands there, so
 * `rig/index.html` is found at `/rig/`.
 */
const PAGES = ['omnia/index.html', 'rig/index.html', 'rig/first/index.html', 'look/index.html'];

/** Builds the pages into a folder, as plain files that any host can serve. What was in the folder is taken out first. */
export async function buildSite(repository: string, into: string): Promise<void> {
  const apps = join(repository, 'apps');
  await build({
    root: apps,
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    plugins: [writeEngine(commitOf(repository))],
    worker: { format: 'es' },
    build: {
      outDir: into,
      emptyOutDir: true,
      rolldownOptions: { input: PAGES.map((page) => join(apps, page)) },
    },
  });
}

/** Writes into each page which engine it was built from, for the file of numbers. */
function writeEngine(commit: string): Plugin {
  return {
    name: 'the commit of the engine',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'engine', content: commit }, injectTo: 'head' }],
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
