"""Has a recipe name drawn pictures again, in the place of the folded files that were made of them.

name_drawn.py <recipe> <name> ...    as in: name_drawn.py content/cosmos/earth.yaml earth/6-3 earth/new-york/7-1925 earth/6-3-times

A name that ends in "-times" is what changes with the date. Any other is colour and ground together. Afterwards:
npm run fold -- content/cosmos"""
import hashlib, os, re, sys

recipe, names = sys.argv[1], set(sys.argv[2:])
folder = os.path.dirname(recipe)
text = open(recipe).read()
done = set()


def named(field, path):
    with open(os.path.join(folder, path), 'rb') as file:
        return f'{field}: {path}', f'{field} hash: "{hashlib.sha256(file.read()).hexdigest()[:32]}"'


def times(found):
    name, gap = found.groups()
    if name not in names: return found.group(0)
    done.add(name)
    return gap.join(named('times', f'{name}.png'))


def ground(found):
    name, gap = found.groups()
    if name not in names: return found.group(0)
    done.add(name)
    return gap.join(named('colour', f'{name}-colour.png') + named('ground', f'{name}-ground.png'))


text = re.sub(r'\btimes: ([\w./-]+?)\.folded(,\s*)times hash: "?[0-9a-f]+"?', times, text)
text = re.sub(r'(?<!times: )\bfolded: ([\w./-]+?)\.folded(,\s*)folded hash: "?[0-9a-f]+"?', ground, text)
open(recipe, 'w').write(text)
print(f'{len(done)} named' + (f', and not found in the recipe: {" ".join(sorted(names - done))}' if names - done else ''))
