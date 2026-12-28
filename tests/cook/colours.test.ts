import { expect, test } from 'vitest';
import { lightAt, type Mixed, mixed } from '../../cook/specimen/colours.ts';
import { randomWholes } from '../random.ts';

/* The rule of sRGB as the standard writes it, with its powers. The cook may use none, so it takes a way of its own. */

function lightOf(number: number): number {
  return number <= 0.04045 ? number / 12.92 : ((number + 0.055) / 1.055) ** 2.4;
}

function numberOf(light: number): number {
  return light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055;
}

const inDigits = (number: number) => number.toString(16).padStart(2, '0');
const grey = (number: number) => `#${inDigits(number).repeat(3)}`;
const partOf = (colour: string, at: number) => Number.parseInt(colour.slice(at, at + 2), 16) / 255;

test('each number of a colour gives as much light as the rule says', () => {
  for (let number = 0; number <= 255; number += 1) {
    const [light, truth] = [lightAt(number / 255), lightOf(number / 255)];
    expect(Math.abs(light - truth)).toBeLessThanOrEqual(1e-14 * truth);
  }
  expect([lightAt(0), lightAt(1)]).toEqual([0, 1]);
});

test('a colour by itself comes out as it went in, and so does one that is mixed with itself', () => {
  for (let number = 0; number <= 255; number += 1) {
    expect(mixed([{ wash: grey(number), share: 1 }])).toBe(grey(number));
    const [half, rest] = [0.3, 0.7].map((share) => ({ wash: grey(number), share })) as [Mixed, Mixed];
    expect(mixed([half, rest])).toBe(grey(number));
  }
  expect(mixed([{ wash: '#C63A2c', share: 1 }])).toBe('#c63a2c');
});

test('black and white give the grey that gives back half of the light, and not the one halfway on the screen', () => {
  const half = [
    { wash: '#000000', share: 0.5 },
    { wash: '#ffffff', share: 0.5 },
  ];
  expect(mixed(half)).toBe('#bcbcbc');
});

test('no digit of any mixture differs from what the rule gives', () => {
  const random = randomWholes(24n);
  for (let round = 0; round < 5000; round += 1) {
    const parts = Array.from({ length: random(1, 6) }, () => random(1, 1000));
    const all = parts.reduce((sum, part) => sum + part, 0);
    const colours = parts.map((part): Mixed => {
      const wash = `#${[0, 0, 0].map(() => inDigits(random(0, 256))).join('')}`;
      return { wash, share: part / all };
    });
    const truth = [1, 3, 5].map((at) => {
      const light = colours.reduce((sum, { wash, share }) => sum + lightOf(partOf(wash, at)) * share, 0);
      return inDigits(Math.round(255 * numberOf(light)));
    });
    expect(mixed(colours)).toBe(`#${truth.join('')}`);
  }
});
