import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { releaseAt } from '../../engine/run/open.ts';
import { stageJourney } from '../../tools/build/snapshot.ts';

test('cooking a changed directory with the same name gives every request a fresh base', () => {
  const root = mkdtempSync(join(tmpdir(), 'local-site-'));
  try {
    const sample = join(root, 'sample'),
      site = join(root, 'site');
    for (const sub of ['pages', 'images', 'matter']) mkdirSync(join(sample, sub), { recursive: true });
    writeFileSync(join(sample, 'journey.json'), '{}');
    writeFileSync(join(sample, 'raw.json'), 'not intended for visitors');
    const page = join(sample, 'pages', 'directory');
    writeFileSync(page, 'before');
    const first = stageJourney(sample, site);
    expect(stageJourney(sample, site)).toBe(first);
    writeFileSync(page, 'after!');
    const second = stageJourney(sample, site);
    expect(second).not.toBe(first);
    const base = join(site, 'cooked', 'sample');
    expect(JSON.parse(readFileSync(join(base, 'journey.json'), 'utf8')).revision).toBe(second);
    for (const [revision, expected] of [
      [first, 'before'],
      [second, 'after!'],
    ] as const) {
      const bundle = join(base, revision, 'sample');
      expect(releaseAt(`https://local.example/cooked/sample/${revision}/sample/`).name).toBe('sample');
      expect(readFileSync(join(bundle, 'pages', 'directory'), 'utf8')).toBe(expected);
      expect(existsSync(join(bundle, 'raw.json'))).toBe(false);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
