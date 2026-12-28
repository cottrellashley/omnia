import { isRegularExpressionLiteral } from 'typescript/ast';
import { type Check, count } from './check.ts';
import { isIn, namesOf } from './repository.ts';
import { allOf, CODE, lineOf, quotedText, syntaxOf, withoutComments } from './syntax.ts';

/** The folders that know kinds of thing, and never particular things. */
const NAMELESS = ['engine', 'cook', 'contract', 'kit'];

const DATA = /\.(?:json|ya?ml|pack)$/;

/** No id from the block stands in the code. Every id in the block starts with `block:`. */
export const ids: Check = {
  name: 'ids',
  run(repository) {
    const files = repository.files.filter(
      (path) => isIn(NAMELESS, path) && (CODE.test(path) || DATA.test(path)),
    );
    const faults = files.flatMap((path) =>
      idsIn(path, repository.text(path)).map(
        ({ id, line }) =>
          `${path}:${line} names "${id}", an id from the block. The engine knows kinds, and never things. ` +
          'Take the id from a recipe or from the view.',
      ),
    );
    const said =
      files.length === 0
        ? `nothing to scan yet: no code in ${namesOf(NAMELESS, 'or')}`
        : `${count(files.length, 'file')} in ${namesOf(NAMELESS, 'and')}`;
    return { said, faults };
  },
};

interface Id {
  readonly id: string;
  readonly line: number;
}

const AN_ID = String.raw`(?<![\w-])block:[\p{L}\p{N}./_-]+`;

export function idsIn(path: string, text: string): Id[] {
  if (!CODE.test(path)) {
    const lines = withoutComments(path, text).split('\n');
    return lines.flatMap((line, at) => find(AN_ID, line, at + 1));
  }
  const file = syntaxOf(path, text);
  return [...allOf(file)].flatMap((node) => {
    // The prefix at the end of a quoted piece is refused as well, because an id is being put together there.
    const quoted = quotedText(node);
    if (quoted !== undefined) return find(`${AN_ID}|(?<![\\w-])block:$`, quoted, lineOf(file, node));
    // A pattern may say what any id looks like, as /^block:[a-z]+$/ does. It may not name one.
    return isRegularExpressionLiteral(node) ? find(AN_ID, node.text, lineOf(file, node)) : [];
  });
}

function find(pattern: string, text: string, line: number): Id[] {
  return [...text.matchAll(new RegExp(pattern, 'gu'))].map(([id]) => ({ id, line }));
}
