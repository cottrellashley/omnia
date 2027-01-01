"""Join an owner-supplied edition to the Omnia site, keeping the original files outside git."""
from hashlib import sha256
from html import escape
from io import BytesIO
from pathlib import Path
from shutil import copyfile
from subprocess import run
from sys import argv, executable
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
STUDY = HERE.parents[2] / 'apps' / 'omnia' / 'study'
EDITION = "b988e78f1fa898f70512f227c4978b284dafa1df72317621b8091ae2923575b3"
FILES = """index.html app.js app.css fonts.css katex.min.js auto-render.min.js
           lessons.html data.json plates.html studies.html sims.js licenses.txt""".split()


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError("The edition has changed. Check the join at " + old[:70])
    return text.replace(old, new)


def between(text, start, end, new):
    after = text.index(end, text.index(start))
    return text[:text.index(start)] + new + text[after:]


def shell(page):
    page = between(page, '<meta name="claude:search"', '<meta name="description"', '')
    page = once(page, '<title>Theory Space</title>', '<title>Learn · Omnia</title>')
    page = once(page, '</head>', '''<link rel="stylesheet" href="domains.css">
<link rel="stylesheet" href="reader.css">
<link rel="stylesheet" href="chart.css">
<link rel="stylesheet" href="turn.css">
<link rel="stylesheet" href="energy.css">
<link rel="stylesheet" href="transit.css">
<link rel="stylesheet" href="field.css">
<link rel="stylesheet" href="era.css">
<link rel="stylesheet" href="locator.css">
</head>''')
    page = once(page, '<script src="app.js">', '''<script src="domains.js"></script>
<script src="places.js"></script>
<script src="atlas.js"></script>
<script src="field.js"></script>
<script src="era.js"></script>
<script src="turn.js"></script>
<script src="energy.js"></script>
<script src="transit.js"></script>
<script src="chart.js"></script>
<script src="locator.js"></script>
<script src="reader.js"></script>
<script src="app.js">''')
    page = between(page, '      <a href="#plates" data-nav', '    </nav>', '''      <a href="#ideas" data-nav="ideas">First ideas</a>
      <a href="#my-path" data-nav="my-path">My path<span id="path-count"></span></a>
''')
    page = once(page, '<button class="bar-btn" id="find-open"', '''<a id="in-view" href="#in-view-now" hidden></a>
    <button class="bar-btn" id="find-open"''')
    page = page.replace('Find a plate, an idea or a set of notes', 'Search for a question, subject or lesson')
    page = between(page, '  <p>Theory Space is set', '  <details class="notices"', '''  <p><a href="#ideas">First ideas</a> · <a href="#plates">Index of subjects</a> · <a href="#library">Lecture notes</a> · <a href="#books">Books</a></p>
  <p>Omnia uses the supplied Theory Space atlas and its lessons. Your path, progress and notes stay in this browser.</p>
''')
    page = once(page, '<script>try{var s=', '<script>document.documentElement.dataset.surface="paper";try{var s=')
    return page


def join(app):
    app = once(app, '  function route() {', '  let reader;\n  function route() {')
    app = once(app, '      prepare(data, lessons, worlds, list);', '''      prepare(data, lessons, worlds, list);
      reader = window.omniaReader({ main:$main, nodes:NODES, fields:LIST.data.fields, diagram:WORLDS.data,
        maps:PLATES, store:Store, routes:ROUTES, esc, go, notes:buildNotes,
        find:Find, navOn, byId:SUBJECTS });''')
    app = once(app, '    const view = id === "library"', '    const view = reader.handles(id) || id === "library"')
    app = once(app, '    // an old address is rewritten', '    reader.arrive(view, sub);\n    // an old address is rewritten')
    app = once(app, '      if (view === "map") { navOn', '      if (reader.handles(view)) reader.draw(view);\n      else if (view === "map") { navOn')
    app = once(app, '      else renderLesson(view);', '''      else renderLesson(view);
      reader.enhance(view);''')
    # Replace the front drawing and all its miniatures together. Keep the
    # supplied subject index, lesson maps, route selector and their lifecycle.
    app = between(app, '  /* ---------------- the front page: scale,', '  const shadow = (cls, text)', '')
    app = between(app, '  // the reader\'s place in the address', '  /* ---------------- the plates: every subject', '''  function renderFront(sub) {
    document.body.classList.add("one-picture");
    const release = reader.atlas(sub);
    onDispose(() => { release(); document.body.classList.remove("one-picture"); });
  }
  function thumbnail(key) {
    const el = h("span", { class: "ka-thumb" });
    el.innerHTML = reader.worldPicture(key);
    const pos = window.omniaPlaces[key];
    return { el, spot: pos && [pos.x / 1000, pos.y / 610], fit() {}, destroy() {} };
  }
''')
    app = once(app, 'miniature(WORLDS.data, p.at)', 'thumbnail(p.in)')
    app = once(app, 'miniature(WORLDS.data, pl.subject.at, { px })', 'thumbnail(pl.subject.in)')
    app = between(app, '  /* The plates travel with the reader:', '  function powers(str)', '')
    app = between(app, '    if (own && (from === "map"', '    if (!Move.can()', '')
    app = between(app, '      else if (view === "map") { if (sub != null)', '      else if (sub != null) jump',
                  '      else if (view === "map") { draw(view, sub); window.scrollTo(0, 0); }\n')
    app = once(app, '    if (disposeView) { try {', '    reader.unplace();\n    if (disposeView) { try {')
    app = once(app, 'subjects.choose(sub); setBearing();', 'subjects.choose(sub); reader.locate(view, sub);')
    app = between(app, '    setBearing();\n  }\n  /* The bearing,', '  function jump(view, sub, instant)',
                  '    reader.locate(view, sub);\n  }\n')
    app = once(app, 'if (current === "map") { if (front) front.onward(); return; }', 'if (current === "map") return;')
    app = once(app, '    if (!n.planned) tail.push(["ask", "Ask about this page", buildAsk(n, rawText)]);', '')
    app = once(app, '    Store.connect();', '    reader.ready();')
    app = once(app, '      index = [];', '      index = reader.index(norm);')
    app = once(app, 'const label = { idea: "Ideas"', 'const label = { core:"First ideas", domain:"Fields", idea: "Lessons"')
    app = once(app, 'return s + (e.kind === "idea"', 'return s + (e.kind === "core" || e.kind === "domain" ? 4 : e.kind === "idea"')
    app = once(app, 'e.kind === "idea" || e.kind === "map" ? 2 : e.kind === "plate"', 'e.kind === "map" ? 3 : e.kind === "idea" ? 2 : e.kind === "plate"')
    app = between(app, '        res.append(h("div", { class: "find-k", text: "Ready next"', '      } else if (!hits.length)', '        hits = reader.suggestions(index);\n')
    app = once(app, 'if (e.key === "m") openMap();', 'if (reader.step(e.key, current)) e.preventDefault();\n    else if (e.key === "m") openMap();')
    app = once(app, '    else go("map");', '''    else {
      const locate = Array.from(document.querySelectorAll(".om-open, .om-dock")).find(el => el.offsetWidth);
      if (locate) locate.click(); else go("map");
    }''')
    app = once(app, '      choose(drawnNow());', '      choose(drawnNow()); reader.bindPlate(plate.drawRoute);')
    app = once(app, 'const open = () => { fromNode = { id: n.id,', 'const open = () => { if (reader.pick(n.id)) return; fromNode = { id: n.id,')
    app = once(app, '    openMap(e.currentTarget);', '    go("map");')
    app = once(app, '      box.hidden = false; input.value = "";', '      reader.searching(true); box.hidden = false; input.value = "";')
    app = once(app, '      box.hidden = true;\n      document.documentElement.style.overflow', '      reader.searching(false); box.hidden = true;\n      document.documentElement.style.overflow')
    app = once(app, 'function host() { root.removeAttribute("data-surface"); return now(); }', 'function host() { root.setAttribute("data-surface", "paper"); return "paper"; }')
    return app


