import { type Node, type SourceFile, SyntaxKind } from 'typescript/ast';
import { API } from 'typescript/sync';

/** The files that hold code, which TypeScript's own parser reads. */
export const CODE = /\.[cm]?[jt]sx?$/;

let parser: API | undefined;
const read = new Map<string, SourceFile>();

/** The syntax of one file of code. Several checks ask for the same file, so it is read once. */
export function syntaxOf(path: string, text: string): SourceFile {
  const key = `${path}\0${text}`;
  let file = read.get(key);
  if (file === undefined) {
    parser ??= new API();
    file = parser.createSourceFile(`/${path}`, text).sourceFile;
    read.set(key, file);
  }
  return file;
}

/** A piece of syntax and everything inside it, from the outside in. */
export function* allOf(node: Node): Generator<Node> {
  yield node;
  const inside: Node[] = [];
  node.forEachChild((child) => {
    inside.push(child);
  });
  for (const child of inside) yield* allOf(child);
}

/** The line that a piece of syntax starts on, counted from 1. */
export function lineOf(file: SourceFile, node: Node): number {
  return file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
}

const QUOTED = new Set([
  SyntaxKind.StringLiteral,
  SyntaxKind.NoSubstitutionTemplateLiteral,
  SyntaxKind.TemplateHead,
  SyntaxKind.TemplateMiddle,
  SyntaxKind.TemplateTail,
  SyntaxKind.JsxText,
]);

/** The words of a piece of quoted text, or undefined if it is not quoted text. */
export function quotedText(node: Node): string | undefined {
  return QUOTED.has(node.kind) && 'text' in node ? String(node.text) : undefined;
}
