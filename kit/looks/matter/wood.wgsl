// Wood of a tree with needles, such as pine or fir: the rings of its years, and the cells that they are made of.
//
// The pattern is told in thousandths of a metre. The grain runs along x. The face toward z has lain in the weather, and the
// other sides have been sawn. A ring is all that lies equally far from the middle of the stem, and that was a line along x
// beside the piece. So one and the same rings show as arcs on the ends, and as long lines on the sides.

// Where the middle of the stem lay, along y and z.
const STEM = vec2f(23.0, -11.0);
// How wide the ring of a year is on the whole.
const A_YEAR = 2.25;
// How wide a cell is from side to side, and how wide outward: at the start of a year, and at its end.
const CELL = 0.0303;
const FIRST_CELL = 0.0339;
const LAST_CELL = 0.0200;
// How long a cell is.
const LONG_CELL = 3.4;
// How much of the softest wood the weather has worn away.
const WORN = 0.40;
// How thick the wall of a cell is, at the start of a year and at its end.
const FIRST_WALL = 0.0020;
const LAST_WALL = 0.0040;

// A place in the wood, as the tree has grown it.
struct InTree {
  // The way out from the middle of the stem, how far out it lies, and the angle round it.
  out: vec2f,
  far: f32,
  angle: f32,
  // The number of its year, how much of the year had gone, how wide its ring is, and three chances of that ring.
  year: f32,
  gone: f32,
  wide: f32,
  own: vec3f,
}

fn in_tree(at: vec3f, uneven: f32) -> InTree {
  let from_stem = at.yz - STEM;
  let straight = length(from_stem);
  // No stem is quite round, and none quite straight.
  let bend = 0.27 * sin(0.15 * at.x + 0.05 * at.y + 0.9) + 0.16 * sin(0.27 * at.x - 0.07 * at.z + 2.1) + 0.05 * sin(0.21 * at.x + 0.45 * at.y + 0.35 * at.z);
  let far = straight + bend + uneven;
  let years = far / A_YEAR + 0.07 * sin(1.3 * far) + 0.03 * sin(2.9 * far + 1);
  let year = floor(years);
  let wide = 1 / (1 / A_YEAR + 0.091 * cos(1.3 * far) + 0.087 * cos(2.9 * far + 1));
  let out = from_stem / straight;
  return InTree(out, far, atan2(from_stem.y, from_stem.x), year, years - year, wide, chances(u32(i32(year) + 900)));
}

// How dense the wood is that grew at that time of the year: 0 for the first of it, and 1 for the last.
fn density_at(tree: InTree) -> f32 {
  let half = 0.58 + 0.16 * tree.own.x;
  return smoothstep(half - 0.30, half + 0.26, tree.gone);
}

// How high the weather has left the wood of that time of the year standing: 1 for the last of it. The soft first wood wears
// away most, and the year begins with it at once.
fn stands_at(gone: f32, own: vec3f) -> f32 {
  return smoothstep(0.10, 0.86 + 0.09 * own.x, gone) * (1 - smoothstep(0.962, 0.999, gone));
}

// One of the cells that the wood is made of. All of them are pipes along the grain.
struct Pipe {
  // The place in it from its middle: from side to side, and outward. Then half of its hollow, along the same two ways.
  aside: vec2f,
  hollow: vec2f,
  own: vec3f,
}

fn pipe_at(tree: InTree, dense: f32) -> Pipe {
  let beside = tree.angle * A_YEAR * (tree.year + 0.5) / CELL;
  let column = floor(beside);
  // They stand in rows outward, and get flatter and flatter as the year goes on.
  let first = 1 / FIRST_CELL;
  let more = 1 / LAST_CELL - first;
  let gone = tree.gone;
  let start = chance(u32(i32(column) + 70000) * 31 + u32(i32(tree.year) + 40));
  let outward = tree.wide * gone * (first + more * gone * gone * gone / 4) + start;
  let row = floor(outward);
  let long = 1 / (first + more * gone * gone * gone);
  let wall = mix(FIRST_WALL, LAST_WALL, dense);
  let own = chances(corner_seed(vec3i(i32(column), i32(row), i32(tree.year))));
  let from_middle = vec2f((beside - column - 0.5) * CELL, (outward - row - 0.5) * long);
  return Pipe(from_middle, max(vec2f(CELL, long) / 2 - wall, vec2f(0.0012)), own);
}

