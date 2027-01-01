// A local learning site made entirely from tracked files. No archive or downloaded packs.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { buildSite, serveSite } from '../site.ts';

const root = resolve(import.meta.dirname, '../../..');
const standalone = process.argv.includes('--book-only');
const site = join(root, standalone ? 'film/reader' : 'film/panel');
const tile = join(site, 'tile');
const home = join(site, 'omnia/index.html');
const marker = join(site, '.omnia-sample');
if (!standalone && !process.argv.includes('--reader')) {
  if (existsSync(site) && !existsSync(marker)) throw new Error('Move the existing film/panel folder first.');
  await buildSite(root, site, ['content/cosmos', 'tests/worlds/one']);
  writeFileSync(marker, '');
  writeFileSync(
    home,
    readFileSync(home, 'utf8').replace(
      '<head>',
      '<head><link rel="icon" href="data:,"><meta name="omnia-tile" content="2">',
    ),
  );
}
if (!standalone && !existsSync(marker)) throw new Error('Run the sample build first without --reader.');
mkdirSync(tile, { recursive: true });
if (!existsSync(join(tile, 'places.js')))
  execFileSync(process.execPath, [join(import.meta.dirname, 'relief.ts'), tile]);
await build({
  root: join(root, 'apps/omnia/study/sample'),
  configFile: false,
  base: '/tile/',
  publicDir: false,
  build: { outDir: tile, emptyOutDir: false },
});
if (process.argv.includes('--serve')) {
  const server = await serveSite(root, site, 4173);
  console.log(`${server.address}${standalone ? 'tile' : 'omnia'}/`);
}
