/**
 * A reviewed expansion of inert data into ordinary recipes. Run only when reading the world.
 * A kind has no need to know its file name, its neighbours, the date of the build or the screen.
 */
export type Kind = (part: Contribution) => readonly object[];

export interface Contribution {
  readonly of: string;
  /** A stable name under the module and part, independent of file names, order and dates. */
  id(local: string): string;
  readonly evidence: readonly { readonly source: string; readonly sure: string }[];
  /** A private copy of shared data, resolved by library/key. Never a file name. */
  asset?(name: string): unknown;
  readonly data: unknown;
}

export function fields(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a record.');
  for (const field of Object.keys(value)) {
    if (!allowed.includes(field)) throw new Error(`Unknown field "${field}".`);
  }
  return value as Record<string, unknown>;
}

export function finite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Expected a finite number.');
  return value;
}

export function words(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Expected non-empty text.');
  return value;
}

export function keyOf(value: unknown): string {
  const text = words(value);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text)) throw new Error(`Invalid key "${text}".`);
  return text;
}

export function items(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('Expected a list.');
  return value;
}

export function point(value: unknown): [number, number] {
  const row = items(value);
  const x = finite(row[0]);
  const y = finite(row[1]);
  if (row.length !== 2 || Math.abs(x) > 180 || Math.abs(y) > 90)
    throw new Error('Give longitude and latitude in degrees.');
  return [x, y];
}

export function year(value: unknown): number {
  const y = finite(value);
  if (!Number.isSafeInteger(y)) throw new Error('Give a whole year.');
  return y;
}
