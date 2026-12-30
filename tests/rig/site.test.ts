import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { commitOf, serveSite } from '../../tools/build/site.ts';

/* How the pages are served and named. That they work there is seen in rig.chip.test.ts. */

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'omnia-site-'));
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

describe('a site on this machine', () => {
  /** Serves one page and one other file by these settings, and asks for a path. */
  async function asked(path: string, settings: object) {
    writeFileSync(join(folder, 'vercel.json'), JSON.stringify({ headers: [], redirects: [], ...settings }));
    mkdirSync(join(folder, 'dist/rig'), { recursive: true });
    writeFileSync(join(folder, 'dist/rig/index.html'), 'the rig');
    writeFileSync(join(folder, 'dist/notes.txt'), 'a file of a sort that no page of ours is');
    const site = await serveSite(folder, join(folder, 'dist'));
    try {
      const answer = await fetch(new URL(path, site.address), { redirect: 'manual' });
      return { status: answer.status, headers: answer.headers, text: await answer.text() };
    } finally {
      await site.close();
    }
  }

  test('gives the page of a folder, and only the headers that are for it', async () => {
    const { status, headers, text } = await asked('/rig/?size=tiny', {
      headers: [
        { source: '/rig/(.*)', headers: [{ key: 'X-Rig', value: 'yes' }] },
        { source: '/look/(.*)', headers: [{ key: 'X-Look', value: 'yes' }] },
      ],
    });
    expect([status, text]).toEqual([200, 'the rig']);
    expect(headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(headers.get('x-rig')).toBe('yes');
    expect(headers.has('x-look')).toBe(false);
  });

  test('serves a versioned height grid as binary data', async () => {
    mkdirSync(join(folder, 'dist/assets'), { recursive: true });
    writeFileSync(join(folder, 'dist/assets/survey-a1b2.bin'), Buffer.from([0, 65, 0, 10]));
    const { status, headers, text } = await asked('/assets/survey-a1b2.bin', {});
    expect(status).toBe(200);
    expect(headers.get('content-type')).toBe('application/octet-stream');
    expect(text).toBe('\0A\0\n');
  });

  test('sends on what is to be sent on', async () => {
    const { status, headers } = await asked('/', { redirects: [{ source: '/', destination: '/rig/' }] });
    expect([status, headers.get('location')]).toEqual([307, '/rig/']);
  });

  test.for(['/nowhere/', '/notes.txt', '/../vercel.json'])('has nothing at %s', async (path) => {
    expect((await asked(path, {})).status).toBe(404);
  });

  test('lets a browser keep the pages of a world and the code of a visitor, and nothing else', async () => {
    const settings = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../vercel.json'), 'utf8'));
    const page = 'worlds/one/pages/0f0e0d0c0b0a09080706050403020100';
    mkdirSync(join(folder, 'dist/worlds/one/pages'), { recursive: true });
    writeFileSync(join(folder, 'dist', page), 'a page');
    writeFileSync(join(folder, 'dist/worlds/one/sources.json'), '[]');
    for (const assets of ['assets', 'rig/assets']) {
      mkdirSync(join(folder, 'dist', assets), { recursive: true });
      writeFileSync(join(folder, 'dist', assets, 'page-AvOMb8FV.js'), 'code');
    }
    const keeps = async (path: string) => (await asked(path, settings)).headers.get('cache-control');
    expect(await keeps(`/${page}`)).toBe('public, max-age=31536000, immutable');
    expect(await keeps('/assets/page-AvOMb8FV.js')).toBe('public, max-age=31536000, immutable');
    expect(await keeps('/rig/assets/page-AvOMb8FV.js')).toBe('no-store');
    expect(await keeps('/worlds/one/sources.json')).toBe('no-store');
    expect(await keeps('/rig/')).toBe('no-store');
  });

  test('refuses a rule that it cannot read, and does not pass over it', async () => {
    writeFileSync(
      join(folder, 'vercel.json'),
      JSON.stringify({
        headers: [{ source: '/:page', headers: [] }],
        redirects: [],
      }),
    );
    await expect(serveSite(folder, folder)).rejects.toThrow(
      'vercel.json names "/:page", and tools/build/site.ts cannot read such a pattern yet.',
    );
  });
});

describe('the engine that a page is built from', () => {
  const git = (...words: string[]) => {
    const who = ['-c', 'user.name=a test', '-c', 'user.email=test@example.com'];
    return execFileSync('git', [...who, ...words], { cwd: folder, encoding: 'utf8' }).trim();
  };

  test('is named by its commit, and it is said when something was changed since', () => {
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', undefined);
    git('init', '--quiet');
    cpSync(resolve(import.meta.dirname, 'site.test.ts'), join(folder, 'a-file.ts'));
    git('add', '.');
    git('commit', '--quiet', '-m', 'one');
    const commit = git('rev-parse', 'HEAD');
    expect(commitOf(folder)).toBe(commit);
    writeFileSync(join(folder, 'another-file.ts'), '');
    expect(commitOf(folder)).toBe(`${commit}, and changes that are not committed`);
  });

  test('is told by the host where the host builds', () => {
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', 'a-commit');
    expect(commitOf(folder)).toBe('a-commit');
  });
});
