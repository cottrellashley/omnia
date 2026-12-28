/** What a check answers: a value that is sound, or what is wrong with it in plain words. */
export type Checked<Value> =
  | { readonly value: Value; readonly fault?: undefined }
  | { readonly value?: undefined; readonly fault: string };

/** The longest that a value is shown in full. */
const LONGEST = 80;

/** A value just as it was given, so that whoever gave it can find it: 1250, or "120-13", or missing. */
export function shown(value: unknown): string {
  if (value === undefined) return 'missing';
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  const whole = JSON.stringify(value);
  return whole.length > LONGEST ? `${whole.slice(0, LONGEST)} and so on` : whole;
}

/** A count as a message writes it: 86,400. */
export function withCommas(count: number): string {
  return count.toLocaleString('en');
}

/** A length to so many digits, in kilometres where that reads well: 879.6 km, 37 m, 8.8e26 m, 1.6e-35 m. */
export function lengthInWords(metres: number, digits = 4): string {
  const short = Number(metres.toPrecision(digits));
  if (short >= 1e10) return `${short.toExponential().replace('+', '')} m`;
  const [amount, unit] = short >= 1e4 ? [short / 1000, 'km'] : [short, 'm'];
  return `${amount >= 1 ? amount.toLocaleString('en', { maximumFractionDigits: 20 }) : amount} ${unit}`;
}
