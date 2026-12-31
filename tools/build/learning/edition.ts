import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { buildSite, serveSite } from '../site.ts';

const root = resolve(import.meta.dirname, '../../..');
const [book, base, output] = process.argv.slice(2);
if (!book || !base || !output) {
  throw new Error(
    'Give the Theory Space zip, a built Omnia folder with matching worlds and a new output folder.',
  );
}
const site = resolve(output);
if (existsSync(site)) throw new Error('Choose a new folder for the learning edition.');
const tags = readFileSync(join(base, 'omnia/index.html'), 'utf8').match(
  /<meta name="worlds?" content="[^"]+">/g,
);
if (tags?.length !== 2) throw new Error('The base folder has no Omnia world releases.');
mkdirSync(dirname(site), { recursive: true });
const staging = mkdtempSync(join(dirname(site), '.learning-'));
try {
  const target = join(staging, 'site');
  await buildSite(root, target);
  const home = join(target, 'omnia/index.html');
  writeFileSync(home, readFileSync(home, 'utf8').replace('<head>', `<head>${tags.join('\n')}`));
  execFileSync(
    'python3',
    ['-B', join(import.meta.dirname, 'assemble.py'), resolve(book), join(target, 'tile')],
    { stdio: 'inherit' },
  );
  cpSync(join(base, 'worlds'), join(target, 'worlds'), { recursive: true });
  renameSync(target, site);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
if (process.argv.includes('--serve')) {
  const host = await serveSite(root, site, 53349);
  console.log(`${host.address}omnia/?page=learn`);
}
