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
