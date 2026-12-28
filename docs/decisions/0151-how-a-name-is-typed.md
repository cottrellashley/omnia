# D-0151: What a person types when looking for a name

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent on the build
- Raised by: the review of the cook. "Lodz" did not find "Łódź", and "Tromso" did not find "Tromsø"

## Decision

A name and what a person types are both written in one plain form before they are compared. The form is made in three steps.

1. **Small letters, taken apart.** A letter with an accent becomes a letter and an accent. A wide or a joined letter becomes the plain ones.
2. **Accents go.** So do the points over and under the letters of Hebrew and Arabic, which most writing leaves out. The marks of Hindi, Thai and other scripts stay, because two names may differ in nothing else.
3. **Letters that Unicode does not take apart become what a person types in their place.** Ł becomes l, ø becomes o, đ and ð become d, ı becomes i, ß becomes ss, æ becomes ae, œ becomes oe, and þ becomes th. The same goes for the letters with hooks of West Africa, for the Greek letter that ends a word, and for the curly apostrophes and long dashes that a phone writes.

The list is `PLAIN` in `contract/directory.ts`. The index of names is sorted by this form, so the cook and the search must both use the one function `asTyped`.

## Why

- Unicode takes "É" apart into a letter and an accent. It does not take "Ł" apart, because it counts the stroke as a part of the letter. So taking accents off does not help there.
- Few keyboards have these letters. Whoever does not find a town by the letters at hand takes it that the town is missing.

## What it gives up

- Two names that differ only in such a letter come out equal, as "Énée" and "Enee" did before. Both are then found, and the person picks.
- ö and ø both become o. Whoever types "oe" for them, as German and Danish do, does not find the name. A recipe can give that spelling as a second name.
- Only the scripts in the list were looked at. A letter of another one stays as it is, and is found by whoever types it.

## What it changes

`contract/directory.ts`, and the text of [D-0032](0032-the-directory-cover-and-the-record.md) on how a name is looked for. The form of a page is the same. The order of the names in an index changes for a world that has such names.

## How it is tested

`tests/contract/directory.test.ts` holds a list of names against what a person types, with each kind that is named above. It also holds that names which differ in a letter stay apart, and that the plain form of a plain form is itself.
