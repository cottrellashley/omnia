/** An element that the page is made with. */
export function byId<Kind extends HTMLElement>(id: string): Kind {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`The page has lost its "${id}".`);
  return found as Kind;
}

/** Writes words into a line of the page, where they are other ones than it has. */
export function write(line: HTMLElement, words: string): void {
  if (line.textContent !== words) line.textContent = words;
}

/** Leaves so many elements in another one, and gives them. The ones that are there stay. */
export function fitted<Kind extends HTMLElement>(
  within: HTMLElement,
  count: number,
  make: () => Kind,
): readonly Kind[] {
  while (within.childElementCount > count) within.lastElementChild?.remove();
  while (within.childElementCount < count) within.append(make());
  return [...within.children] as Kind[];
}
