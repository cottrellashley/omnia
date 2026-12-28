import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { buildSite } from './site.ts';

/** Serve a private release with the same compiled workers as the published site.
 * Only the four runtime inputs go in the web root. The raw surveys and recipes stay outside it.
 */
const [name, at = '41877'] = process.argv.slice(2);
const port = Number(at);
if (!name || !/^[a-z0-9_-]+$/i.test(name) || !Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('Give one cooked release name and, optionally, a port.');
const release = resolve('cooked', name);
if (!existsSync(join(release, 'journey.json')))
  throw new Error('Prepare this local release with npm run journey first.');
const folder = mkdtempSync(resolve('cooked', '.visit-'));
process.on('exit', () => rmSync(folder, { force: true, recursive: true }));
await buildSite(process.cwd(), folder);
for (const file of ['pages', 'journey.json', 'images', 'matter']) {
  cpSync(join(release, file), join(folder, 'cooked', name, file), { recursive: true });
}
const server = await preview({
  configFile: false,
  appType: 'mpa',
  publicDir: false,
  build: { outDir: folder },
  preview: { host: '127.0.0.1', port, strictPort: true, cors: false },
});
console.log(`Open http://127.0.0.1:${port}/omnia/?journey=${name}`);
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    void server.close();
  });
