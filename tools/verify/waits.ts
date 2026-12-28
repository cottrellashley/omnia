import {
  type Identifier,
  isAsExpression,
  isAwaitExpression,
  isBlock,
  isCallExpression,
  isElementAccessExpression,
  isFunctionLike,
  isIdentifier,
  isNonNullExpression,
  isParenthesizedExpression,
  isPropertyAccessExpression,
  isQualifiedName,
  isSatisfiesExpression,
  isShorthandPropertyAssignment,
  isSourceFile,
  isVariableDeclarationList,
  type Node,
  NodeFlags,
  SyntaxKind,
} from 'typescript/ast';
import { type Check, count } from './check.ts';
import { isIn, namesOf } from './repository.ts';
import { allOf, CODE, lineOf, quotedText, syntaxOf } from './syntax.ts';

const ENGINE = ['engine'];

/** Where a picture is worked out, in the same turn in which it is drawn. */
const WORKED_OUT = ['engine/plan', 'engine/brain', 'engine/load'];

/** The one folder among them that may take its time, because a worker of its own runs it. */
const FETCHER = ['engine/load/fetcher'];

/** What can hold up the thread that calls it, each with what to use in its place. */
const HOLDS_UP: ReadonlyMap<string, string> = new Map([
  ['Atomics.wait', 'Use a message from the other thread, or Atomics.waitAsync.'],
  ['XMLHttpRequest', 'Use fetch, in engine/load/fetcher.'],
  ['FileReaderSync', 'Use the arrayBuffer method of the file.'],
  ['importScripts', 'Use an import at the top of the file.'],
  ...['alert', 'confirm', 'prompt'].map(
    (name) => [name, 'Send the page a message, and let the page show it.'] as const,
  ),
]);

const NAMES = new Set(['XMLHttpRequest', 'FileReaderSync', 'importScripts']);
/** Plain words that anything may be called by, so only a call of the browser's own is refused. */
const DIALOGS = new Set(['alert', 'confirm', 'prompt']);
const ATOMICS = new Set(['Atomics']);
const PROMISE = new Set(['Promise']);
/** What everything that the browser gives is a part of. */
const WINDOW = new Set(['window', 'self', 'globalThis']);

const PIPELINES = new Set(['createRenderPipeline', 'createComputePipeline']);
const ANSWERS = new Set(['then', 'catch', 'finally']);

/** Nothing on the path of a picture waits: not on the network, not on a shader and not on the chip. */
export const waits: Check = {
  name: 'waits',
  run(repository) {
    const files = repository.files.filter((path) => isIn(ENGINE, path) && CODE.test(path));
    const faults = files.flatMap((path) =>
      waitsIn(path, repository.text(path)).map(
        ({ what, line, why }) => `${path}:${line} uses ${what}, ${why}`,
      ),
    );
    const said =
      files.length === 0
        ? `nothing to scan yet: no code in ${namesOf(ENGINE, 'or')}`
        : `${count(files.length, 'file')} in ${namesOf(ENGINE, 'and')}, ${files.filter(isWorkedOut).length} of them where a picture is worked out`;
    return { said, faults };
  },
};

interface Wait {
  readonly what: string;
  readonly line: number;
  /** Why it is refused, and what to do. */
  readonly why: string;
}

/** Every place in a file of the engine that a picture could wait for. */
export function waitsIn(path: string, text: string): Wait[] {
  const file = syntaxOf(path, text);
  const found = new Map<string, Wait>();
  for (const node of allOf(file)) {
    for (const [what, at, why] of [...holdsUp(node), ...(isWorkedOut(path) ? answeredLater(node) : [])]) {
      const line = lineOf(file, at);
      // One line often holds several, such as an async function that gives a Promise. They are mended together.
      const key = `${line} ${why}`;
      if (!found.has(key)) found.set(key, { what, line, why });
    }
  }
  return [...found.values()].sort((one, other) => one.line - other.line);
}

function isWorkedOut(path: string): boolean {
  return isIn(WORKED_OUT, path) && !isIn(FETCHER, path);
}

type Refused = readonly [what: string, at: Node, why: string];

/** What makes the next picture late, wherever in the engine it stands. */
function* holdsUp(node: Node): Generator<Refused> {
  const taken = takenBy(node);
  if (taken && PIPELINES.has(taken.name)) {
    yield [
      taken.name,
      taken.at,
      `and the next picture waits until that shader is built. Use ${taken.name}Async, and draw with the plain look ` +
        'of the kind until it is there.',
    ];
  }
  const isAtomicsWait = taken?.name === 'wait' && browsersOwn(taken.from, ATOMICS) !== undefined;
  const dialog = isCallExpression(node) ? browsersOwn(node.expression, DIALOGS) : undefined;
  const what = isAtomicsWait ? 'Atomics.wait' : (dialog ?? named(node, NAMES));
  if (what === undefined) return;
  yield [
    what,
    taken?.at ?? node,
    `which can hold up its whole thread, and the next picture with it. ${HOLDS_UP.get(what)}`,
  ];
}

