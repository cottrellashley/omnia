import { type Check, count } from './check.ts';

/** What git leaves where it could not join two sides of a file. It writes each of these seven times over. */
const MARK = /^(<{7}|\|{7}|>{7})( |$)/;

/** The files that people write by hand. A map or a font may hold any bytes. */
const WRITTEN = /\.(css|html|js|json|md|pack|py|ts|txt|wgsl|ya?ml)$/;

/** No file still holds two sides that git could not join. In code the types would tell. On a page nothing else would. */
export const clashes: Check = {
  name: 'clashes',
  run(repository) {
    const files = repository.files.filter((path) => WRITTEN.test(path));
    const faults = files.flatMap((path) => {
      return marksIn(repository.text(path)).map((line) => {
        return `${path}:${line} is a mark that git left where two sides clash. Settle the two, and take out its marks.`;
      });
    });
    return { said: `${count(files.length, 'file')} that people write`, faults };
  },
};

/** The lines that are such a mark, counted from 1. */
function marksIn(text: string): number[] {
  return text.split('\n').flatMap((line, at) => (MARK.test(line) ? [at + 1] : []));
}
