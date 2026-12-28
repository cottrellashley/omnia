import { resolve } from 'node:path';
import { buildSite } from './site.ts';

/** `npm run build`: builds the pages that are published, into dist/. */
const repository = resolve(import.meta.dirname, '../..');
await buildSite(repository, resolve(repository, 'dist'));
console.log('The pages are built, in dist/.');