// How far a place lies outside of the hollow of a cell, whose corners are round. It is less than 0 inside.
fn beyond_hollow(pipe: Pipe) -> f32 {
  let round = 0.55 * min(pipe.hollow.x, pipe.hollow.y);
  let past = abs(pipe.aside) - pipe.hollow + round;
  return length(max(past, vec2f(0))) + min(max(past.x, past.y), 0.0) - round;
}

// Thin sheets that stand on the way outward: one to each cell of a frame round the stem and along it, or none.
struct Sheet {
  // How far beside its middle a place lies, and how far along the grain. Then how thick the sheet is there from its middle on.
  beside: f32,
  along: f32,
  half: f32,
}

// `apart` is how far they stand from each other round the stem and along it. `half` is how thick they are and how high.
fn sheet_at(tree: InTree, x: f32, apart: vec2f, half: vec2f, often: f32, seed: i32) -> Sheet {
  let round = tree.angle * 28 / apart.x;
  let column = floor(round);
  let shift = chance(u32(i32(column) + 9000) * 7 + u32(seed));
  let along = x / apart.y + shift;
  let row = floor(along);
  let own = chances(corner_seed(vec3i(i32(column), i32(row), seed)));
  if (own.x > often) { return Sheet(1, 0, 0); }
  let high = half.y * (0.45 + 0.55 * own.y);
  let off = (along - row - 0.5 - 0.5 * (own.z - 0.5)) * apart.y;
  let beside = (round - column - 0.5 - 0.5 * (fract(own.x * 17.3) - 0.5)) * apart.x;
  return Sheet(beside, off, half.x * sqrt(max(1 - off * off / (high * high), 0.0)));
}

// How much of a pixel a line covers that is so thick, and how far from its middle the pixel lies.
fn line_of(beside: f32, half: f32, pixel: f32) -> f32 {
  let wide = max(half, 0.6 * pixel);
  return (1 - smoothstep(wide - 0.5 * pixel, wide + 0.5 * pixel, abs(beside))) * min(1.0, half / wide);
}

// Strands that lie over and beside each other along the grain: single cells, or some that hold together. The weather has
// loosened them.
struct Strand {
  // How high the one on top lies among the others: 0 where there is none, and 1 at most. How far beside its middle a place
  // lies, from -1 to 1. Then three chances of it.
  high: f32,
  side: f32,
  own: vec3f,
}

// `over` is how far across the grain a place lies, in widths of a strand, and `along` how far along it, in lengths of one.
// `pixel` is counted in widths.
fn strand_at(over: f32, along: f32, pixel: f32, seed: i32) -> Strand {
  var top = Strand(0, 0, vec3f(0.5));
  for (var layer = 0; layer < 3; layer += 1) {
    let nth = f32(layer);
    let beside = over + 0.37 * nth + 0.9 * sin((1.9 + 0.8 * nth) * along + 0.09 * over + 2.1 * nth);
    let column = i32(floor(beside));
    let down = along + strewn(vec3i(column, layer, seed)).x;
    let own = strewn(vec3i(column, i32(floor(down)), seed + layer + 1));
    // It gets thin toward its two ends.
    let to_end = 0.5 - abs(fract(down) - 0.5);
    let half = mix(0.28, 0.52, own.x) * sqrt(saturate(to_end / 0.12));
    let aside = fract(beside) - 0.5;
    let covers = (1 - smoothstep(half - 0.6 * pixel, half + 0.6 * pixel, abs(aside))) * min(1.0, half / (0.6 * pixel));
    let side = clamp(aside / max(half, 0.01), -1.0, 1.0);
    let high = (0.30 + 0.70 * own.y) * (1 - 0.35 * side * side) * covers;
    if (high > top.high) { top = Strand(high, side, own); }
  }
  return top;
}

// How deep a place lies under the sides of its solid that look out into the weather.
fn under_weather(speck: Speck) -> f32 {
  let start = speck.place - speck.middle;
  var least = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (flat.z > 0.2) { least = min(least, flat.w - dot(start, flat.xyz)); }
  }
  return least / speck.each;
}

