"""What is said of the samples of a material, and which source holds which facts."""
import textwrap


def lines(text):
    """The words of a comment, in lines as long as those of the other recipes."""
    out = []
    for part in text.strip().split("\n\n"):
        out += textwrap.wrap(" ".join(part.split()), 118) + [""]
    return out[:-1]


def text(value):
    """As YAML has it, with quotes where a colon would be read as something else."""
    return f'"{value}"' if ": " in value or value[0] in "\"'©" else value


class Told:
    """The notes, the sources and the facts of one material."""

    def __init__(self, notes, sources, measured, as_measured=()):
        self.notes, self.sources, self.measured, self.as_measured = notes, sources, measured, as_measured

    def of(self, step):
        return dict(notes=lines(self.notes[step]), evidence=self.evidence(step))

    def evidence(self, step):
        first, *others = self.measured[step]
        if step in self.as_measured:
            # It is as it was measured. All others show one of many.
            return [f"{{ source: block:matter/source/{first}, sure: measured }}"] + [f"{{ source: block:matter/source/{one}, sure: measured, facts: [pieces] }}" for one in others]
        out = [f"{{ source: block:matter/source/{source}, sure: measured, facts: [pieces] }}" for source in self.measured[step]]
        return out + [f"{{ source: block:matter/source/{first}, sure: example }}"]

    def written(self):
        return ["\n".join([f"source: block:matter/source/{name}"] + [f"{key}: {text(value)}" for key, value in told.items()]) + "\n" for name, told in self.sources.items()]


def recipe(material, name, state, first, samples, told, about):
    """The whole recipe of a material."""
    head = "\n".join(f"# {line}".rstrip() for line in lines(about))
    head += f"\nmaterial: {material}\nnames: [{{ name: {name}, language: en }}]\nstates: [{{ state: {state}, sample: {samples[0].id} }}]\nevidence: [{{ source: block:matter/source/{first}, sure: example }}]\n\n"
    return head + "---\n" + "\n---\n".join([*(one.written() for one in samples), *told.written()])
