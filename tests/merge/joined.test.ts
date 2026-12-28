import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { joined, keepsOut } from '../../tools/merge/joined.ts';

/** A list of ten lines, with some of them changed. */
function lines(changed: Readonly<Record<number, string>> = {}): string {
  return Array.from({ length: 10 }, (_, at) => `${changed[at] ?? `line ${at}`}\n`).join('');
}

let root: string;
const git = (...how: readonly string[]) => execFileSync('git', how, { cwd: root, encoding: 'utf8' }).trim();

/** Makes a branch that goes off from `main` as it stood at first, with these files. */
function branch(name: string, files: Readonly<Record<string, string>>): void {
  git('checkout', '--quiet', '-B', name, 'first');
  for (const [file, text] of Object.entries(files)) writeFileSync(join(root, file), text);
  git('add', '--all');
  git('commit', '--quiet', '--message', name);
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'omnia-joined-'));
  git('init', '--quiet', '--initial-branch', 'main');
  git('config', 'user.name', 'A test');
  git('config', 'user.email', 'test@localhost');
  writeFileSync(join(root, 'one.txt'), lines());
  writeFileSync(join(root, 'two.txt'), lines());
  git('add', '--all');
  git('commit', '--quiet', '--message', 'The first');
  git('tag', 'first');
  branch('top', { 'one.txt': lines({ 0: 'top' }) });
  branch('top-again', { 'one.txt': lines({ 0: 'top-again' }), 'two.txt': lines({ 0: 'top-again' }) });
  branch('end', { 'one.txt': lines({ 9: 'end' }) });
  git('checkout', '--quiet', 'main');
  writeFileSync(join(root, 'two.txt'), lines({ 0: 'main has moved' }));
  git('commit', '--quiet', '--all', '--message', 'main moves');
});
afterAll(() => rmSync(root, { force: true, recursive: true }));

describe('two branches', () => {
  test('join where they change other lines, and no file of the folder is touched', () => {
    const before = git('status', '--porcelain');
    const both = joined(root, 'top', 'end');
    expect('commit' in both && git('show', `${both.commit}:one.txt`)).toBe(
      lines({ 0: 'top', 9: 'end' }).trim(),
    );
    expect(git('status', '--porcelain')).toBe(before);
    expect(git('branch', '--show-current')).toBe('main');
  });

  test('clash in the files where they change the same lines, each named once', () => {
    expect(joined(root, 'top', 'top-again')).toEqual({ clashes: ['one.txt'] });
  });

  test('that are not there are told, and not taken for a clash', () => {
    expect(() => joined(root, 'main', 'nowhere')).toThrow('nowhere');
  });
});

describe('a branch keeps another one out', () => {
  test('if that one joins main now, and would not once the first is in', () => {
    branch('other-end', { 'one.txt': lines({ 9: 'other-end' }) });
    expect(keepsOut(root, 'main', 'end', 'other-end')).toBe(true);
    expect(keepsOut(root, 'main', 'other-end', 'end')).toBe(true);
  });

  test('but not if the two change other lines', () => {
    expect(keepsOut(root, 'main', 'top', 'end')).toBe(false);
  });

  test('and not if that one clashes with main already, because it has to be joined anyway', () => {
    expect(joined(root, 'main', 'top-again')).toEqual({ clashes: ['two.txt'] });
    expect(keepsOut(root, 'main', 'top', 'top-again')).toBe(false);
  });
});
