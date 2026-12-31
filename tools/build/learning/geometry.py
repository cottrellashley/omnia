"""Add the seven missing Geometry lessons to a freshly extracted Theory Space copy."""

import re
import sys
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[3] / "apps" / "omnia" / "study"
IDEAS = {
    "homology", "riemannian", "representations", "covering-groups",
    "root-systems", "index-theorem", "spin-structures",
}


def change(text, marker, replacement):
    if text.count(marker) != 1:
        raise ValueError(f"Expected one Theory Space marker for {marker!r}")
    return text.replace(marker, replacement)


def install(folder):
    lessons = folder / "lessons.html"
    figures = folder / "sims.js"
    pages = (SOURCE / "geometry.html").read_text(encoding="utf-8")
    scripts = (folder / "geometry.js").read_text(encoding="utf-8")
    if sorted(re.findall(r'<template id="node-([^"]+)">', pages)) != sorted(IDEAS):
        raise ValueError("Check the seven Geometry lesson IDs")
    contents = lessons.read_text(encoding="utf-8")
    if any(f'id="node-{idea}"' in contents for idea in IDEAS):
        raise ValueError("Geometry lessons already present. Start from a fresh copy.")
    contents = change(contents, "</body>", pages + "\n</body>")
    contents = change(
        contents, "and drops to zero the moment the loop is dragged off it.",
        "and zero while the origin is outside. At contact the form is undefined "
        "on the path itself. The displayed integral uses the winding number "
        "to avoid sampling errors near contact.",
    )

    # Midpoint quadrature can return almost any value near contact, even when
    # no sample is at the singularity. Use the exact angle integral everywhere.
    source = figures.read_text(encoding="utf-8")
    source = change(
        source,
        "let line = 0; const N = 720;",
        """const gap = Math.hypot(cx, cy) - R;
      const touches = F.hole && Math.abs(gap) <= 8 * Number.EPSILON * Math.max(1, R);
      let line = F.hole && gap < 0 ? 2 * PI : 0;
      const N = F.hole ? 0 : 720;""",
    )
    source = change(source, 'round the loop =", f(line));',
                    'round the loop =", touches ? "undefined at the origin" : f(line));')
    source = change(source, 'F.hole && inside ? "not defined: the origin is inside" : f(surf)',
                    'touches ? "undefined at the origin" : F.hole && inside ? '
                    '"undefined over the full disc" : f(surf)')
    lessons.write_text(contents, encoding="utf-8")
    figures.write_text(source + "\n" + scripts, encoding="utf-8")


if __name__ == "__main__":
    install(Path(sys.argv[1]))