// A cell that has come loose, on a thin rod along the grain. It has dried to a ribbon that twists, with a groove along each
// side and a row of round pits.
fn loose_cell(speck: Speck) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let own = strewn(vec3i(i32(stuff.wash.x * 900), 3, 5));
  let wave = hills(at / vec3f(0.34, 0.9, 0.9) + 5, pixel / 0.34);
  let twist = 2.4 * at.x + 1.3 * wave.w + 6.0 * own.x;
  // The flat way of the ribbon, and how far a place lies toward it or toward its edge.
  let flat = vec3f(0, cos(twist), sin(twist));
  let toward = dot(speck.facing, flat);
  let beside = dot(speck.facing, vec3f(0, -flat.z, flat.y));
  var facing = normalize(speck.facing + 1.5 * flat * sign(toward) * smoothstep(0.12, 0.45, abs(toward)));
  let fine = hills(at / vec3f(0.22, 0.011, 0.011) + 9, pixel / 0.011);
  let shows = smoothstep(0.0060, 0.0028, pixel);
  let groove = (1 - smoothstep(0.10, 0.34, abs(beside))) * shows;
  let along = at.x / 0.024 + 9 * own.y;
  let pit = length(vec2f((fract(along) - 0.5) * 0.024, 0.014 * beside)) / 0.0062;
  let has_pit = step(strewn(vec3i(i32(floor(along)), 11, i32(900 * own.z))).x, 0.55);
  let ring = has_pit * smoothstep(0.0034, 0.0016, pixel) * step(0.3, abs(toward));
  var wash = stuff.wash * (1 + 0.22 * wave.w + 0.20 * fine.w) * (1 - 0.30 * groove);
  wash *= 1 - ring * (0.62 * (1 - smoothstep(0.30, 0.52, pit)) - 0.22 * smoothstep(0.52, 0.74, pit) * (1 - smoothstep(0.90, 1.12, pit)));
  // Where it is thinner than a pixel, it does not stand out from the wood.
  let thin = 0.5 * speck.pixel / speck.radius;
  wash *= (1 - 0.42 * smoothstep(0.35, 1.0, thin)) * (1 - 0.32 * smoothstep(1.0, 3.0, thin));
  facing += 0.025 * vec3f(0.05, 1, 1) * fine.xyz + 0.35 * groove * beside * vec3f(0, -flat.z, flat.y);
  return Looked(max(wash, vec3f(0.002)), stuff.rough, normalize(facing), 0, 0);
}

