import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { createServer, type Plugin } from 'vite';
import type { ServedSite } from '../build/site.ts';

/**
 * Serves the pages of the repository as they are written, with the worlds that `npm run build` has cooked into
 * dist/worlds. A change to the engine or to the page is there at the next opening, and nothing has to be built.
 */
export async function serveAsWritten(repository: string): Promise<ServedSite> {
  const worlds = join(repository, 'dist/worlds');
  if (!existsSync(worlds)) throw new Error('No world is cooked here yet. Run `npm run build` once.');
  const names = readdirSync(worlds);
  const server = await createServer({
    root: repository,
    configFile: false,
    appType: 'mpa',
    logLevel: 'warn',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: {
      host: '127.0.0.1',
      port: 0,
      hmr: false,
      watch: null,
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
    },
    plugins: [withWorlds(worlds, names)],
  });
  await server.listen();
  const [address] = server.resolvedUrls?.local ?? [];
  if (!address) throw new Error('The pages could not be served on this machine.');
  return { address, close: () => server.close() };
}

/** Puts the worlds beside the pages, and writes into each page which there are, as the build does. */
function withWorlds(worlds: string, names: readonly string[]): Plugin {
  const own = names.includes('cosmos') ? 'cosmos' : (names[0] ?? '');
  return {
    name: 'worlds',
    configureServer({ middlewares }) {
      middlewares.use('/worlds/', (request, answer) => {
        const path = decodeURIComponent((request.url ?? '/').split('?')[0] ?? '/');
        const file = normalize(join(worlds, path));
        if (!file.startsWith(worlds) || !existsSync(file) || !statSync(file).isFile()) {
          answer.statusCode = 404;
          answer.end();
          return;
        }
        answer.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        answer.setHeader('Content-Length', statSync(file).size);
        createReadStream(file).pipe(answer);
      });
    },
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { name: 'worlds', content: names.join(' ') } },
      { tag: 'meta', attrs: { name: 'world', content: own } },
    ],
  };
}