const LATER =
  'where a picture is worked out and nothing may be answered later. Take what is there now, and leave what takes ' +
  'time to engine/load/fetcher, a worker of its own, or to engine/gpu.';

/** What is answered later, which is refused only where a picture is worked out. */
function* answeredLater(node: Node): Generator<Refused> {
  if (node.kind === SyntaxKind.AsyncKeyword) yield ['an async function', node, LATER];
  // The word stands alone in `for await`, and is only a mark on the names in `await using`.
  const awaits = isAwaitExpression(node) || node.kind === SyntaxKind.AwaitKeyword;
  const awaitsEnd =
    isVariableDeclarationList(node) && (node.flags & NodeFlags.AwaitUsing) === NodeFlags.AwaitUsing;
  if (awaits || awaitsEnd) yield ['await', node, LATER];
  if (named(node, PROMISE)) yield ['Promise', node, LATER];
  const called = isCallExpression(node) ? takenBy(plain(node.expression)) : undefined;
  if (called && ANSWERS.has(called.name)) yield [`.${called.name}()`, called.at, LATER];
}

/** One thing that is taken from another: `wait` from `Atomics`, in `Atomics.wait` and in `Atomics['wait']`. */
interface Taken {
  readonly name: string;
  /** Where the name stands. In a chain of calls that is often a line of its own. */
  readonly at: Node;
  readonly from: Node;
}

function takenBy(node: Node): Taken | undefined {
  if (isPropertyAccessExpression(node)) return { name: node.name.text, at: node.name, from: node.expression };
  if (isQualifiedName(node)) return { name: node.right.text, at: node.right, from: node.left };
  if (!isElementAccessExpression(node)) return undefined;
  const name = quotedText(node.argumentExpression);
  return name === undefined ? undefined : { name, at: node.argumentExpression, from: node.expression };
}

/** The name, if this piece of syntax says it and means what the browser gives. */
function named(node: Node, names: ReadonlySet<string>): string | undefined {
  const says = isIdentifier(node) ? !isPartOf(node) : takenBy(node) !== undefined;
  return says ? browsersOwn(node, names) : undefined;
}

/** Whether a word only names a part of something else, as `alert` does in `{ alert: 1 }` and in `lamp.alert`. */
function isPartOf(word: Identifier): boolean {
  const { parent } = word;
  if (isQualifiedName(parent)) return parent.right === word;
  return 'name' in parent && parent.name === word && !isShorthandPropertyAssignment(parent);
}

/** Which of these names of the browser an expression stands for: said alone, or as a part of the window. */
function browsersOwn(node: Node, names: ReadonlySet<string>): string | undefined {
  const bare = plain(node);
  if (isIdentifier(bare)) return names.has(bare.text) && !isOfTheFile(bare) ? bare.text : undefined;
  const taken = takenBy(bare);
  return taken && names.has(taken.name) && browsersOwn(taken.from, WINDOW) ? taken.name : undefined;
}

/** An expression without its brackets, and without what is said of its type. */
function plain(node: Node): Node {
  const isWrapped =
    isParenthesizedExpression(node) ||
    isAsExpression(node) ||
    isSatisfiesExpression(node) ||
    isNonNullExpression(node);
  return isWrapped ? plain(node.expression) : node;
}

/** What gives a name to something of the file's own. */
const GIVES_A_NAME = new Set([
  SyntaxKind.VariableDeclaration,
  SyntaxKind.Parameter,
  SyntaxKind.BindingElement,
  SyntaxKind.FunctionDeclaration,
  SyntaxKind.ClassDeclaration,
  SyntaxKind.ImportClause,
  SyntaxKind.ImportSpecifier,
  SyntaxKind.NamespaceImport,
]);

/** Whether the file itself has given the name to something, there where the name is used. */
function isOfTheFile(used: Identifier): boolean {
  return [...allOf(used.getSourceFile())].some((node) => {
    if (!GIVES_A_NAME.has(node.kind) || !('name' in node)) return false;
    const { name } = node as { readonly name?: Node };
    if (name === undefined || !isIdentifier(name) || name.text !== used.text) return false;
    const { pos, end } = whereKnown(node.parent);
    return pos <= used.pos && used.end <= end;
  });
}

/** The piece of a file in which a name is known. */
function whereKnown(node: Node): Node {
  return isFunctionLike(node) || isBlock(node) || isSourceFile(node) ? node : whereKnown(node.parent);
}
