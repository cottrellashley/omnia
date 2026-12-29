"""Writes samples of matter as recipes: pieces, forms and copies, each number with as many digits as it needs."""
import math
import numpy as np

UM, NM, MM = 1e-6, 1e-9, 1e-3
WIDTH = 110  # As long as a line of a recipe may be.
FINE = 1e-7  # How far a corner of a solid may be off, as a share of the solid's radius.


def num(value, digits=4):
    value = float(value)
    if value == 0:
        return "0"
    text = f"{value:.{digits}g}"
    if "e" in text:
        mantissa, power = text.split("e")
        text = f"{mantissa}e{int(power)}"
    elif abs(value) < 1e-3:
        text = f"{value:.{digits - 1}e}"
        mantissa, power = text.split("e")
        if "." in mantissa:
            mantissa = mantissa.rstrip("0").rstrip(".")
        text = f"{mantissa}e{int(power)}"
    return text


def point(place, scale=1.0, digits=4):
    return "[" + ", ".join(num(part * scale, digits) for part in place) + "]"


def corners_of(corners, scale):
    """The corners of a solid, told as finely as its size asks for: its sides have to be flat to a millionth of its radius."""
    corners = np.array(corners, float) * scale
    radius = np.linalg.norm(corners - corners.mean(axis=0), axis=1).max()
    digits = round(-math.log10(radius * FINE))

    def told(value):
        value = round(float(value), digits)
        if value == 0:
            return "0"
        text = f"{value:.{max(0, digits + math.floor(math.log10(abs(value))))}e}"
        mantissa, power = text.split("e")
        if "." in mantissa:
            mantissa = mantissa.rstrip("0").rstrip(".")
        return f"{mantissa}e{int(power)}"

    return ["[" + ", ".join(told(part) for part in corner) + "]" for corner in corners]


def form(kind, inner, look):
    """One form of a piece, in as few letters as the form of the recipes allows."""
    in_one = f"      - {{ {kind}: {inner}, {look} }}"
    if len(in_one) <= WIDTH:
        return [in_one]
    return [f"      - {kind}: {inner}", *(f"        {part}" for part in look.said)]


class Look:
    """How the outside of a form looks."""

    def __init__(self, wash, rough=None, clear=None, glow=None, look=None, wide=None):
        self.said = [f'wash: "{wash}"']
        for name, value in (("rough", rough), ("clear", clear), ("glow", glow)):
            if value is not None:
                self.said.append(f"{name}: {num(value)}")
        if look:
            self.said.append(f"look: {look}")
        if wide:
            self.said.append(f"wide: {num(wide)}")

    def __str__(self):
        return ", ".join(self.said)