def assemble(archive, dest):
    raw = archive.read_bytes()
    if sha256(raw).hexdigest() != EDITION:
        raise ValueError("Expected the reviewed Theory Space edition. No files changed.")
    dest.mkdir(parents=True, exist_ok=True)
    with ZipFile(BytesIO(raw)) as book:
        for name in FILES:
            (dest / name).write_bytes(book.read(name))
    run(['node', str(HERE / 'relief.ts'), str(dest)], check=True)
    # Classic scripts attach the typed additions to the supplied reader.
    for name in ['reader', 'domains', 'geometry', 'atlas', 'chart', 'field', 'locator', 'era', 'energy', 'transit', 'turn']:
        result = run(['node', '--no-warnings', '--input-type=module', '-e',
                      "import {stripTypeScriptTypes} from 'node:module';"
                      "import {readFileSync} from 'node:fs';"
                      "process.stdout.write(stripTypeScriptTypes(readFileSync(0, 'utf8')));"],
                     input=(STUDY / (name + '.ts')).read_bytes(), capture_output=True, check=True)
        (dest / (name + '.js')).write_bytes(result.stdout)
    for name in ['reader.css', 'domains.css', 'chart.css', 'field.css', 'locator.css', 'era.css', 'energy.css', 'transit.css', 'turn.css']:
        copyfile(STUDY / name, dest / name)
    run([executable, '-B', str(HERE / 'geometry.py'), str(dest)], check=True)
    (dest / 'geometry.js').unlink()
    for name, adapt in [('index.html', shell), ('app.js', join),
                        ('sims.js', lambda s: once(s.replace('document.hidden', '(document.hidden || window.omniaPaused)'), '3D Ising, exact:', '3D Ising, estimate'))]:
        file = dest / name
        file.write_text(adapt(file.read_text()))
    # Keep all notices readable even on hosts that do not serve loose text files.
    page = dest / "index.html"
    page.write_text(once(page.read_text(), 'id="notices-text" tabindex="0"></pre>',
                         'id="notices-text" tabindex="0">' + escape((dest / 'licenses.txt').read_text()) + '</pre>'))
    studies = dest / "studies.html"
    text = studies.read_text()
    text = text.replace('for 50,000 years', 'for tens of thousands of years')
    text = text.replace('the first cells', 'early life').replace('Life begins, and copies itself.', 'The date of the earliest life is uncertain.')
    text = text.replace("the first people", "early Homo sapiens").replace('for 300,000 years', 'origins uncertain')
    studies.write_text(text)
    figures = dest / 'sims.js'
    text = once(figures.read_text(), 'TS.subs("exact K_c")', 'TS.subs(mdl.d === 3 ? "estimated K_c" : "exact K_c")')
    figures.write_text(text.replace('(exact ${mdl.', '(${mdl.d === 3 ? "estimated" : "exact"} ${mdl.'))
    host = dest.parent / 'omnia' / 'index.html'
    if host.exists() and 'name="omnia-tile"' not in host.read_text():
        host.write_text(once(host.read_text(), '<head>', '<head><meta name="omnia-tile" content="2">'))


if __name__ == '__main__':
    assemble(Path(argv[1]), Path(argv[2]))
