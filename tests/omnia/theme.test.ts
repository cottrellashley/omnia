import { afterEach, expect, test, vi } from 'vitest';
import { keepTheme, keptTheme } from '../../apps/omnia/theme.ts';

/* The theme that a browser remembers. */

afterEach(() => vi.unstubAllGlobals());

test('is the first of all until one is chosen, and then that one', () => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => kept.set(name, value),
  });
  expect(keptTheme()).toBe('ink');
  keepTheme('nocturne');
  expect(keptTheme()).toBe('nocturne');
  // The local journey reads and writes the same name.
  expect([...kept]).toEqual([['omnia.theme', 'nocturne']]);
  kept.set('omnia.theme', 'a theme of long ago');
  expect(keptTheme()).toBe('ink');
});

test('is the first of all in a browser that keeps nothing', () => {
  const refuses = () => {
    throw new Error('Access is denied.');
  };
  vi.stubGlobal('localStorage', { getItem: refuses, setItem: refuses });
  expect(() => keepTheme('diorama')).not.toThrow();
  expect(keptTheme()).toBe('ink');
});
