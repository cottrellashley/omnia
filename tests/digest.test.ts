import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { digestOf } from './digest.ts';
import { randomWholes } from './random.ts';

test('the digest of any words is the one that Node gives', () => {
  const whole = randomWholes(311n);
  for (let length = 0; length < 300; length += 1) {
    const text = Array.from({ length }, () => String.fromCodePoint(whole(32, 0xd7ff))).join('');
    for (const words of [text, 'a'.repeat(length)]) {
      expect(digestOf(words)).toBe(createHash('sha256').update(words).digest('hex'));
    }
  }
});
