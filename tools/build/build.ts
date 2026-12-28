import { resolve } from 'node:path';
import { buildSite } from './site.ts';
import { cookWorlds } from './worlds.ts';

/** `npm run build`: builds the pages that are published, and the worlds that they open, into dist/. */
const repository = resolve(import.meta.dirname, '../..');
const site = resolve(repository, 'dist');
await buildSite(repository, site);
await cookWorlds(repository, site);
console.log('The pages are built, in dist/, and the worlds are cooked beside them.');
