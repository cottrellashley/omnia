/*
 * Numbers as people write them, and how a recipe writes the same. None of these ways is let in. They are known here so
 * that a message can say what to write instead.
 */

const PREFIXES: Readonly<Record<string, number>> = {
  f: 1e-15,
  p: 1e-12,
  n: 1e-9,
  // The sign for a millionth comes as two letters that look alike, and as a plain u where a keyboard has neither.
  µ: 1e-6,
  μ: 1e-6,
  u: 1e-6,
  m: 1e-3,
  c: 1e-2,
  k: 1e3,
  M: 1e6,
  G: 1e9,
  T: 1e12,
  milli: 1e-3,
  centi: 1e-2,
  kilo: 1e3,
};

/** What a field is counted in, as its advice names it, and how people write one of it. */
const COUNTED_IN: readonly (readonly [RegExp, string, number])[] = [
  [/^(?<prefix>[fpnµμumckMGT]|milli|centi|kilo)?(?:m|met(?:re|er)s?)$/, 'metres', 1],
  [/^(?<prefix>[mkMGT]|kilo)?(?:W|watts?)$/, 'watts', 1],
  [/^(?:K|kelvin)$/, 'kelvin', 1],
  [/^(?:°|deg|degrees?)$/, 'degrees', 1],
  [/^(?:%|percent|per cent)$/, 'share', 0.01],
];

const POWER_OF_TEN =
  /^(?:(?<count>.+?)\s*[x×*·]\s*)?10\s*(?:\^|\*\*)\s*\(?(?<power>[+-]?\d+)\)?\s*(?<unit>\D*)$/;
const COUNT_AND_UNIT = /^(?<count>[+-]?\.?\d(?:[\d.,_' ]*\d)?(?:[eE](?<power>[+-]?\d+))?)\s*(?<unit>\D*)$/;

/**
 * What to say to somebody who gave a number in other words: `0,001`, `1.5 x 10^-10`, `1 mm` or `"5"`. The advice of the
 * field names what it is counted in. Nothing comes back where these words hold no number that the field would take.
 */
export function numberMeant(
  given: unknown,
  advice: string,
  keeps: (value: number) => boolean,
): string | undefined {
  if (typeof given !== 'string') return undefined;
  const words = withPlainSigns(given.trim());
  const parts = (POWER_OF_TEN.exec(words) ?? COUNT_AND_UNIT.exec(words))?.groups;
  const { count = '1', power = '0', unit = '' } = parts ?? {};
  const one = sizeOf(unit.trim(), advice);
  const readings = parts && one !== undefined ? digitsMeant(count.replace(/[eE].*$/, '')) : [];
  if (readings.length === 0) return /\d/.test(words) ? alone(advice) : undefined;
  const numbers = readings.map((digits) => written(digits, Number(power), one ?? 1));
  const [first, second] = numbers.filter((number) => keeps(Number(number)));
  if (first === undefined) return undefined;
  if (first === words) return `Write ${first} without quotes.`;
  if (unit !== '') return `A number stands here without a unit. Write ${first}.`;
  if (!count.includes(',')) return `Write ${first}.`;
  return `A number has no commas, and a point before its parts. Write ${[first, ...(second ? [second] : [])].join(' or ')}.`;
}

/** What to say of a number with words round it that nobody here can turn into one of the field. */
function alone(advice: string): string {
  const [, countedIn = 'share'] = COUNTED_IN.find(([, countedIn]) => advice.includes(countedIn)) ?? [];
  if (countedIn === 'share') return 'Write the number alone, in digits.';
  return `Work it out in ${countedIn}, and write the number alone, in digits.`;
}

function withPlainSigns(words: string): string {
  const raised = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  return words
    .replace(/[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (power) => {
      const digits = [...power].map((sign) =>
        sign === '⁻' ? '-' : sign === '⁺' ? '+' : raised.indexOf(sign),
      );
      return `^${digits.join('')}`;
    })
    .replace(/−/g, '-')
    .replace(/[\u00a0\u202f]/g, ' ');
}

/** How much of what the field is counted in one of a unit is, where it is one of that at all. */
function sizeOf(unit: string, advice: string): number | undefined {
  if (unit === '') return 1;
  for (const [pattern, countedIn, one] of COUNTED_IN) {
    const found = advice.includes(countedIn) ? pattern.exec(unit) : null;
    if (found) return one * (PREFIXES[found.groups?.prefix ?? ''] ?? 1);
  }
  return undefined;
}

/** The numbers that some digits can stand for. After one comma, three digits are thousands to some and parts to others. */
export function digitsMeant(count: string): readonly string[] {
  if (/^[+-]?\d*\.?\d*$/.test(count)) return [count];
  // In some languages the point and the comma change places.
  if (/^[+-]?\d{1,3}(?:\.\d{3}){2,}(?:,\d+)?$/.test(count)) {
    return [count.replaceAll('.', '').replace(',', '.')];
  }
  const grouped = /^[+-]?[1-9]\d{0,2}(?<gap>[,_' ])\d{3}(?:\k<gap>\d{3})*(?:\.\d+)?$/.exec(count);
  const isDecimal = /^[+-]?\d*,\d+$/.test(count);
  return [
    ...(grouped ? [count.replace(/[,_' ]/g, '')] : []),
    ...(isDecimal ? [count.replace(',', '.')] : []),
  ];
}

/** A number as a recipe writes it. What was given as a power of ten stays one, so that its author knows it again. */
function written(digits: string, power: number, one: number): string {
  if (one === 1 && power !== 0) return `${digits}e${power}`;
  if (one === 1) return digits;
  // Ten times 0.1 is not quite 1 in a computer, and 15 digits hide that.
  return String(Number((Number(digits) * 10 ** power * one).toPrecision(15))).replace('e+', 'e');
}
