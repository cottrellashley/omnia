import { expect, test } from 'vitest';
import { Slots } from '../../engine/gpu/slots.ts';
import { randomWholes } from '../random.ts';

test('a pool gives each of its slots once, and then none', () => {
  const slots = new Slots(3);
  expect([slots.take(), slots.take(), slots.take(), slots.take()]).toEqual([0, 1, 2, undefined]);
  slots.giveBack(1);
  expect([slots.free, slots.take(), slots.free]).toEqual([1, 1, 0]);
});

test('10,000 random takes and returns never give a slot that somebody holds', () => {
  const random = randomWholes(7n);
  const slots = new Slots(20);
  const held = new Set<number>();
  for (let step = 0; step < 10_000; step += 1) {
    if (random(0, 2) === 0) {
      const slot = slots.take();
      if (held.size === 20) expect(slot).toBeUndefined();
      else {
        expect(slot).toBeGreaterThanOrEqual(0);
        expect(slot).toBeLessThan(20);
        expect(held).not.toContain(slot);
        held.add(slot as number);
      }
    } else if (held.size > 0) {
      const slot = [...held][random(0, held.size)] as number;
      held.delete(slot);
      slots.giveBack(slot);
    }
    expect(slots.free).toBe(20 - held.size);
  }
});

test.for([1, 7])('slot %s is not taken back from somebody who does not hold it', (slot) => {
  const slots = new Slots(4);
  slots.take();
  expect(() => slots.giveBack(slot)).toThrow(`Slot ${slot} was given back, and nobody had taken it.`);
});
