/** Some values, each kept once, in the order in which they came. Whoever writes rows says only which of them it means. */
export class Once<Value> {
  readonly values: Value[] = [];
  readonly #places = new Map<string, number>();

  placeOf(value: Value): number {
    const written = JSON.stringify(value);
    const known = this.#places.get(written);
    if (known !== undefined) return known;
    this.#places.set(written, this.values.length);
    return this.values.push(value) - 1;
  }
}
