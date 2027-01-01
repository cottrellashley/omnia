// Each entry describes one question, a change the reader can make and a way to check the idea.
// Diagram coordinates use a 460 by 200 viewport. Controls keep their focus as a figure changes.
(() => {
  const ink = 'var(--ink)';
  const paper = 'var(--paper)';
  const blue = 'var(--accent)';
  const gold = 'var(--flow)';
  const faint = 'var(--rule-2)';
  const wash = 'var(--accent-wash)';
  const highlight = 'var(--flow-wash)';
  const rad = Math.PI / 180;
  const repeat = (n: number, draw: (index: number) => string) =>
    Array.from({ length: n }, (_, i) => draw(i)).join('');
  const line = (x: number, y: number, u: number, v: number, color = ink, w = 1.6, dashed = false) =>
    `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${w}" ${dashed ? 'stroke-dasharray="5 5"' : ''}/>`;
  const path = (d: string, color = ink, w = 2, fill = 'none') =>
    `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round"/>`;
  const dot = (x: number, y: number, r: number, fill = ink, edge = 'none', w = 2) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${edge}" stroke-width="${w}"/>`;
  const label = (x: number, y: number, value: string | number, color = ink, anchor = 'middle', size = 18) =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-size="${size}">${value}</text>`;
  const rect = (x: number, y: number, w: number, h: number, fill: string, edge = 'none') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${edge}"/>`;
  const range = (name: string, min: number, max: number, start: number, unit = '', step = 1) => ({
    name,
    min,
    max,
    start,
    unit,
    step,
  });
  const choice = (name: string, options: string[], start = 0) => ({ name, options, start });

  type Control = ReturnType<typeof range> | ReturnType<typeof choice>;
  type Values = [number, number, number];
  type Lesson = {
    id: string;
    field: string;
    subject: string;
    title: string;
    question: string;
    keywords: string;
    related: string[];
    idea: string;
    task: string;
    controls: [Control] | [Control, Control] | [Control, Control, Control];
    plot(values: Values): [string, string];
    result: string;
    check: [string, [string, string], 0 | 1, string];
    source: [string, string];
  };
  function at<T>(items: readonly T[], index: number): T {
    const item = items[index];
    if (item === undefined) throw new RangeError('No diagram value at this position');
    return item;
  }
  function element<T extends Element = HTMLElement>(parent: Element, selector: string): T {
    const node = parent.querySelector<T>(selector);
    if (!node) throw new Error(`Missing lesson element ${selector}`);
    return node;
  }
  const lessons: Lesson[] = [
    {
      id: 'counterexample',
      field: 'Logic and reason',
      subject: 'reason',
      title: 'A single counterexample',
      question: 'Every open bridge is lit. A bridge is lit. Must it be open?',
      keywords: 'logic argument premise conditional converse valid deduction proof bridge light',
      related: ['majority', 'layers', 'winding'],
      idea: 'A valid deduction must work in every case where its premises hold. Imagine one bridge in a town with a rule. Whenever the bridge is open, its lamps must be on. Nothing else constrains the lamps.',
      task: 'Find a state where the rule holds and the lamps are on, yet the bridge is closed.',
      controls: [choice('Road', ['Open', 'Closed']), choice('Lamps', ['On', 'Off'])],
      plot([closed, off]) {
        const holds = closed || !off;
        const witness = closed && !off;
        const lights = off ? paper : gold;
        const scene =
          rect(36, 118, 388, 12, ink) +
          repeat(2, (i) => {
            const x = 83 + 294 * i;
            return (
              line(x, 124, x, 49, ink, 3) +
              (!off ? dot(x, 44, 31, highlight) : '') +
              dot(x, 44, 10, lights, ink) +
              rect(x - 16, 130, 32, 40, faint)
            );
          }) +
          path('M99 170 Q230 86 361 170', ink, 3) +
          repeat(3, (i) => line(13, 161 + 8 * i, 447, 161 + 8 * i, blue, 1)) +
          line(182, 115, 182, 79, ink, 4) +
          dot(182, 79, 6, ink) +
          (closed ? line(182, 79, 277, 79, gold, 7) : line(182, 79, 205, 14, blue, 7)) +
          label(230, 104, closed ? 'closed' : 'open');
        return [
          scene,
          witness
            ? 'Counterexample. The lamps are on and the rule holds, but the barrier is down.'
            : !holds
              ? 'The open road has no light. This breaks the rule, so we cannot use it as a counterexample to the deduction.'
              : off
                ? 'The rule holds, but the premise about lit lamps is false.'
                : 'Both premises and the conclusion hold here. Now leave the lamps on and change the barrier.',
        ];
      },
      result:
        '“Open implies lit” allows a lit, closed bridge. Reversing a conditional produces its converse, which needs a justification of its own.',
      check: [
        'If the rule holds and the lamps are off, what follows?',
        ['It must be closed.', 'It might be open.'],
        0,
        'An open, unlit bridge is exactly the case that the rule excludes. This reasoning is called modus tollens.',
      ],
      source: [
        'Internet Encyclopedia of Philosophy · Validity and soundness',
        'https://iep.utm.edu/val-snd/',
      ],
    },
    {
      id: 'winding',
      field: 'Mathematics',
      subject: 'geometry',
      title: 'A loop round a hole',
      question: 'Why can one loop shrink to a point while another gets caught?',
      keywords: 'geometry topology paths homotopy punctured plane winding number loops circle invariants',
      related: ['counterexample', 'ancestry', 'perspective'],
      idea: 'Remove one point from a sheet of paper. Trace a loop without lifting your pencil or touching that point. Watch the direction from the missing point to your pencil. The number of full turns, counting anticlockwise as positive, is the winding number.',
      task: 'Shrink the circle past radius 50. Then trace the pencil round a large circle and a small one. Watch the line from the missing point.',
      controls: [range('Radius', 10, 80, 72), range('Pencil', 0, 360, 90, '°', 5)],
      plot([r, a]) {
        const cx = 220,
          cy = 98,
          hx = 170;
        const x = cx + r * Math.cos(a * rad),
          y = cy - r * Math.sin(a * rad);
        const touches = r === 50;
        const turn = touches ? 'undefined' : r > 50 ? '+1' : '0';
        const scene =
          dot(cx, cy, r, 'none', blue, 2.5) +
          line(hx, cy, cx, cy, faint, 1.4, true) +
          dot(cx, cy, 2.5) +
          line(hx, cy, x, y, gold, 2.2) +
          dot(x, y, 5, blue) +
          dot(hx, cy, 5, paper, gold, 2.5) +
          line(63, cy, 130, cy, faint, 1) +
          label(61, cy - 10, 'hole') +
          label(371, 87, 'winding') +
          label(371, 117, turn, touches ? gold : blue, 'middle', 23);
        return [
          scene,
          touches
            ? 'At radius 50 the loop passes through the missing point. The winding number is undefined for this whole loop, wherever the pencil sits.'
            : r > 50
              ? 'The loop contains the hole inside it. One anticlockwise circuit turns the direction line through one full turn.'
              : 'The hole is outside. The direction swings back and forth with zero net turns. We could keep shrinking all the way to the centre.',
        ];
      },
      result:
        'The winding number stays fixed during any continuous deformation that avoids the hole. The slider shows why the obvious shrink fails. The invariant rules out every other way of shrinking the larger loop on this punctured sheet.',
      check: [
        'Reverse the direction round the large circle. What number do you get?',
        ['0', '−1'],
        1,
        'One clockwise circuit contributes a negative turn. Zero would mean the net turn vanished.',
      ],
      source: [
        'Jeff Erickson · Winding numbers, University of Illinois',
        'https://jeffe.cs.illinois.edu/teaching/comptop/2020/notes/02-winding-number.html',
      ],
    },
    {
      id: 'light',
      field: 'Physics',
      subject: 'waves',
      title: 'Light at a slant',
      question: 'Why does a low Sun deliver less power to each square metre of ground?',
      keywords:
        'optics rays sun sunlight solar irradiance energy angle cosine projection seasons waves physics',
      related: ['daylight', 'perspective', 'grouping'],
      idea: 'Picture a narrow, uniform beam of parallel rays carrying a fixed amount of power. Tip the receiving surface. The patch stretches in the direction of the tilt while its width into the page stays fixed.',
      task: 'Try a tilt of 60° from the flat starting position. How much larger is the patch?',
      controls: [range('Surface tilt', 0, 70, 35, '°', 5)],
      plot([a]) {
        const c = Math.cos(a * rad),
          slope = Math.tan(a * rad);
        const reach = 86 * c,
          drop = 86 * Math.sin(a * rad);
        const scene =
          line(118, 110, 342, 110, faint, 1.4, true) +
          line(230 - reach, 110 - drop, 230 + reach, 110 + drop, ink, 3.2) +
          path(`M202 8 H258 V${110 + 28 * slope} L202 ${110 - 28 * slope} Z`, 'none', 0, highlight) +
          repeat(5, (i) => {
            const x = 202 + i * 14,
              y = 110 + (x - 230) * slope;
            return line(x, 8, x, y, gold) + path(`M${x - 3} ${y - 12} l3 5 l3 -5`, gold, 1.6);
          }) +
          line(202, 110 - 28 * slope, 258, 110 + 28 * slope, blue, 5) +
          label(83, 77, 'relative area') +
          label(83, 101, `${(1 / c).toFixed(2)} ×`, blue) +
          label(380, 77, 'power / area') +
          label(380, 101, `${Math.round(100 * c)}%`, gold);
        return [
          scene,
          `The same beam covers ${(1 / c).toFixed(2)} times the original area. Each unit of surface receives ${Math.round(100 * c)}% of the original power per unit area.`,
        ];
      },
      result:
        'The fraction is the cosine of the tilt angle. At 60° the same power spreads over twice the area. This isolates the geometry. Atmosphere, clouds and reflection also change how much energy a real surface absorbs.',
      check: [
        'At a greater tilt, what stays constant in this diagram?',
        ['Power per square metre', 'Total power in the beam'],
        1,
        'All five rays still arrive. The distance between their landing points changes.',
      ],
      source: [
        'NASA Earth Observatory · Ultraviolet radiation and solar angle',
        'https://science.nasa.gov/earth/earth-observatory/ultraviolet-radiation/',
      ],
    },
    {
      id: 'halves',
      field: 'Computing',
      subject: 'algorithms',
      title: 'Search by halves',
      question: 'How can four comparisons find any of fifteen houses?',
      keywords:
        'computer science algorithms binary search sorted index comparisons invariant data structures',
      related: ['counterexample', 'ancestry', 'layers'],
      idea: 'Along one bank, house numbers rise from left to right. Some numbers are missing. Compare the address you want with the middle house. A smaller target must lie to the left. A larger one must lie to the right.',
      task: 'Choose an address. Move one comparison at a time and predict which houses can be ruled out next.',
      controls: [choice('Find house', ['12', '47', '77', '84'], 2), range('Comparisons allowed', 1, 4, 1)],
      plot([which, steps]) {
        const row = [2, 5, 8, 12, 19, 21, 24, 27, 38, 47, 51, 66, 73, 77, 84];
        const target = at([12, 47, 77, 84], which);
        let lo = 0,
          hi = row.length - 1,
          mid = 0;
        const probes = [];
        for (let step = 0; step < steps; step++) {
          mid = Math.floor((lo + hi) / 2);
          probes.push(at(row, mid));
          if (at(row, mid) === target) break;
          if (at(row, mid) < target) lo = mid + 1;
          else hi = mid - 1;
        }
        const found = target === at(row, mid);
        const scene =
          label(230, 43, `Find ${target}`) +
          repeat(row.length, (i) => {
            const x = 20 + 30 * i;
            const active = found ? i === mid : i >= lo && i <= hi;
            const color = active ? blue : i === mid ? gold : 'var(--muted)';
            return (
              path(
                `M${x - 13} 122 v-40 l13 -14 l13 14 v40 Z`,
                color,
                active || i === mid ? 2.2 : 1,
                active ? wash : paper,
              ) +
              label(x, 108, at(row, i), active ? ink : color) +
              (i === mid ? dot(x, 136, 4, gold) : '')
            );
          }) +
          label(230, 173, `Checked  ${probes.join(' → ')}`, gold);
        return [
          scene,
          found
            ? `Found house ${target} in ${probes.length} of the ${steps} allowed comparisons.`
            : `${target} is ${target < at(row, mid) ? 'smaller' : 'larger'} than ${at(row, mid)}. Only ${hi - lo + 1} ${hi === lo ? 'house remains' : 'houses remain'} possible, on the ${target < at(row, mid) ? 'left' : 'right'}.`,
        ];
      },
      result:
        'Every step preserves the promise that a present target is inside the remaining interval. In the longest run the possibilities fall from 15 to 7 to 3 to 1, then a final check confirms the match.',
      check: [
        'Could you rule out half the houses if their numbers were shuffled?',
        ['No', 'Yes'],
        0,
        'The comparison tells you a number is smaller or larger. Only the sorted order tells you where that puts it.',
      ],
      source: ['University of Wisconsin–Madison · Binary search', 'https://pages.cs.wisc.edu/~wesam/'],
    },
    {
      id: 'atoms',
      field: 'Chemistry',
      subject: 'physchem',
      title: 'Keeping count of atoms',
      question: 'How many molecules make both sides of a chemical equation agree?',
      keywords:
        'chemistry water hydrogen oxygen atoms conservation mass balance coefficients molecules stoichiometry',
      related: ['tradeoffs', 'counterexample', 'light'],
      idea: 'In an ordinary chemical reaction atoms change partners. Each H₂ molecule contains two hydrogen atoms. Each O₂ holds two oxygen atoms. A water molecule, H₂O, holds two hydrogen atoms and one oxygen atom.',
      task: 'Adjust the number of whole molecules until the counts of both elements match. Each pair of touching circles on the left represents one molecule.',
      controls: [
        range('H₂ molecules', 1, 3, 1),
        range('O₂ molecules', 1, 3, 1),
        range('H₂O molecules', 1, 3, 1),
      ],
      plot([h, o, w]) {
        const hydrogen = (x: number, y: number) =>
          dot(x, y, 10, paper, blue) + label(x, y + 5, 'H', blue, 'middle', 14);
        const oxygen = (x: number, y: number) =>
          dot(x, y, 14, highlight, gold) + label(x, y + 6, 'O', gold, 'middle', 17);
        const scene =
          label(115, 28, `${h} H₂ + ${o} O₂`) +
          label(347, 28, `${w} H₂O`) +
          repeat(
            h,
            (i) => hydrogen(105 + 64 * (i - (h - 1) / 2), 69) + hydrogen(125 + 64 * (i - (h - 1) / 2), 69),
          ) +
          repeat(
            o,
            (i) => oxygen(101 + 64 * (i - (o - 1) / 2), 119) + oxygen(129 + 64 * (i - (o - 1) / 2), 119),
          ) +
          label(230, 105, '→', ink, 'middle', 33) +
          repeat(w, (i) => {
            const x = 347 + 65 * (i - (w - 1) / 2);
            return oxygen(x, 89) + hydrogen(x - 19, 104) + hydrogen(x + 19, 104);
          }) +
          label(115, 177, `${2 * h} H  ·  ${2 * o} O`) +
          label(347, 177, `${2 * w} H  ·  ${w} O`);
        const check = (a: number, b: number) =>
          a === b
            ? 'is balanced'
            : `has ${Math.abs(a - b)} more ${Math.abs(a - b) === 1 ? 'atom' : 'atoms'} on the ${a > b ? 'left' : 'right'}`;
        return [scene, `Hydrogen ${check(2 * h, 2 * w)}. Oxygen ${check(2 * o, w)}.`];
      },
      result:
        'Two H₂ molecules and one O₂ molecule supply the four hydrogen atoms and two oxygen atoms in two H₂O. The coefficients express a ratio. Balancing alone cannot tell us when or how a reaction will occur.',
      check: [
        'Why leave the little ₂ in H₂O alone when balancing?',
        ['The subscript changes the substance.', 'The subscript counts molecules.'],
        0,
        'A coefficient counts whole molecules. A subscript specifies how many atoms of an element belong to each molecule.',
      ],
      source: [
        'Purdue University · Balancing chemical equations',
        'https://chemed.chem.purdue.edu/genchem/topicreview/bp/ch3/equations.php',
      ],
    },
    {
      id: 'ancestry',
      field: 'Life',
      subject: 'evolution',
      title: 'Reading a tree of life',
      question: 'If two species sit next to each other on a page, are they close relatives?',
      keywords: 'evolution biology phylogeny tree of life common ancestor species branches clade genealogy',
      related: ['winding', 'phrases', 'layers'],
      idea: 'A rooted tree is a hypothesis about descent. Follow two tips back towards the root until their branches meet. That junction represents their most recent common ancestor. Here A, B and C are imaginary living species.',
      task: 'Trace A and B. Flip the upper fork so C sits next to A. Does their ancestry change?',
      controls: [
        choice('Fork order', ['A then B', 'B then A']),
        choice('Trace pair', ['A and B', 'A and C', 'B and C']),
      ],
      plot([flip, pair]) {
        const names = ['A', 'B', 'C'];
        const ys = flip ? [98, 36, 161] : [36, 98, 161];
        const chosen = at(
          [
            [0, 1],
            [0, 2],
            [1, 2],
          ],
          pair,
        );
        const scene =
          line(26, 114, 108, 114) +
          path('M339 161 H108 V67 H222', pair === 0 ? ink : blue, pair === 0 ? 2 : 4) +
          repeat(3, (i) => {
            const color = chosen.includes(i) ? blue : ink;
            return (
              (i < 2 ? path(`M222 67 V${at(ys, i)} H339`, color, color === blue ? 4 : 2) : '') +
              dot(339, at(ys, i), 5, color) +
              label(369, at(ys, i) + 7, at(names, i), color)
            );
          }) +
          dot(108, 114, pair === 0 ? 4 : 8, pair === 0 ? ink : gold) +
          dot(222, 67, pair === 0 ? 8 : 4, pair === 0 ? gold : ink) +
          label(108, 55, 'older fork') +
          label(222, 127, 'later fork') +
          label(43, 139, 'root');
        return [
          scene,
          `From the top the tips read ${flip ? 'B, A, C' : 'A, B, C'}. ${pair === 0 ? 'A and B meet at the later fork. They are sister lineages.' : 'The path to C goes through the older fork. A and B share that same ancestor with C.'}`,
        ];
      },
      result:
        'Rotating a branch changes the order of the labels while preserving the connections. A and B share a more recent ancestor with each other than either does with C. Branch lengths in this drawing carry no dates.',
      check: [
        'Which species is closer to C on this tree?',
        ['The middle tip', 'Both are equally close.'],
        1,
        'The line from C meets both lineages at the same junction. Compare ancestors, even if the tips move.',
      ],
      source: [
        'EMBL-EBI · Interpreting patterns of relatedness',
        'https://www.ebi.ac.uk/training/online/courses/introduction-to-phylogenetics/what-is-a-phylogeny/interpreting-patterns-of-relatedness/',
      ],
    },
    {
      id: 'daylight',
      field: 'Earth',
      subject: 'climate',
      title: 'The length of a day',
      question: 'How can two places on the same spinning planet have opposite seasons?',
      keywords:
        'earth geography climate seasons solstice latitude time day night orbit axial tilt rotation light sun',
      related: ['light', 'perspective', 'winding'],
      idea: 'Earth’s axis tilts relative to the perpendicular to its orbit. Around the June solstice the north leans towards the Sun. During one rotation a northern location can spend more time in light than a southern one.',
      task: 'Read the 24-hour dial clockwise from midnight. Compare 50° north and 50° south in June. Then change the season.',
      controls: [
        range('Latitude · south − / north +', -75, 75, 50, '°', 5),
        choice('Orbit', ['March equinox', 'June solstice', 'December solstice'], 1),
      ],
      plot([lat, season]) {
        const declination = at([0, 23.44, -23.44], season);
        const angle = Math.acos(
          Math.max(-1, Math.min(1, -Math.tan(lat * rad) * Math.tan(declination * rad))),
        );
        const hours = (24 * angle) / Math.PI;
        const arc = 2 * Math.PI * 64;
        const scene =
          dot(153, 100, 64, 'none', blue, 22) +
          `<circle cx="153" cy="100" r="64" fill="none" stroke="${gold}" stroke-width="22" stroke-dasharray="${(arc * hours) / 24} ${arc}" transform="rotate(${90 - (180 * hours) / 24} 153 100)"/>` +
          repeat(24, (i) => {
            const a = i * 15 * rad,
              r = i % 6 ? 55 : 51;
            return line(
              153 + r * Math.cos(a),
              100 + r * Math.sin(a),
              153 + 61 * Math.cos(a),
              100 + 61 * Math.sin(a),
              paper,
              1.6,
            );
          }) +
          label(153, 21, '00', ink, 'middle', 16) +
          label(153, 193, '12', ink, 'middle', 16) +
          label(62, 106, '18') +
          label(244, 106, '06') +
          label(153, 106, lat === 0 ? 'Equator' : `${Math.abs(lat)}° ${lat > 0 ? 'N' : 'S'}`) +
          label(341, 78, `${hours.toFixed(1)} h light`, gold, 'middle', 22) +
          label(341, 129, `${(24 - hours).toFixed(1)} h dark`, blue, 'middle', 22);
        return [
          scene,
          `At ${Math.abs(lat)}°${lat > 0 ? ' north' : lat < 0 ? ' south' : ''} this model gives ${hours.toFixed(1)} hours of daylight. ${hours === 24 ? 'The Sun stays up all day.' : hours === 0 ? 'The Sun stays below the horizon.' : 'The lower half of the dial centres on local solar noon.'}`,
        ];
      },
      result:
        'As the Sun’s apparent latitude shifts, the two hemispheres trade longer days. The dial treats the Sun as a point and the horizon as flat. It leaves out twilight, atmospheric bending and local terrain, so clock times can differ.',
      check: [
        'At an equinox, how much daylight does this model give at 50° north?',
        ['12 hours', 'More than 12 hours'],
        0,
        'The Sun is above the equator. The day–night boundary divides each latitude circle shown here in half.',
      ],
      source: [
        'NOAA · Solar calculations and the sunrise hour angle (PDF)',
        'https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF',
      ],
    },
    {
      id: 'grouping',
      field: 'Psychology',
      subject: 'perception',
      title: 'Seeing groups',
      question: 'How can the same thirty-five dots become rows or columns?',
      keywords: 'psychology perception Gestalt grouping proximity vision mind attention dots',
      related: ['perspective', 'phrases', 'ancestry'],
      idea: 'Your eyes receive marks. You also see relationships between them. One cue is proximity, the tendency to group nearby elements. Here every dot has the same size and shade.',
      task: 'Move through the equal-spacing position slowly. Notice when your first impression changes.',
      controls: [range('Horizontal gap between centres', 12, 56, 48)],
      plot([gap]) {
        const scene = repeat(35, (i) =>
          dot(230 + ((i % 7) - 3) * gap, 100 + (Math.floor(i / 7) - 2) * 34, 4.5, ink),
        );
        return [
          scene,
          `Horizontal spacing is ${gap} units and vertical spacing is 34. ${gap === 34 ? 'Neither direction has a spacing advantage.' : gap > 34 ? 'Closer vertical neighbours favour columns.' : 'Closer horizontal neighbours favour rows.'}`,
        ];
      },
      result:
        'The grid contains 35 equal marks at every setting. Changing one distance can reorganise the pattern you experience. Other cues and your own attention can also influence what you see.',
      check: [
        'If we make alternate rows blue, what else could group the dots?',
        ['A change of number', 'Similarity of colour'],
        1,
        'The marks can share a colour across a row without moving closer together. This creates a second grouping cue.',
      ],
      source: [
        'University of Minnesota · Gestalt principles',
        'https://open.lib.umn.edu/sensationandperception/chapter/gestalt-principles/',
      ],
    },
    {
      id: 'phrases',
      field: 'Language',
      subject: 'grammar',
      title: 'One sentence, two readings',
      question: '“I saw the cyclist with binoculars.” Who had the binoculars?',
      keywords:
        'language linguistics syntax grammar ambiguity phrase structure attachment words sentence meaning',
      related: ['ancestry', 'grouping', 'counterexample'],
      idea: 'A sentence has an order and a structure. The words “with binoculars” form a phrase that can describe either how I saw or which cyclist I saw. Linguists call this an attachment ambiguity.',
      task: 'Move the attachment. Read upwards from the three fragments. Which two groups meet first?',
      controls: [choice('Attach “with binoculars” to', ['The action', 'The cyclist'])],
      plot([noun]) {
        const x = noun ? 292 : 132;
        const outer = noun ? 53 : 362;
        const scene =
          line(223, 52, outer, 142, noun ? ink : blue) +
          line(223, 52, x, 95, noun ? blue : ink) +
          line(x, 95, noun ? 192 : 53, 142) +
          line(x, 95, noun ? 362 : 192, 142, noun ? blue : ink) +
          dot(x, 95, 4, ink) +
          dot(223, 52, 5, blue) +
          label(223, 32, 'what I did') +
          label(53, 169, 'saw') +
          label(192, 169, 'the cyclist') +
          label(362, 169, 'with binoculars', blue);
        return [
          scene,
          noun
            ? '“The cyclist with binoculars” forms a group. I saw a cyclist who had binoculars.'
            : '“Saw the cyclist” forms a group first. I used binoculars to see the cyclist.',
        ];
      },
      result:
        'The simplified trees leave out “I” and show two ways to group the same words. Context often settles the reading before we even notice a choice.',
      check: [
        'What would a recording of the word order alone settle?',
        ['Which words came first', 'Who had the binoculars'],
        0,
        'Both trees have exactly the same left-to-right order. Tone or surrounding sentences could offer more evidence.',
      ],
      source: [
        'Essentials of Linguistics · Structural ambiguity',
        'https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/a1-3-structural-ambiguity/',
      ],
    },
    {
      id: 'tradeoffs',
      field: 'Economics',
      subject: 'micro',
      title: 'The cost of a choice',
      question: 'What does one more ferry trip cost when no money changes hands?',
      keywords:
        'economics production possibility frontier opportunity cost resources scarcity labour transport ferry microeconomics',
      related: ['fairness', 'majority', 'atoms'],
      idea: 'On a fictional island a crew has twelve work hours. A return ferry trip uses three hours and repairing a bicycle uses one. Suppose the crew fills every hour and has no other jobs available.',
      task: 'Move three hours into a ferry trip. Look at what disappears from the same working day.',
      controls: [range('Ferry trips', 0, 4, 2)],
      plot([n]) {
        const bikes = 12 - 3 * n;
        const scene =
          repeat(12, (i) => label(32 + i * 36, 48, i + 1, ink, 'middle', 16)) +
          repeat(n, (i) => {
            const x = 15 + i * 108;
            return (
              rect(x, 62, 105, 61, wash, blue) +
              path(`M${x + 27} 94 h52 l-9 10 h-34 Z M${x + 42} 94 v-14 h16 v14`, blue)
            );
          }) +
          repeat(bikes, (i) => {
            const x = 15 + (3 * n + i) * 36;
            return (
              rect(x, 62, 33, 61, highlight, gold) +
              dot(x + 9, 98, 6, 'none', gold, 1.5) +
              dot(x + 24, 98, 6, 'none', gold, 1.5) +
              path(`M${x + 9} 98 l6 -11 h6 l3 11 h-8 l-3 -14`, gold, 1.4)
            );
          }) +
          label(120, 164, `${3 * n} h on the ferry`, blue) +
          label(335, 164, `${bikes} h on repairs`, gold);
        return [
          scene,
          `The crew can make ${n} ${n === 1 ? 'trip' : 'trips'} and repair ${bikes} bicycles. ${n < 4 ? 'One more trip would displace three repairs.' : 'There are no hours left for repairs.'}`,
        ];
      },
      result:
        'The opportunity cost is the value of the best alternative forgone. Here the alternative use of three hours is three repairs. If the crew instead had three idle hours, an extra trip could fit without losing any repairs.',
      check: [
        'A faster ferry takes two hours per trip. With a full day, what would a trip displace?',
        ['Two repairs', 'Three repairs'],
        0,
        'Each repair still uses one hour. The trade-off follows the work time required at the margin.',
      ],
      source: [
        'Federal Reserve Bank of St. Louis · Money and missed opportunities',
        'https://fraser.stlouisfed.org/title/page-one-economics-5939/money-missed-opportunities-701261/content/fulltext/frbsl-pageone-201910-money-missed-opportunities',
      ],
    },
    {
      id: 'majority',
      field: 'Society',
      subject: 'politics',
      title: 'A circle of majorities',
      question: 'Can every voter be consistent and the town still go round in circles?',
      keywords:
        'society politics democracy elections Condorcet paradox cycle social choice transit voting majority',
      related: ['fairness', 'tradeoffs', 'counterexample'],
      idea: 'An island town has three ways to reach the mainland. Three voters each rank all the options from best to worst. In a two-way vote, each person picks whichever of the pair they rank higher.',
      task: 'Compare each pair in turn. Look for an option that can defeat both rivals.',
      controls: [choice('Ballot', ['Ferry / bridge', 'Bridge / tunnel', 'Tunnel / ferry'])],
      plot([i]) {
        const options = ['Ferry', 'Bridge', 'Tunnel'];
        const a = at(options, i),
          b = at(options, (i + 1) % 3);
        const rankings = options.map((_, j) => [...options.slice(j), ...options.slice(0, j)]);
        const votes = rankings.map((row) => (row.indexOf(a) < row.indexOf(b) ? a : b));
        const count = votes.filter((v) => v === a).length;
        const scene =
          label(130, 28, 'First') +
          label(230, 28, 'Second') +
          label(330, 28, 'Third') +
          label(418, 28, 'Vote') +
          repeat(3, (j) => {
            const y = 67 + j * 50;
            return (
              label(42, y, `Voter ${j + 1}`, ink, 'middle', 16) +
              repeat(3, (k) => {
                const word = at(at(rankings, j), k),
                  x = 130 + k * 100;
                const chosen = word === at(votes, j);
                return (
                  (chosen
                    ? rect(x - 44, y - 23, 88, 33, word === a ? wash : highlight, word === a ? blue : gold)
                    : '') + label(x, y, word, word === a || word === b ? ink : 'var(--muted)')
                );
              }) +
              label(418, y, at(votes, j), at(votes, j) === a ? blue : gold)
            );
          });
        return [
          scene,
          `${a} beats ${b.toLowerCase()} by ${count} votes to ${3 - count}. Voters ${votes.flatMap((v, j) => (v === a ? [j + 1] : [])).join(' and ')} form the majority.`,
        ];
      },
      result:
        'Ferry beats bridge, bridge beats tunnel and tunnel beats ferry. Each voter has a clear order. Different pairs of voters make up the three winning majorities. This cycle is the Condorcet paradox.',
      check: [
        'A ferry beats a bridge in round one. Who wins when that winner then faces a tunnel?',
        ['Ferry', 'Tunnel'],
        1,
        'Voters 2 and 3 place tunnel above ferry. Changing the order of the contests can change the final winner.',
      ],
      source: [
        'Stanford Encyclopedia of Philosophy · Voting methods',
        'https://plato.stanford.edu/entries/voting-methods/',
      ],
    },
    {
      id: 'layers',
      field: 'History',
      subject: 'archaeology',
      title: 'Dating a buried floor',
      question: 'How much can one coin tell us about the age of a building?',
      keywords:
        'history archaeology dating layers chronology terminus post quem evidence ancient stratigraphy city coins',
      related: ['counterexample', 'ancestry', 'halves'],
      idea: 'Imagine a paved floor laid over fill containing coins struck in 1620 and 1640. A third coin dates to 1680. Archaeologists need to know how each coin came to be there. The dates and site in this section drawing are invented.',
      task: 'Move the newest coin from the sealed layer into a later trench. Which pieces of evidence still constrain the floor?',
      controls: [choice('1680 coin', ['In sealed fill', 'In a later cut'])],
      plot([late]) {
        const scene =
          rect(15, 45, 430, 24, faint) +
          repeat(11, (i) => line(15 + 40 * i, 45, 15 + 40 * i, 69, paper, 2)) +
          label(97, 33, 'paved floor') +
          rect(15, 69, 430, 110, highlight) +
          repeat(36, (i) =>
            line(
              29 + (i % 12) * 35,
              84 + Math.floor(i / 12) * 35,
              35 + (i % 12) * 35,
              81 + Math.floor(i / 12) * 35,
              faint,
              1,
            ),
          ) +
          (late
            ? path('M301 26 L311 162 L433 162 L440 26', blue, 2, paper) + label(371, 52, 'later cut', blue)
            : '') +
          repeat(3, (i) => {
            const x = 83 + 144 * i,
              y = i === 1 ? 136 : 113;
            const color = i === 2 && late ? blue : gold;
            return (
              dot(x, y, 29, paper, color, 2) +
              dot(x, y, 25, 'none', color, 1) +
              label(x, y + 6, at([1620, 1640, 1680], i), color)
            );
          }) +
          label(72, 172, 'sealed fill');
        return [
          scene,
          late
            ? 'The cut crosses the floor. The 1680 coin could have entered later. The 1640 coin still puts a lower bound on the floor date.'
            : 'All three coins were in the fill before paving. The latest coin means the floor could have been laid in 1680 or later.',
        ];
      },
      result:
        'The latest secure find gives a terminus post quem, an earliest possible date. A coin might circulate for decades before burial. Disturbance can separate the history of a find from that of the layer around it.',
      check: [
        'If the 1680 coin was sealed under the floor, could the floor date to 1720?',
        ['Yes', 'No'],
        0,
        'A lower bound still allows later dates. To narrow the interval we would also want an independent upper bound.',
      ],
      source: [
        'Smithsonian National Museum of Natural History · Terminus post quem (PDF)',
        'https://www.naturalhistory.si.edu/sites/default/files/media/file/wibtpqfinal.pdf',
      ],
    },
    {
      id: 'fairness',
      field: 'Philosophy',
      subject: 'polphil',
      title: 'Choosing behind a veil',
      question: 'Which travel plan would you support before you knew where you would live?',
      keywords:
        'philosophy ethics moral political justice Rawls original position veil ignorance fairness difference principle',
      related: ['majority', 'tradeoffs', 'counterexample'],
      idea: 'Two equally populated districts share a ferry. Imagine deciding how it runs before learning your address. This borrows one device from John Rawls’s original position. The figures show invented minutes of travel time saved per person each day.',
      task: 'Compare the plans first by the sum of the two savings and then by the smaller saving. Which rule could you defend to both districts?',
      controls: [choice('Compare by', ['Sum', 'Smaller saving'])],
      plot([min]) {
        const plans: [number, number][] = [
          [22, 2],
          [12, 9],
        ];
        const score = plans.map(([a, b]) => (min ? Math.min(a, b) : a + b));
        const scene =
          label(213, 21, 'minutes saved') +
          label(404, 21, min ? 'Smaller' : 'Sum') +
          repeat(2, (i) => {
            const y = 49 + i * 82;
            return (
              label(38, y + 23, `Plan ${i ? 'B' : 'A'}`) +
              repeat(2, (j) => {
                const v = at(at(plans, i), j),
                  start = y + 31 * j;
                return (
                  label(105, start + 6, j ? 'West' : 'East', ink, 'end', 16) +
                  rect(116, start - 10, v * 9, 20, j ? gold : blue) +
                  label(128 + v * 9, start + 6, v, ink, 'start')
                );
              }) +
              (at(score, i) > at(score, 1 - i) ? dot(405, y + 16, 23, wash, blue) : '') +
              label(405, y + 23, at(score, i), ink, 'middle', 22)
            );
          });
        return [
          scene,
          min
            ? 'Plan B guarantees at least 9 minutes saved in either district. Plan A guarantees only 2.'
            : 'Plan A saves 24 minutes per east–west pair, compared with 21 for B. Equal populations make the sum a fair comparison of totals.',
        ];
      },
      result:
        'A veil of ignorance removes the pull of your own address. People can still disagree about what matters. These two tests simplify that debate. Rawls’s theory concerns institutions, basic liberties and opportunities as well as the prospects of the least advantaged.',
      check: [
        'Which statement needs a value judgement beyond the numbers?',
        ['Plan A saves more total time.', 'The town ought to choose A.'],
        1,
        'The arithmetic establishes a total. To justify the policy, explain why that total should carry more weight than the distribution of gains.',
      ],
      source: [
        'Stanford Encyclopedia of Philosophy · Original position',
        'https://plato.stanford.edu/entries/original-position/',
      ],
    },
    {
      id: 'perspective',
      field: 'The arts',
      subject: 'painting',
      title: 'The vanishing point',
      question: 'How can a flat drawing make you feel you are standing on a street?',
      keywords:
        'the arts painting visual art drawing architecture street parallel projection horizon depth perspective vanishing point',
      related: ['grouping', 'winding', 'light'],
      idea: 'Look straight down a level street. The edges run parallel in the world. In one-point perspective their images run towards a common point at eye level. A painter can use that point to construct the street.',
      task: 'Shift the vanishing point across the page. Hide the guides. Which edges still appear to meet in the distance?',
      controls: [
        range('Vanishing point', 120, 340, 230, '', 5),
        choice('Construction', ['Show guides', 'Hide guides']),
      ],
      plot([vx, hide]) {
        const x = (u: number, t: number) => vx + (u - vx) * t;
        const y = (v: number, t: number) => 95 + (v - 95) * t;
        const ray = (u: number, v: number) => line(u, v, vx, 95, blue, 1.5, true);
        const scene =
          path(`M24 196 L${vx} 95 L436 196 Z`, 'none', 0, highlight) +
          repeat(2, (i) => {
            const side = i ? 436 : 24;
            return (
              path(`M${side} 196 L${vx} 95 L${side} 4 Z`, ink, 1.5, wash) +
              repeat(9, (k) => {
                const t = 1 / (1 + 0.38 * k);
                return (
                  line(x(side, t), y(196, t), x(side, t), y(4, t), ink, 1.15) +
                  line(x(24, t), y(196, t), x(436, t), y(196, t), faint, 0.7)
                );
              }) +
              line(side, 76, vx, 95, faint, 1)
            );
          }) +
          line(106, 196, vx, 95, ink, 2) +
          line(354, 196, vx, 95, ink, 2) +
          (hide
            ? ''
            : line(0, 95, 460, 95, gold, 1.5, true) +
              ray(24, 4) +
              ray(436, 4) +
              ray(24, 196) +
              ray(436, 196) +
              dot(vx, 95, 5, gold) +
              label(vx, 66, 'vanishing point', gold, 'middle', 16));
        return [
          scene,
          `The vanishing point is ${vx === 230 ? 'at the centre' : vx < 230 ? 'left of centre' : 'right of centre'}. The street edges aim towards it. The uprights stay vertical.`,
        ];
      },
      result:
        'Parallel lines heading away from the picture plane share a vanishing point when they have the same direction. The shrinking spaces between posts help us read depth even when the guide lines disappear.',
      check: [
        'Which pair stays parallel on this page?',
        ['Two vertical posts', 'The two kerbs'],
        0,
        'The vertical posts run parallel to the picture plane here. The kerbs run into depth and converge in the image.',
      ],
      source: [
        'Smarthistory · Brunelleschi’s experiment in linear perspective',
        'https://smarthistory.org/linear-perspective-brunelleschis-experiment/',
      ],
    },
  ];

  // Investigations can share a field with a first idea. Map edges are suggestions.
  const investigations = [
    {
      id: 'collision',
      field: 'Physics',
      subject: 'mechanics',
      title: 'Collision',
      question: 'When two bodies stick together, where does their motion go?',
      keywords: 'impact collision momentum sticking accretion formation earth inelastic',
      related: ['kinetic-energy', 'thermal-transfer', 'first-light'],
      idea: 'A moving cart hits a stationary cart and the two lock together. Momentum is shared between both carts, so the pair moves more slowly. Can the lost motion tell us how much energy became available for deformation, sound and warming?',
      task: 'Keep the incoming cart at 1 kg. Add mass to the parked cart and compare the speeds.',
      controls: [range('Incoming speed', 1, 10, 6, ' m/s'), range('Parked mass', 1, 5, 1, ' kg')],
      plot([speed, mass]) {
        const after = speed / (1 + mass);
        const initial = speed ** 2 / 2;
        const retained = initial / (1 + mass);
        const cart = (x: number, y: number, m: number, c: string) =>
          rect(x, y, 62, 32, c) +
          label(x + 31, y + 22, `${m} kg`, paper) +
          dot(x + 12, y + 36, 5) +
          dot(x + 50, y + 36, 5);
        const arrow = (x: number, y: number, v: number) =>
          line(x, y, x + v * 12, y, blue, 3) + path(`M${x + v * 12 - 6} ${y - 5}l6 5-6 5`, blue, 3);
        return [
          label(6, 30, 'Before', ink, 'start') +
            cart(90, 8, 1, blue) +
            arrow(161, 24, speed) +
            cart(340, 8, mass, gold) +
            label(6, 98, 'After', ink, 'start') +
            cart(90, 76, 1, blue) +
            cart(152, 76, mass, gold) +
            arrow(225, 92, after) +
            rect(10, 137, 440, 18, gold) +
            rect(10, 137, (440 * retained) / initial, 18, blue) +
            label(10, 183, `Motion ${retained.toFixed(2)} J`, blue, 'start') +
            label(450, 183, `Other ${(initial - retained).toFixed(2)} J`, gold, 'end'),
          `Together at ${after.toFixed(2)} m/s. Of the original ${initial} J, ${(initial - retained).toFixed(2)} J leave forward motion.`,
        ];
      },
      result:
        'Divide the incoming momentum by the combined mass to get the final speed. This demonstration assumes no outside push and perfectly sticking carts. A planetary impact also involves gravity, spin and escaping debris. The carts cannot tell us the fraction that heated Earth.',
      check: [
        'Two identical carts stick. The second starts at rest. How much kinetic energy remains in forward motion?',
        ['Half', 'All'],
        0,
        'The mass doubles and speed halves. Twice the mass times a quarter of the speed squared gives half the energy.',
      ],
      source: [
        'OpenStax · University Physics I, §9.4, Types of Collisions',
        'https://openstax.org/books/university-physics-volume-1/pages/9-4-types-of-collisions',
      ],
      target: 'earth',
      connects: ['mechanics'],
    },
    {
      id: 'thermal-transfer',
      field: 'Physics',
      subject: 'statmech',
      title: 'Thermal transfer',
      question: 'How much does a hot brake warm a cooler wheel?',
      keywords: 'heat warming specific heat capacity brake rim conduction equilibrium temperature',
      related: ['kinetic-energy', 'collision', 'first-atoms'],
      idea: 'Friction raises the internal energy of a brake. Once the bicycle stops, energy can still flow from the hotter pad to the cooler rim. This transfer caused by a temperature difference is heat.',
      task: 'Start the rim at 20 °C. Increase its heat capacity. Does the pad give up more energy or less?',
      controls: [
        range('Pad temperature', 20, 120, 80, ' °C', 5),
        range('Rim capacity', 100, 500, 200, ' J/K', 50),
      ],
      plot([hot, capacity]) {
        const end = 20 + ((hot - 20) * 100) / (capacity + 100);
        const transfer = (hot - end) * 100;
        const brake = window.brakeHeating;
        const comparison =
          brake === undefined
            ? ''
            : ` Your bicycle trial assigned ${brake.toFixed(1)} J to heating. If all of it stayed in this pad before contact, a pad starting at 20 °C would reach ${(20 + brake / 100).toFixed(1)} °C. With this rim they would settle at ${(20 + brake / (100 + capacity)).toFixed(1)} °C.`;
        const bar = (y: number, name: string, t: number, c: string) =>
          label(4, y + 18, name, ink, 'start') +
          rect(105, y, 235, 22, wash) +
          rect(105, y, (235 * t) / 120, 22, c) +
          label(452, y + 18, `${t.toFixed(1)} °C`, c, 'end');
        return [
          bar(15, 'Pad', hot, gold) +
            bar(61, 'Rim', 20, blue) +
            line(4, 105, 450, 105, faint) +
            bar(121, 'Together', end, ink) +
            label(230, 184, `${transfer.toFixed(0)} J transferred`, ink),
          `The pad gives up ${transfer.toFixed(0)} J. The rim gains the same amount. Both reach ${end.toFixed(1)} °C.${comparison}`,
        ];
      },
      result:
        'Each degree the pad cools releases 100 J in this example. Each degree the rim warms takes the capacity you chose. Balance those amounts to find the common temperature. These illustrative capacities stay constant. We ignore losses to air and predict the endpoint, not the cooling time.',
      check: [
        'The pad and rim reach the same temperature. What happens next in this isolated pair?',
        ['The pad keeps heating the rim', 'Net heat transfer stops'],
        1,
        'With no temperature difference there is no net heat flow, even if the two heat capacities differ.',
      ],
      source: [
        'OpenStax · University Physics II, §1.4, Heat Transfer, Specific Heat, and Calorimetry',
        'https://openstax.org/books/university-physics-volume-2/pages/1-4-heat-transfer-specific-heat-and-calorimetry',
      ],
      connects: ['kinetic-energy', 'statmech'],
    },
  ] satisfies (Lesson & { target?: string; view?: string; connects: string[] })[];

  const trials = new Map<string, Values>();
  // Only the hand-authored vocabulary above is used for figure markup.
  // Answers are kept local to each mount. They never affect what a reader may explore.
  function renderCore(host: HTMLElement, id: string) {
    const lesson = [...lessons, ...investigations].find((item) => item.id === id);
    if (!lesson) throw new RangeError('Unknown core lesson');
    const values: Values = [0, 0, 0];
    const [question, answers, correct, explanation] = lesson.check;
    const [credit, url] = lesson.source;
    const root = document.createElement('div');
    root.className = 'omd';
    root.innerHTML = `<p class="omd-idea">${lesson.idea}</p>
      <figure>
        <p class="omd-task">${lesson.task}</p>
        <svg viewBox="0 0 460 200" role="img" aria-label="${lesson.title}"></svg>
        <div class="omd-controls"></div>
        <figcaption aria-live="polite" aria-atomic="true"></figcaption>
      </figure>
      <p class="omd-result">${lesson.result}</p>
      <section class="omd-check">
        <h3>Check your understanding</h3>
        <p>${question}</p>
        <div class="omd-options" role="group" aria-label="${question}"></div>
        <p class="omd-reply" role="status"></p>
      </section>
      <p class="omd-source">Read further · <a href="${url}" target="_blank" rel="noopener noreferrer">${credit}</a></p>`;
    const svg = element<SVGSVGElement>(root, 'svg');
    const caption = element(root, 'figcaption');
    const redraw = () => {
      const [drawing, description] = lesson.plot(values);
      svg.innerHTML = drawing;
      svg.setAttribute('aria-label', `${lesson.title}. ${description}`);
      caption.textContent = description;
    };
    function buttons(group: Element, options: string[], current: number, choose: (index: number) => void) {
      const controls = options.map((option, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = option;
        button.setAttribute('aria-pressed', String(i === current));
        button.addEventListener('click', () => {
          controls.forEach((control, j) => {
            control.setAttribute('aria-pressed', String(i === j));
          });
          choose(i);
        });
        group.append(button);
        return button;
      });
    }
    for (const [index, control] of lesson.controls.entries()) {
      const row = document.createElement('div');
      row.className = 'omd-row';
      const initial = trials.get(id)?.[index] ?? control.start;
      values[index] = initial;
      function change(n: number) {
        values[index] = n;
        trials.set(id, values);
        redraw();
      }
      if ('options' in control) {
        row.innerHTML = `<span>${control.name}</span><div class="omd-options" role="group" aria-label="${control.name}"></div>`;
        buttons(element(row, '.omd-options'), control.options, initial, change);
      } else {
        row.innerHTML = `<label><span>${control.name}</span>
          <input type="range" min="${control.min}" max="${control.max}" value="${initial}" step="${control.step}" aria-label="${control.name}">
          <span class="omd-number">${initial}${control.unit}</span></label>`;
        const slider = element<HTMLInputElement>(row, 'input');
        slider.addEventListener('input', () => {
          element(row, '.omd-number').textContent = slider.value + control.unit;
          change(slider.valueAsNumber);
        });
      }
      element(root, '.omd-controls').append(row);
    }
    buttons(element(root, '.omd-check .omd-options'), answers, -1, (i) => {
      const reply = element(root, '.omd-reply');
      reply.textContent = (i === correct ? 'Exactly. ' : 'Look again. ') + explanation;
      reply.dataset.correct = String(i === correct);
    });
    redraw();
    host.replaceChildren(root);
  }

  const omniaCore = lessons.map(({ id, field, subject, title, question, keywords, related }) => ({
    id,
    field,
    subject,
    title,
    question,
    keywords,
    related,
  }));
  Object.assign(window, { omniaCore, renderCore, omniaInvestigations: investigations });
})();