class Piece:
    def __init__(self, name, scale, **more):
        self.name, self.scale, self.more = name, scale, more
        self.forms, self.copies = [], []

    def ball(self, at, radius, look):
        s = self.scale
        self.forms += form("ball", f"{{ at: {point(at, s)}, radius: {num(radius * s)} }}", look)
        return self

    def egg(self, start, end, radius, look):
        s = self.scale
        self.forms += form("egg", f"{{ from: {point(start, s)}, to: {point(end, s)}, radius: {num(radius * s)} }}", look)
        return self

    def rod(self, start, end, radius, look, last=None):
        s = self.scale
        last = "" if last is None else f", end: {num(last * s)}"
        self.forms += form("rod", f"{{ from: {point(start, s)}, to: {point(end, s)}, radius: {num(radius * s)}{last} }}", look)
        return self

    def solid(self, corners, look):
        s = self.scale
        digits = self.more.get("digits")
        told = [point(corner, s, digits) for corner in corners] if digits else corners_of(corners, s)
        self.forms += ["      - solid:", "          corners:", *(f"            - {corner}" for corner in told), *(f"        {part}" for part in look.said)]
        return self

    def block(self, box, worn, look, seed=1, broken=None):
        s = self.scale
        broken = "" if broken is None else f", broken: {num(broken * s)}"
        self.forms += form("block", f"{{ box: {point(box, s)}, worn: {num(worn * s)}{broken}, seed: {seed} }}", look)
        return self

    def thread(self, through, radius, look, last=None, closed=False):
        s = self.scale
        told = ", ".join(point(place, s) for place in through)
        more = "" if last is None else f", end: {num(last * s)}"
        more += ", closed: true" if closed else ""
        self.forms += form("thread", f"{{ through: [{told}], radius: {num(radius * s)}{more} }}", look)
        return self

    def tangle(self, within, length, bend, radius, look, seed=1, long=None):
        s = self.scale
        long = "" if long is None else f", long: {num(long * s)}"
        self.forms += form("tangle", f"{{ within: {num(within * s)}{long}, length: {num(length * s)}, bend: {num(bend * s)}, radius: {num(radius * s)}, seed: {seed} }}", look)
        return self

    def dots(self, count, look, at=(0, 0, 0), within=None, shell=None, pixels=None, seed=1):
        s = self.scale
        where = f"within: {num(within * s)}" if within else f"shell: {{ radius: {num(shell[0] * s)}, number: {shell[1]} }}"
        pixels = "" if pixels is None else f", pixels: {num(pixels)}"
        self.forms += form("dots", f"{{ count: {count}, at: {point(at, s)}, {where}{pixels}, seed: {seed} }}", look)
        return self

    def place(self, at, about=None, by=None, size=None):
        s = self.scale
        for fine in (4, 3, 2):
            said = [f"at: {point(at, s, max(fine, 3))}"]
            if about is not None and abs(by) > 1e-6:
                said.append(f"turned: {{ about: {point(np.round(about, fine - 1), 1, fine - 1)}, by: {num(by, fine)} }}")
            if size is not None and abs(size - 1) > 1e-6:
                said.append(f"size: {num(size, 3)}")
            line = "          - { " + ", ".join(said) + " }"
            if len(line) <= WIDTH:
                break
        self.copies.append(line)
        return self

    def written(self):
        out = [f"  - name: {self.name}", "    made of:"]
        out += self.forms
        arranged = self.more.get("arranged")
        if arranged or self.copies:
            out.append("    copies:")
            for one in arranged or []:
                out.append(f"      - {one}")
            if self.copies:
                out.append("      - places:")
                out += self.copies
        if self.more.get("moves"):
            out.append(f"    moves: {self.more['moves']}")
        if self.more.get("way"):
            out.append(f"    in the way: {self.more['way']}")
        return out


class Sample:
    def __init__(self, id, name, reach, medium, pieces, top=None, next=None, beat=None, evidence=(), notes=(), words=(), shows="picture"):
        self.__dict__.update(locals())

    def written(self):
        out = [f"# {line}".rstrip() for line in self.notes]
        out += [f"specimen: {self.id}", f'names: [{{ name: "{self.name}", language: en }}]', f"shows: {self.shows}", f"reach: {num(self.reach)}"]
        if self.top is not None:
            out.append(f"top: {num(self.top)}")
        if self.next:
            specimen, at = self.next
            out.append(f"next: {{ specimen: {specimen}, at: {point(at)} }}")
        dark, light, sight = self.medium
        out.append(f'medium: {{ dark: "{dark}", light: "{light}"' + (f", sight: {num(sight)}" if sight else "") + " }")
        if self.beat:
            out.append(f"one beat: {num(self.beat)}")
        out.append("pieces:")
        for piece in self.pieces:
            out += piece.written()
        if self.words:
            out.append("words:")
            out += [f"  - {word}" for word in self.words]
        out.append("evidence:")
        out += [f"  - {one}" for one in self.evidence]
        return "\n".join(out) + "\n"


def turn_between(a, b):
    """The axis and the degrees of the shortest turn that brings one way onto another."""
    a, b = np.array(a, float), np.array(b, float)
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    axis = np.cross(a, b)
    long = np.linalg.norm(axis)
    if long < 1e-9:
        return (np.array([1, 0, 0]), 0.0 if a @ b > 0 else 180.0) if abs(a[0]) < 0.9 else (np.array([0, 1, 0]), 0.0 if a @ b > 0 else 180.0)
    return axis / long, math.degrees(math.atan2(long, float(a @ b)))


def about_from(matrix):
    """The axis and the degrees of a turn, from its matrix."""
    m = np.array(matrix, float)
    by = math.acos(max(-1.0, min(1.0, (np.trace(m) - 1) / 2)))
    if by < 1e-7:
        return np.array([0, 0, 1.0]), 0.0
    if math.pi - by < 1e-5:
        values, vectors = np.linalg.eigh((m + m.T) / 2)
        return vectors[:, -1], 180.0
    axis = np.array([m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1]]) / (2 * math.sin(by))
    return axis, math.degrees(by)


def matrix_of(about, by):
    about = np.array(about, float) / np.linalg.norm(about)
    a = math.radians(by)
    x, y, z = about
    c, s, t = math.cos(a), math.sin(a), 1 - math.cos(a)
    return np.array([[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]])