fn wooden(speck: Speck, plainly: Looked) -> Looked {
  if (speck.sides.y == 0) { return loose_cell(speck); }
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let is_block = dot(speck.middle, speck.middle) < 1e-4 * speck.radius * speck.radius;
  // What stands on the block is told in lengths that meet end to end, and nothing shows where they do. Nor does it show where
  // they stand on the block, so that a sawn side goes on over both.
  let on_side = smoothstep(0.60, 0.75, max(abs(speck.facing.x), abs(speck.facing.y))) * step(0.0, speck.facing.z);
  let faces = normalize(speck.facing * select(vec3f(0.1, 1, 1), vec3f(1, 1, 1 - 0.9 * on_side), is_block));
  let wander = hills(at / vec3f(11.0, 2.1, 2.1) + 31, pixel / 2.1);
  let tree = in_tree(at, 0.055 * wander.w);
  let out = vec3f(0, tree.out);
  let aside = vec3f(0, -tree.out.y, tree.out.x);
  // How far a side cuts across the grain, and how far it is the one that has lain in the weather. What stands on top of the
  // block was left there by the weather.
  let sawn = 1 - smoothstep(0.04, 0.12, faces.z);
  let across = smoothstep(0.55, 0.80, abs(faces.x)) * select(sawn, 1.0, is_block);
  let stands = stands_at(tree.gone, tree.own);
  var deep = select(0.0, under_face(speck) / speck.each, is_block);
  if (deep < 0.8) { deep = under_weather(speck) + select(0.0, WORN * stands, is_block); }
  let weather = select(1 - sawn, smoothstep(0.45, 0.75, faces.z) * (1 - smoothstep(0.08, 0.20, deep)), is_block);

  // The first wood of a year begins at once where the last of the year before ends.
  let lean = out - faces * dot(out, faces);
  let step_out = pixel * max(length(lean), 0.08) / tree.wide;
  let edge = 1 - smoothstep(1 - max(step_out, 0.012), 1.0, tree.gone);
  let dense = density_at(tree) * edge;

  // Streaks along the grain, ever finer. Where the cells can be told apart they take over. The eye looks at a slant, so a
  // pixel sees more of the wood than it is wide.
  let flat_on = pixel / max(abs(dot(faces, speck.eye)), 0.25);
  let shows_cells = smoothstep(0.0125, 0.0070, flat_on);
  let streaks = hills_on_hills(at / vec3f(8.0, 0.40, 0.40) + 3, flat_on / 0.40, 2, 0.65) * (1 - 0.5 * shows_cells);
  let broad = hills(at.zxy / vec3f(5.0, 26.0, 5.0) + 13, pixel / 5.0).w;

  // Freshly sawn: pale where the year began, and brown where it ended.
  let pale = vec3f(0.78, 0.575, 0.345) * mix(vec3f(1.04, 0.99, 0.90), vec3f(0.97, 1.01, 1.08), 0.5 + 0.8 * broad);
  let dark = vec3f(0.42, 0.205, 0.082);
  var wash = mix(pale, dark, dense) * (1 + mix(0.30, 0.10, across) * streaks.w + 0.08 * broad);
  var rough = 0.70;
  var bumps = mix(0.08, 0.02, across) * vec3f(0.05, 1, 1) * streaks.xyz;

  var on_ray = 0.0;
  var beads = 1.0;
  if (weather < 1) {
    // The saw has left its marks: straight ones over an end, and wide arcs over a side.
    let blade = select(length(at.xz - vec2f(9.0, 95.0)), 0.96 * at.y + 0.28 * at.z + 0.012 * at.z * at.z, across > 0.5);
    let marks = hills(vec3f(blade / 0.42, 0.5, 0.05 * at.x), pixel / 0.42) * (1 - weather);
    wash *= 1 + 0.07 * marks.w;
    bumps += mix(0.05, 0.10, across) * marks.x * select(vec3f(-0.1, 0, -1), vec3f(0, 0.96, 0.28), across > 0.5);

    // Rays: bands of cells that lie the other way and lead outward. Cut along they are ribbons, and cut across short dashes.
    let shows_rays = smoothstep(0.10, 0.03, flat_on);
    let ray = sheet_at(tree, at.x, vec2f(0.17, 0.62), vec2f(0.0060, 0.15), 0.85, 3);
    on_ray = line_of(ray.beside, ray.half, flat_on) * shows_rays;
    let shows_beads = smoothstep(0.0050, 0.0022, pixel) * (1 - across);
    let bead = length(vec2f((fract(ray.along / 0.015) - 0.5) * 0.015, ray.beside)) / 0.0046;
    beads = 1 - 0.55 * shows_beads * (1 - smoothstep(0.7, 1.1, bead));
    wash = mix(wash, mix(vec3f(0.60, 0.36, 0.17), vec3f(0.86, 0.66, 0.42), max(across * 0.6, dense)), 0.75 * on_ray);

    // Pipes of resin, most of them in the last wood of a year. Cut across they are small holes with a brown rim, and cut along
    // brown lines.
    let shows_resin = smoothstep(0.13, 0.05, flat_on);
    if (shows_resin > 0) {
      let place = vec2f(tree.angle * 28, tree.far) / 0.95;
      let own = chances(corner_seed(vec3i(vec2i(floor(place)), 77)));
      let off = (fract(place) - 0.5 - 0.62 * (own.xy - 0.5)) * 0.95;
      let radius = 0.075 + 0.028 * own.z;
      let away = length(off * vec2f(1.0, 0.86));
      let there = step(own.x * 3.7 - floor(own.x * 3.7), 0.30 + 0.65 * dense) * shows_resin;
      let soft = max(0.7 * flat_on, 0.006);
      let rim = there * (1 - smoothstep(0.75 * radius, 1.3 * radius + soft, away));
      let hole = there * (1 - smoothstep(0.50 * radius - soft, 0.55 * radius + soft, away));
      wash = mix(wash, vec3f(0.30, 0.125, 0.035), 0.62 * rim);
      wash = mix(wash, mix(vec3f(0.20, 0.075, 0.018), vec3f(0.050, 0.020, 0.008), across), 0.85 * hole);
      rough = mix(rough, 0.30, 0.8 * rim);
    }
  }

  // What the weather has made of it: grey all over, and the soft first wood of each year worn away.
  var facing = faces;
  let skin = 1 - (1 - weather) * smoothstep(0.03, 0.30 + 0.10 * streaks.w, deep);
  if (skin > 0) {
    let slope = WORN * (stands_at(tree.gone + 0.012, tree.own) - stands_at(tree.gone - 0.012, tree.own)) / (0.024 * tree.wide);
    let relief = normalize(vec3f(0, -clamp(slope, -2.2, 1.2) * tree.out.x, 1));
    facing = normalize(mix(facing, relief, 0.6 * weather));
    // From close by its grey comes apart into strands of cells, and those into single ones. How far across the grain a place
    // lies is told along y, and on what is steep along z.
    let steep = abs(faces.y) > abs(faces.z);
    let turned_by = 28 * tree.angle;
    let over = select(-0.8 * tree.far - 0.6 * turned_by, 0.6 * tree.far - 0.8 * turned_by, steep);
    let shows_strands = weather * smoothstep(0.075, 0.030, flat_on);
    let shows_fibres = weather * smoothstep(0.0150, 0.0070, flat_on);
    var strands = 1.0;
    var lifted = 0.0;
    if (shows_strands > 0) {
      let strand = strand_at(over / 0.17, at.x / 6.5, flat_on / 0.17, 21);
      strands *= mix(1.0, (0.34 + 1.05 * strand.high) * (0.84 + 0.32 * strand.own.z), shows_strands);
      lifted += 0.45 * strand.side * step(1e-3, strand.high) * shows_strands;
    }
    if (shows_fibres > 0) {
      let fibre = strand_at(over / CELL, at.x / LONG_CELL, flat_on / CELL, 31);
      strands *= mix(1.0, (0.30 + 1.10 * fibre.high) * (0.84 + 0.32 * fibre.own.z), shows_fibres);
      lifted += 0.65 * fibre.side * step(1e-3, fibre.high) * shows_fibres;
    }
    bumps -= lifted * select(vec3f(0, 1, 0), vec3f(0, 0, 1), steep);
    // Small dark spots of the mould that turns old wood grey. They stand in patches.
    let shows_mould = weather * smoothstep(0.024, 0.010, flat_on);
    if (shows_mould > 0) {
      let place = vec2f(at.x / 0.13, over / 0.065);
      let own = strewn(vec3i(vec2i(floor(place)), 61));
      let off = (fract(place) - 0.5 - 0.6 * (own.xy - 0.5)) * vec2f(0.13, 0.065);
      let size = mix(0.005, 0.014, own.z * own.z) * (1 + 0.8 * streaks.w);
      let there = step(fract(own.x * 17.3 + own.y * 5.1), 0.02 + 0.60 * smoothstep(0.12, 0.50, hills(at / vec3f(1.7, 0.8, 0.8) + 47, pixel / 0.8).w));
      let spot = there * (1 - smoothstep(size - 0.6 * flat_on, size + 0.6 * flat_on, length(off * vec2f(0.75, 1)))) * min(1.0, size / flat_on);
      strands *= 1 - 0.82 * shows_mould * spot;
    }
    var worn = stuff.wash * mix(0.74, 1.12, stands) * (1 + mix(0.40, 0.24, shows_strands) * streaks.w + 0.14 * broad) * strands;
    // Some of its brown is left where the rain runs least.
    worn *= mix(vec3f(1), vec3f(1.10, 0.92, 0.76), smoothstep(0.0, 0.5, broad + 0.25 * wander.w - 0.25 * stands + 0.1));
    wash = mix(wash, worn * mix(vec3f(0.62, 0.50, 0.40), vec3f(1), weather), skin);
    rough = mix(rough, mix(stuff.rough, 0.62, stands), skin);
    bumps += weather * 0.10 * vec3f(0.04, 1, 0.4) * streaks.xyz;
  }

  // Cracks that came with the years in the weather. They lead inward along the rays, and end.
  let jagged = 0.045 * wander.w + 0.016 * streaks.w;
  let wide_one = sheet_at(tree, at.x, vec2f(4.3, 17.0), vec2f(0.055, 7.0), 0.72, 11);
  let thin_one = sheet_at(tree, at.x, vec2f(0.52, 3.6), vec2f(0.014, 1.5), 0.80, 12);
  let wide_half = wide_one.half * saturate(1 - deep / 4.0);
  let thin_half = thin_one.half * saturate(1 - deep / 0.35);
  var crack = 0.0;
  if (wide_half > 0) { crack = line_of(wide_one.beside + jagged, wide_half, pixel); }
  if (thin_half > 0) { crack = max(crack, 0.8 * line_of(thin_one.beside + 0.3 * jagged, thin_half, pixel)); }
  wash = mix(wash, vec3f(0.016, 0.013, 0.011), 0.94 * crack);
  rough = mix(rough, 0.95, crack);

  // The cells.
  if (shows_cells > 0 && weather < 1) {
    let pipe = pipe_at(tree, dense);
    let past = beyond_hollow(pipe);
    let open = (1 - smoothstep(-0.7 * pixel, 0.7 * pixel, past)) * shows_cells * (1 - on_ray) * (1 - crack) * (1 - weather);
    // Into the end of a pipe one sees down to its wall.
    let ways = vec2f(dot(speck.eye, aside), dot(speck.eye, out));
    let lamp = vec3f(dot(speck.lamp, aside), dot(speck.lamp, out), dot(speck.lamp, faces));
    let into = -ways / max(abs(speck.eye.x), 0.05);
    let room = (sign(into) * pipe.hollow - pipe.aside) / select(into, vec2f(1e-5), abs(into) < vec2f(1e-5));
    let sunk = max(min(room.x, room.y), 0.0);
    let is_side = room.x < room.y;
    let wall_faces = select(vec2f(0, -sign(into.y)), vec2f(-sign(into.x), 0), is_side);
    let width = 2 * select(pipe.hollow.y, pipe.hollow.x, is_side);
    let toward = dot(lamp.xy, wall_faces);
    let lit = saturate(toward * 1.3) * smoothstep(-0.3, 0.3, width * lamp.z / max(toward, 0.05) - sunk);
    let end_light = (0.30 + 1.15 * lit) / (1 + 0.35 * sunk / width);
    // Along the grain it lies open like a gutter, and has a row of round pits in its wall.
    let hollow = max(abs(pipe.aside.x / pipe.hollow.x), abs(pipe.aside.y / pipe.hollow.y));
    let level = normalize(vec2f(faces.z, -faces.y) + vec2f(1e-6, 0));
    let beside = pipe.aside.x * dot(level, aside.yz) + pipe.aside.y * dot(level, out.yz);
    let along = at.x / 0.0215 + 7 * pipe.own.y;
    let pit = length(vec2f((fract(along) - 0.5) * 0.0215, beside)) / 0.0080;
    let shows_pits = smoothstep(0.0036, 0.0016, flat_on) * (1 - dense) * (1 - across) * step(fract(pipe.own.z + 0.618 * floor(along)), 0.62);
    let ring = smoothstep(0.62, 0.84, pit) * (1 - smoothstep(0.92, 1.10, pit)) - 1.4 * (1 - smoothstep(0.20, 0.36, pit));
    let gutter = (0.42 + 0.50 * hollow * hollow) * (1 + 0.65 * ring * shows_pits);
    let light = mix(gutter, end_light, across);
    let walls = 1 + mix(0.24, 0.42, across) * (1 - dense) * shows_cells;
    let tone = 1 + 0.16 * (pipe.own.x - 0.5) * shows_cells;
    wash *= tone * mix(walls, light, open) * mix(1.0, beads, on_ray);
    bumps += (1 - across) * open * 0.85 * (aside * pipe.aside.x / pipe.hollow.x + out * pipe.aside.y / pipe.hollow.y) * vec3f(0, 1, 1);
  }
  facing -= bumps - facing * dot(bumps, facing);
  // No bump turns away from the eye.
  facing += speck.eye * max(0.0, 0.15 - dot(normalize(facing), speck.eye));
  return Looked(max(wash, vec3f(0.002)), saturate(rough), normalize(facing), 0, 0);
}
