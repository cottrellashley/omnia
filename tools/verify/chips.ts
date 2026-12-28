import { type Check, count } from './check.ts';
import { withoutComments } from './syntax.ts';

/** Functions that a real chip was seen to get wrong, though the browser takes them. Each comes with what to use instead. */
const WRONG: ReadonlyMap<string, string> = new Map(
  ['pack4x8unorm', 'pack4x8snorm', 'pack2x16unorm', 'pack2x16snorm'].map((name) => [
    name,
    'Where a pass writes its answer into a picture of whole numbers, Apple’s chips lose it. ' +
      'Round and shift by hand, as in_quarters does in kit/shaders/filled.wgsl.',
  ]),
);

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
    const said = `${count(files.length, 'shader')}, for ${count(WRONG.size, 'function')} that a chip gets wrong`;
    return { said, faults };
  },
};

interface Wrong {
  readonly name: string;
  readonly line: number;
  readonly why: string;
}

export function wrongIn(path: string, text: string): Wrong[] {
  const lines = withoutComments(path, text).split('\n');
  return lines.flatMap((words, at) =>
    [...WRONG]
      .filter(([name]) => new RegExp(`\\b${name}\\s*\\(`).test(words))
      .map(([name, why]) => ({ name, line: at + 1, why })),
  );
}
