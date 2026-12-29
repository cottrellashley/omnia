"""Runs the programs that wrote recipes of content/matter, and says where a recipe says something else than they do today.

python3 tools/matter/compare.py             all of them
python3 tools/matter/compare.py ice rock    only these

A recipe is what counts. Somebody may have changed it by hand since, and then this names the place.
"""
import os, subprocess, sys, tempfile
import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
CONTENT = os.path.join(HERE, '..', '..', 'content', 'matter')


def number(value):
    """A number as it is meant. YAML reads 1e-3 as a word."""
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        return None
    try:
        return float(value)
    except ValueError:
        return None


def differ(one, other, way=''):
    """The first place where two recipes differ, or nothing."""
    if isinstance(one, dict) and isinstance(other, dict):
        for key in [*one, *(k for k in other if k not in one)]:
            if key not in one or key not in other:
                return f'{way}/{key} stands in one of them only'
            found = differ(one[key], other[key], f'{way}/{key}')
            if found:
                return found
        return None
    if isinstance(one, list) and isinstance(other, list):
        if len(one) != len(other):
            return f'{way} has {len(one)} entries here and {len(other)} there'
        return next((d for d in (differ(a, b, f'{way}/{i}') for i, (a, b) in enumerate(zip(one, other))) if d), None)
    a, b = number(one), number(other)
    if a is not None and b is not None:
        return None if abs(a - b) <= 1e-6 * max(abs(a), abs(b)) else f'{way} is {one} here and {other} there'
    return None if one == other else f'{way} is {str(one)[:60]!r} here and {str(other)[:60]!r} there'


def recipes(path):
    """Each recipe of a file by the kind of thing that it tells of and its name."""
    found = {}
    for recipe in yaml.safe_load_all(open(path)):
        if recipe:
            kind = next(iter(recipe))
            found[f'{kind} {recipe[kind]}'] = recipe
    return found


def main():
    folders = sys.argv[1:] or sorted(d for d in os.listdir(HERE) if os.path.exists(os.path.join(HERE, d, 'make.py')))
    for name in folders:
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, f'{name}.yaml')
            ran = subprocess.run([sys.executable, os.path.join(HERE, name, 'make.py'), path], capture_output=True, text=True)
            if ran.returncode:
                print(f'{name}: its program stopped.\n{ran.stderr[-600:]}')
                continue
            written, kept = recipes(path), recipes(os.path.join(CONTENT, f'{name}.yaml'))
        for one in written:
            found = differ(kept[one], written[one]) if one in kept else 'stands in the program only'
            if found:
                print(f'{name}: {one}: {found}')
        for one in kept:
            if one not in written:
                print(f'{name}: {one}: stands in content/matter only')
        print(f'{name}: {len(written)} recipes compared.')


main()
