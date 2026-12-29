import { type Check, count } from './check.ts';
import { withoutComments } from './syntax.ts';

/** What a real chip was seen to get wrong, though the browser takes it. */
interface Trap {
  readonly name: string;
  /** How a shader looks that falls into it. */
  readonly found: RegExp;
  /** What happens there, and what to write instead. */
  readonly why: string;
}

const PACKS = ['pack4x8unorm', 'pack4x8snorm', 'pack2x16unorm', 'pack2x16snorm'].map(
  (name): Trap => ({
    name,
    found: called(name),
    why:
      'Where a pass writes its answer into a picture of whole numbers, Apple’s chips lose it. ' +
      'Round and shift by hand, as in_quarters does in kit/shaders/filled.wgsl.',
  }),
);

/** These grow as powers of e, or are made of such powers. So what goes into them is held down, and nothing else goes in. */
const POWERS = ['tanh', 'sinh', 'cosh'].map(
  (name): Trap => ({
    name,
    found: called(name, '(?!\\s*clamp\\s*\\()'),
    why:
      'A power of e soon gets too large for a chip. On Apple’s chips tanh(x) is 1 up to 43, 0 at 44, and no number at all ' +
      'from 45 on, which turns the pixel black. Give it a clamp and nothing else, as part_below does in ' +
      'engine/stages/space/gas.wgsl.',
  }),
);

const TRAPS: readonly Trap[] = [...PACKS, ...POWERS];

function called(name: string, on = ''): RegExp {
  return new RegExp(`\\b${name}\\s*\\(${on}`, 'g');
}

/** No shader uses what a chip gets wrong. The software chip gets it right, so no test that draws would tell. */
export const chips: Check = {
  name: 'chips',
  run(repository) {
    const files = repository.files.filter((path) => path.endsWith('.wgsl'));
    const faults = files.flatMap((path) =>
      wrongIn(path, repository.text(path)).map(({ name, line, why }) => {
        return `${path}:${line} uses ${name}. ${why}`;
      }),
    );
    const said = `${count(files.length, 'shader')}, for ${count(TRAPS.length, 'function')} that a chip gets wrong`;
    return { said, faults };
  },
};

interface Wrong {
  readonly name: string;
  readonly line: number;
  readonly why: string;
}

export function wrongIn(path: string, text: string): Wrong[] {
  const words = withoutComments(path, text);
  return TRAPS.flatMap(({ name, found, why }) =>
    [...words.matchAll(found)].map(({ index }) => {
      return { name, line: words.slice(0, index).split('\n').length, why };
    }),
  );
}
