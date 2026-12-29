"""
Softens the loud colours that a map gives to some walls and roofs, in the files of a ground that is finished.

    python tools/gather/calm.py <folder or file> ...

In the sun a wall looks brighter than its colour, so a pure red looks like a toy. A colour may be as strong as LET, and
one as warm as brick by WARM more. What is stronger goes toward its own grey until it is not. The files are changed in
place, and a second run changes nothing. No step of gather.py calls this yet.
"""

import json
import re
import sys
from pathlib import Path

LET, WARM = 0.2, 0.16
COLOUR = re.compile(r'("(?:wall|roof) colour": ?")(#[0-9a-fA-F]{6})"')


def warmth(red, green, blue):
    """How far a colour is one of brick, from 0 to 1."""
    top, low = max(red, green, blue), min(red, green, blue)
    if top == low:
        return 0.0
    if top == red:
        hue = 60 * (((green - blue) / (top - low)) % 6)
    elif top == green:
        hue = 60 * ((blue - red) / (top - low) + 2)
    else:
        hue = 60 * ((red - green) / (top - low) + 4)
    hue = hue - 360 if hue > 180 else hue
    return max(0.0, min(1.0, (hue + 25) / 30, (55 - hue) / 20))


def calm(colour):
    """The colour itself, or a softer one where it is too strong."""
    red, green, blue = (int(colour[at : at + 2], 16) / 255 for at in (1, 3, 5))
    strong = max(red, green, blue) - min(red, green, blue)
    let = LET + WARM * warmth(red, green, blue)
    if strong <= let + 0.006:
        return colour.lower()
    grey = 0.299 * red + 0.587 * green + 0.114 * blue
    softer = (grey + let / strong * (one - grey) for one in (red, green, blue))
    return "#" + "".join(f"{max(0, min(255, round(255 * one))):02x}" for one in softer)


def files_in(asked):
    return sorted(Path(asked).rglob("*.json")) if Path(asked).is_dir() else [Path(asked)]


if __name__ == "__main__":
    for path in (path for asked in sys.argv[1:] for path in files_in(asked)):
        before = path.read_text(encoding="utf8")
        after = COLOUR.sub(lambda found: f'{found[1]}{calm(found[2])}"', before)
        changed = sum(one != other for one, other in zip(COLOUR.findall(before), COLOUR.findall(after)))
        if changed:
            json.loads(after)
            path.write_text(after, encoding="utf8")
        print(f"{path}: {changed} colours are softer")
