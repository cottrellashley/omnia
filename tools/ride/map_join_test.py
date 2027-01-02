"""Exercise the map join offline with an original reader stub and no book files."""
from pathlib import Path
from runpy import run_path
from subprocess import run
from unittest import TestCase, main

join_map = run_path(str(Path(__file__).resolve().parents[1] / 'build/learning/assemble.py'))['join_map']

# Only the seams have the spelling expected by the adapter. The rest of the
# drawing is deliberately tiny so a replacement renderer would fail the test.
DRAWING = """
function layout(p) { return { left: p.at * 12, width: 12 }; }
function hit(p, x) {
  const { left, width } = layout(p);
  return x >= left && x < left + width;
}
function draw(p, pl, px) {
  return [miniature(WORLDS.data, p.at), miniature(WORLDS.data, pl.subject.at, { px })];
}
"""
FIXTURE = DRAWING + """
const native = {
    intro(figure, o) {
      const b = o.begin && o.begin();
      return b;
    },
    field({ id }) { return id; },
    show(inner, next, write) {
      inner.innerHTML = write[next.kind](next).map(s => s.trim()).join('/');
    },
    lead(a, row, n) {
      a.href = "#" + n.id; a.textContent = n.title;
    },
    small(F, at) {
      return !at ? '' : F ? `<span>${F.door ? at : 'default'}</span>` : '';
    }
};
function startup(manual, still) {
  let chartSeen = false, reel = null;
  if (manual) reel = 'manual';
  else if (!chartSeen && !still.matches) reel = 'automatic';
  chartSeen = chartSeen || !!reel;
  return chartSeen;
}
"""
CHECK = """
const assert = require('node:assert/strict');
const reader = {bookMap: {
  intro: figure => figure(),
  leaf: (next, original) => [next.kind, ...original],
  start: () => ({id: 'lesson', title: 'Lesson', back: true}),
  compact: at => at === 'known' ? 'short link' : ''
}};
assert.equal(native.intro(() => 'welcome'), 'welcome');
const inner = {}, lead = {}, anchor = {};
native.show(inner, {kind:'field'}, {field: () => [' existing ']});
assert.equal(inner.innerHTML, 'field/existing');
native.lead(anchor, {querySelector: () => lead});
assert.deepEqual(anchor, {href: '#lesson', textContent: 'Lesson'});
assert.equal(lead.textContent, 'Continue');
assert.equal(native.small({}, 'known'), 'short link');
assert.equal(native.small({}, 'other'), '<span>default</span>');
assert.equal(startup(false, {matches: false}), false);
assert.equal(startup(true, {matches: false}), true);
"""


class MapJoin(TestCase):
    def test_preserve_drawing_and_connect_reader(self):
        result = join_map(FIXTURE)
        self.assertIn(DRAWING, result)
        self.assertNotIn('automatic', result)
        for hook in ('intro(figure)', 'leaf(next, write[next.kind](next))', 'start()'):
            self.assertEqual(result.count('reader.bookMap.' + hook), 1, hook)
        self.assertEqual(result.count('reader.bookMap.compact(at)'), 2)
        run(['node', '--check', '-'], input=result, text=True, check=True)
        run(['node', '--input-type=commonjs', '-'], input=result + CHECK, text=True, check=True)

    def test_missing_seams_fail(self):
        for seam in ('const b = o.begin', 'field({ id', 'inner.innerHTML', 'a.href = "#"',
                     'else if (!chartSeen', 'chartSeen = chartSeen', 'F ? `<span>'):
            with self.subTest(seam=seam), self.assertRaises(ValueError):
                join_map(FIXTURE.replace(seam, '', 1))


if __name__ == '__main__':
    main()
