/**
 * Random whole numbers that are the same on every run, so that a failure can be looked at again. Each call gives one
 * from `from` up to, and not including, `to`. The recipe is SplitMix64.
 */
export function randomWholes(seed: bigint): (from: number, to: number) => number {
  const cut = (number: bigint) => BigInt.asUintN(64, number);
  let state = seed;
  return (from, to) => {
    state = cut(state + 0x9e3779b97f4a7c15n);
    let mixed = cut((state ^ (state >> 30n)) * 0xbf58476d1ce4e5b9n);
    mixed = cut((mixed ^ (mixed >> 27n)) * 0x94d049bb133111ebn);
    return from + Number((mixed ^ (mixed >> 31n)) % BigInt(to - from));
  };
}
