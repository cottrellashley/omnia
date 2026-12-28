import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

const REPOSITORY = resolve(import.meta.dirname, '../..');
const PATIENCE = 60_000;

/** A port that nobody uses at the moment. */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const { port } = server.address() as AddressInfo;
  await new Promise((closed) => server.close(closed));
  return port;
}

test('a visit whose terminal is closed takes its copy of the release with it', {
  timeout: PATIENCE,
}, async () => {
  const cooked = join(REPOSITORY, 'cooked');
  const name = `visit-test-${process.pid}`;
  const release = join(cooked, name);
  for (const folder of ['pages', 'images', 'matter']) mkdirSync(join(release, folder), { recursive: true });
  writeFileSync(join(release, 'journey.json'), '{}');
  writeFileSync(join(release, 'pages', 'root'), 'a page');
  const before = new Set(readdirSync(cooked));
  const copies = () => readdirSync(cooked).filter((each) => each.startsWith('.visit-') && !before.has(each));
  const visit = spawn(process.execPath, ['tools/build/visit.ts', name, String(await freePort())], {
    cwd: REPOSITORY,
  });
  try {
    const ended = new Promise((done) => visit.once('exit', done));
    let said = '';
    await new Promise<void>((ready, fail) => {
      visit.once('exit', () => fail(new Error(said)));
      for (const stream of [visit.stdout, visit.stderr])
        stream.on('data', (words) => {
          said += words;
          if (said.includes('Open http')) ready();
        });
    });
    expect(copies()).toHaveLength(1);
    visit.kill('SIGHUP');
    await ended;
    expect(copies()).toEqual([]);
  } finally {
    visit.kill('SIGKILL');
    rmSync(release, { recursive: true, force: true });
    for (const copy of copies()) rmSync(join(cooked, copy), { recursive: true, force: true });
  }
});
