// A block that has grown together out of grains, as rock has. Each sort has grown in a shape of its own, and glass fills what
// the others have left. The eye goes on into the glass, down to the grain that lies behind it.

// How wide a grain is beside what is told of all of them: a crystal with flat sides, and a pile of sheets.
const BLOCK = vec3f(1.30, 0.94, 0.82);
const PILE = vec3f(1.42, 1.18, 0.60);
// In each cube so wide, beside a large grain, there is one small grain.
const SMALL = 0.52;

// A grain, and what it is made of.
struct Grown {
  stuff: u32,
  grain: u32,
  // How far away the next grain begins, in shares of how wide a grain is.
  edge: f32,
}

// Three ways at right angles to each other: those along which a crystal has grown, and along which it splits.
fn ways_of(own: u32) -> mat3x3f {
  let one = normalize(2 * chances(own * 7 + 911) - 1 + vec3f(0.001, 0.002, 0.003));
  let other = normalize(cross(one, 2 * chances(own * 7 + 912) - 1 + vec3f(0.003, 0.001, 0.002)));
  return mat3x3f(one, other, cross(one, other));
}

// How far a crystal has to grow until it comes to a place.
fn growth_to(out: vec3f, own: u32, look: u32) -> f32 {
  let round = length(out);
  if (look == GLASSY) { return 1.05 * round; }
  let along = abs(out * ways_of(own));
  if (look == FLAKY) {
    let share = along / PILE;
    return mix(length(share), 1.2 * max(share.x, max(share.y, share.z)), 0.55);
  }
  let share = along / BLOCK;
  return mix(round, 1.22 * max(share.x, max(share.y, share.z)), 0.78);
}

fn grain_at(place: vec3f, each: f32) -> Grown {
  let cells = samples[which].cells.xyz;
  let share = clamp((place / samples[which].box.xyz + 1) / 2, vec3f(0), vec3f(0.99999));
  let cell = vec3u(share * vec3f(cells));
  let near = rows[samples[which].rows.w + (cell.z * cells.y + cell.y) * cells.x + cell.x];
  var least = 1e9;
  var second = 1e9;
  var out = Grown(0, 0, 0);
  for (var nth = 0u; nth < 12; nth += 1) {
    let seed = (near[nth / 4] >> (8 * (nth % 4))) & 0xffu;
    let at = bitcast<vec4f>(rows[samples[which].rows.z + 2 * seed]);
    let stuff = stuff_of(seed);
    let away = growth_to(place - at.xyz, seed, stuffs[stuff].look) - at.w;
    if (away < least) {
      if (seed != out.grain) { second = least; }
      least = away;
      out.grain = seed;
      out.stuff = stuff;
    } else if (away < second && seed != out.grain) {
      second = away;
    }
  }
  out.edge = (second - least) / each;

  // Between the large grains, and inside of them, lie small ones. Each is of the same sort as some large one.
  let wide = SMALL * each;
  let base = floor(place / wide - 0.5);
  for (var nth = 0; nth < 8; nth += 1) {
    let cell = base + vec3f(vec3i(nth & 1, (nth >> 1) & 1, nth >> 2));
    let own = corner_seed(vec3i(cell) + 500);
    let some = chances(own);
    // A dark flake is found among the small ones twice as often as among the large.
    let many = (samples[which].rows.w - samples[which].rows.z) / 2;
    var stuff = stuff_of(own % many);
    if (stuffs[stuff].look != FLAKY) {
      stuff = stuff_of((own >> 9) % many);
      if (stuffs[stuff].look != FLAKY && (own & 0x30000000u) != 0) { continue; }
    }
    let at = (cell + 0.5 + 0.7 * (some - 0.5)) * wide;
    // Many are very small, and few are half as wide as a large one.
    let chance_of_size = fract(some.x * 17.3 + some.z * 5.1);
    let size = wide * (0.13 + 0.37 * chance_of_size * chance_of_size);
    let inside = (size - growth_to(place - at, own, stuffs[stuff].look)) / each;
    if (inside > 0) {
      out = Grown(stuff, own | 0x10000u, inside);
    } else {
      out.edge = min(out.edge, -inside);
    }
  }
  return out;
}

// The stuff that a grain of the block is made of.
fn stuff_of(grain: u32) -> u32 {
  let sort = rows[samples[which].rows.z + 2 * grain + 1].x;
  return samples[which].firsts.y + sorts[samples[which].firsts.z + sort / 4][sort % 4];
}

// Small things strewn about, one in each cell or none. It tells how deep in one of them a place lies: 1 in its middle, 0
// at its rim, and less than 0 outside. The last number is a seed of its own.
struct Strewn {
  inside: f32,
  own: u32,
}

fn strewn_at(place: vec3f, flat: f32) -> Strewn {
  let base = floor(place - 0.5);
  var best = Strewn(-1e9, 0);
  for (var nth = 0; nth < 8; nth += 1) {
    let cell = base + vec3f(vec3i(nth & 1, (nth >> 1) & 1, nth >> 2));
    let own = corner_seed(vec3i(cell));
    let some = chances(own);
    let out = place - cell - 0.5 - 0.62 * (some - 0.5);
    let size = 0.10 + 0.40 * fract(some.x * 13.7 + some.y * 7.9);
    let axis = normalize(some.yzx * 2 - 1.001);
    let inside = 1 - length(out + axis * dot(out, axis) * flat) / size;
    if (inside > best.inside) { best = Strewn(inside, own); }
  }
  return best;
}

// Sheets that run through a grain in slow bends, one beside the other: cracks, and planes of small holes. It tells how far
// along the line of sight the first of them lies, in shares of a grain, or nothing below 0.
fn sheet_across(place: vec3f, into: vec3f, way: vec3f, bend: f32, shift: f32) -> f32 {
  let depths = vec4f(0, 0.17, 0.42, 0.80);
  var before = dot(place, way) + bend * waves(place * 1.4 + shift).x;
  for (var nth = 1; nth < 4; nth += 1) {
    let there = place + into * depths[nth];
    let now = dot(there, way) + bend * waves(there * 1.4 + shift).x;
    let level = max(floor(before), floor(now));
    if (floor(before) != floor(now)) {
      return mix(depths[nth - 1], depths[nth], saturate((level - before) / (now - before)));
    }
    before = now;
  }
  return -1;
}

// How brightly a flat place inside throws the lamp back to the eye.
fn flash(way: vec3f, halfway: vec3f, sharp: f32) -> f32 {
  return pow(saturate(abs(dot(normalize(way), halfway))), sharp);
}

fn glassy_grain(speck: Speck, edge: f32, halfway: vec3f) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let eye = speck.eye;
  let each = speck.each;
  let pixel = speck.pixel;
  let own = speck.own;
  let same = speck.same;
  let into = refract(-eye, facing, 0.645);
  let at = place / each;

  // Down through the glass to what lies behind it.
  var behind = vec3f(0.10, 0.11, 0.12);
  var far = 1.7;
  var now = own;
  var last = 0.0;
  var rim = edge;
  for (var nth = 0; nth < 5; nth += 1) {
    let next = 0.05 + 0.13 * f32(nth) + 0.05 * f32(nth * nth);
    let there = place + into * next * each;
    let found = grain_at(there + each * 0.07 * waves(there / each * 2.3), each);
    if (found.grain != now) {
      now = found.grain;
      if (stuffs[found.stuff].look != GLASSY) {
        far = last + (next - last) * rim / max(rim + found.edge, 1e-4);
        behind = stuffs[found.stuff].wash * (1 + 0.35 * waves((at + into * far) * 7.0).x);
        break;
      }
    }
    last = next;
    rim = found.edge;
  }
  let smoke = pow(stuff.wash, vec3f(1.30, 1.38, 1.52) * (1 + 0.35 * same.x));
  let clear = pow(smoke, vec3f(far * 1.6));
  let cloud = waves(at * 1.7 + 9).x * 0.5 + 0.5;
  var wash = behind * clear * 0.9 + (1 - clear) * stuff.wash * (0.13 + 0.15 * cloud);

  // Cracks, and planes of tiny holes that healed long ago.
  let ways = ways_of(own);
  let crack = sheet_across(at, into, ways[0] * 1.9, 0.75, 3 * same.y);
  var glow = 0.0;
  if (crack >= 0) {
    let there = at + into * crack;
    let some = waves(there * 3.1 + 40);
    let fine = waves(there * 13.0 + 7);
    let open = smoothstep(0.02, 0.16, some.x + 0.22 * fine.x);
    let bright = flash(ways[0] + 0.55 * some + 0.12 * fine, halfway, 14.0);
    let hue = 0.5 + 0.5 * cos(TURN * ((some.y + 0.2 * fine.y) * vec3f(2.0, 2.4, 2.9) + vec3f(0, 0.12, 0.28)));
    let reached = pow(smoke, vec3f(crack));
    wash += open * (0.05 + 0.60 * bright) * mix(vec3f(0.9, 0.95, 1), hue, 0.22) * reached;
    glow += open * bright * bright * 0.12;
  }
  let veil = sheet_across(at + 5, into, ways[1] * 2.6, 0.5, 5 * same.z);
  if (veil >= 0) {
    let there = at + into * veil;
    let many = smoothstep(-0.15, 0.55, waves(there * 2.2 + 80).y);
    let size = 0.012;
    let shows = smoothstep(1.5, 5.0, size * each / pixel);
    var holes = 0.30;
    if (shows > 0) {
      let hole = strewn_at(there / size, 0);
      holes = mix(holes, smoothstep(0.0, 0.35, hole.inside) * 1.1, shows);
    }
    wash += many * holes * 0.32 * vec3f(0.92, 0.96, 1) * pow(smoke, vec3f(veil));
  }
  let fine = cloudy(at, 0.11, pixel / each, 0.7);
  wash *= 1 + 0.10 * fine.x;
  return Looked(wash, saturate(stuff.rough + 0.02 * fine.y), normalize(facing + 0.012 * fine + 0.010 * same), glow, 0);
}

fn milky_grain(speck: Speck, edge: f32, halfway: vec3f) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let eye = speck.eye;
  let each = speck.each;
  let pixel = speck.pixel;
  let same = speck.same;
  let ways = ways_of(speck.own);
  let into = refract(-eye, facing, 0.65);
  let at = place / each;
  let dot_size = pixel / each;
  // It is a little clear, so what is cloudy in it lies below its surface.
  let cloud = cloudy(at + 0.06 * into, 0.55, dot_size, 0.60);
  let grit = cloudy(at, 0.070, dot_size, 0.74);
  // The redder of the two feldspars holds thin wavy streaks of the other one. The paler one has grown as many thin plates.
  let red = saturate(3.2 * (stuff.wash.r - stuff.wash.b) / stuff.wash.r - 0.55);
  let along = at * ways;

  let across = along.y * 24 + 1.1 * cloud.x + 0.30 * grit.x;
  let pieces = waves(vec3f(along.x * 5.5, across * 0.9, along.z * 5.5));
  let streaks = smoothstep(0.35, 0.95, 0.5 + 0.5 * sin(TURN * across + 2.2 * pieces.y)) * smoothstep(-0.15, 0.45, pieces.x) * smoothstep(1.0, 3.5, 0.042 / dot_size);

  let half = floor(1.3 * along.x + 0.35 * cloud.y + same.z);
  let plate = waves(vec3f(along.z * 34, 1.5 + same.x, half * 3.1)).x + 0.5 * waves(vec3f(along.z * 95, 7.5, half * 1.7)).x;
  let plates = smoothstep(-0.06, 0.06, plate) * smoothstep(0.8, 3.0, 0.03 / dot_size);

  let rim = 1 - smoothstep(0.02, 0.15, edge + 0.05 * cloud.x);
  let core = smoothstep(0.16, 0.50, edge + 0.16 * cloud.y);
  var wash = stuff.wash * (0.80 + 0.22 * cloud.x + 0.15 * grit.x + 0.26 * same.y);
  wash *= mix(vec3f(0.97, 1.0, 1.0), vec3f(1.05, 0.97, 0.88), 0.5 + 0.30 * cloud.z + 0.55 * same.x);
  wash = mix(wash, vec3f(0.70, 0.65, 0.58), 0.24 * red * streaks);
  wash = mix(wash, vec3f(dot(wash, vec3f(0.35, 0.5, 0.15))) * vec3f(1.06, 1.0, 0.93), red * (0.18 + 0.30 * saturate(same.z)));
  wash *= 1 + (1 - red) * (0.15 * plates - 0.08);
  // Its middle has begun to weather. Its rim is clear.
  wash *= 1 + 0.06 * rim;
  wash = mix(wash, wash * vec3f(0.70, 0.72, 0.68), core * saturate(0.35 + 0.55 * cloud.y + 0.55 * grit.y));

  // It splits along two ways. The splits are fine lines that begin and end anywhere.
  let split = vec2f(along.y * 6.3 + 0.08 * cloud.y, along.z * 8.1 + 0.10 * cloud.x);
  let off = abs(fract(split) - 0.5) / vec2f(6.3, 8.1);
  let thin = max(0.0020, 0.7 * dot_size);
  let runs = waves(vec3f(floor(split.x) * 3.7, along.x * 2.6, floor(split.x) * 1.3 + 5)).x;
  let runs_too = waves(vec3f(along.x * 2.2, floor(split.y) * 4.1, 11)).x;
  let lines = (1 - smoothstep(vec2f(0.3 * thin), vec2f(1.3 * thin), off)) * vec2f(smoothstep(0.12, 0.3, runs), smoothstep(0.2, 0.4, runs_too));
  wash *= 1 - 0.45 * max(lines.x, lines.y) * min(1.0, 0.0026 / thin);

  // Below the surface it has split already. All those splits lie one way, so a whole grain flashes when they face the lamp.
  let steps = normalize(ways[1] + 0.05 * pieces + (1 - red) * 0.07 * (plates - 0.5) * ways[0]);
  let shines = flash(steps, halfway, 90.0) + 0.6 * flash(ways[2], halfway, 90.0);
  wash += vec3f(0.95, 0.93, 0.88) * shines * (0.30 + 0.25 * cloud.x + 0.2 * plates);

  var out = Looked(wash, saturate(stuff.rough + 0.05 * grit.z), facing, 0, 0);
  out.facing = normalize(facing + 0.016 * grit + 0.012 * same);
  return out;
}

fn flaky_grain(speck: Speck, edge: f32, halfway: vec3f) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let each = speck.each;
  let pixel = speck.pixel;
  let own = speck.own;
  let ways = ways_of(own);
  let at = place / each;
  let dot_size = pixel / each;
  let cloud = cloudy(at, 0.40, dot_size, 0.62);
  // The sheets are bent a little, and lie in packs. Each pack is turned a little against the next.
  let level = dot(at, ways[2]) + 0.030 * cloud.x;
  let pack = level * 26 + 0.8 * cloud.y;
  let tilt = 2 * chances(own * 31 + u32(i32(floor(pack)) + 512)) - 1;
  let sheets = normalize(ways[2] + 0.20 * tilt + 0.07 * cloud);
  let on_edge = 1 - abs(dot(sheets, facing));
  let fine = waves(vec3f(level * 190, 3.0, 7.0)).x * smoothstep(1.0, 3.0, 1.0 / 190 / dot_size);
  let finer = waves(vec3f(level * 900, 5.0, 2.0)).x * smoothstep(1.0, 3.0, 1.0 / 900 / dot_size);
  let lines = fine + 0.7 * finer;
  // Small plates lie a little askew, and glint one by one.
  let plate = strewn_at(at / 0.075 + 0.35 * cloud, 0.6);
  let askew = 2 * chances(plate.own + 77) - 1;
  let shows = smoothstep(2.0, 6.0, 0.075 / dot_size);
  let small = askew * shows;
  let shines = flash(sheets + 0.16 * small, halfway, 34.0);
  let bronze = vec3f(0.50, 0.34, 0.20);
  var wash = stuff.wash * (0.70 + 0.5 * cloud.x + 0.30 * tilt.x + 0.5 * lines * on_edge);
  // At a thin rim light comes through it, and is brown.
  wash += bronze * (0.016 * (1 - smoothstep(0.0, 0.05, edge)) + 0.035 * saturate(tilt.y + lines) * on_edge);
  wash += bronze * shines * (0.36 + 0.16 * lines);
  var out = Looked(max(wash, vec3f(0.002)), mix(0.14, 0.30, on_edge) + 0.04 * small.x, facing, 0, 0);
  let flat = select(-sheets, sheets, dot(sheets, facing) > 0);
  out.facing = normalize(facing + 0.10 * (1 - on_edge) * flat + 0.05 * lines * ways[2] + 0.03 * small);
  return out;
}

// Which way the ground of a broken side faces, and how much light comes to it. Milky crystal splits in flat steps, dark sheets
// come off as one flat, and glass breaks in shells.
fn split_by(look: u32, at: vec3f, own: u32, facing: vec3f, dot_size: f32, toothed: vec3f) -> vec4f {
  let bent = waves(at * 1.15 + 31);
  let same = 2 * chances(own * 13 + 5) - 1;
  if (look == GLASSY) {
    let shell = length(at * 1.0 - 2.2 * same);
    let rings = sin(shell * 21 + 4 * bent.x) * smoothstep(0.2, 0.8, bent.y + 0.5);
    let way = facing + 0.85 * bent + 0.35 * same + 0.10 * rings * normalize(at + 0.01) + 0.05 * toothed;
    return vec4f(normalize(way), 1 + 0.25 * bent.z);
  }
  let ways = ways_of(own);
  // The way that lies best across the side is the one that it has split along.
  var flat = ways[2];
  var other = ways[1];
  if (look != FLAKY && abs(dot(ways[1], facing)) > abs(dot(ways[2], facing))) {
    flat = ways[1];
    other = ways[2];
  }
  flat *= select(-1.0, 1.0, dot(flat, facing) > 0);
  let lean = flat - facing * dot(flat, facing);
  let far = length(lean);
  let along = lean / max(far, 1e-3);
  let across = cross(facing, along);
  // Here and there it has jumped from one flat to the next. Those steps are long, uneven and close together or far apart.
  let line = vec3f(dot(at, along) + 0.03 * toothed.x, dot(at, across), 3.7 * same.x);
  let jumps = waves(line * vec3f(3.1, 0.75, 1) + 11).x + 0.45 * waves(line * vec3f(9.5, 1.9, 1) + 23).x;
  let sharp = clamp(5 * dot_size, 0.035, 0.4);
  let level = jumps + 0.30 * same.y;
  let wall = smoothstep(0.24 - sharp, 0.24 + sharp, level) * (1 - smoothstep(0.40 - sharp, 0.40 + 2 * sharp, level));
  let ground = facing + 0.55 * lean + 0.16 * bent + 0.09 * toothed + 0.16 * (smoothstep(0.24, 0.40, level) - 0.5) * across;
  let side = facing - 0.75 * lean + 0.12 * toothed + 0.25 * bent;
  let shade = (1 + 0.10 * same.x + 0.10 * bent.z + 0.10 * toothed.z) * (1 - 0.25 * wall);
  return vec4f(normalize(mix(ground, side, wall)), shade);
}

// What a block of grains looks like at a place of its outside, or where a knife went through it.
fn grains_looked(place: vec3f, each: f32, pixel: f32, facing: vec3f, sight: vec3f) -> Looked {
  let eye = normalize(sight);
  let at = place / each;
  let dot_size = pixel / each;
  // The sides of grains are never flat. They wave and are toothed, down to the size of a pixel.
  let toothed = cloudy(at, 0.13, dot_size, 0.50);
  let found = grain_at(place + each * (0.07 * waves(at * 2.3) + 0.026 * toothed), each);
  let stuff = stuffs[found.stuff];
  let lamp = into_sample(picture.lamp.xyz);
  let speck = Speck(stuff, place, facing, sight, eye, lamp, pixel, each, found.grain, 2 * chances(found.grain) - 1, vec2u(0), vec3f(0), 1, false);
  let halfway = normalize(lamp + eye);
  var out: Looked;
  switch stuff.look {
    case GLASSY: { out = glassy_grain(speck, found.edge, halfway); }
    case FLAKY: { out = flaky_grain(speck, found.edge, halfway); }
    case MILKY: { out = milky_grain(speck, found.edge, halfway); }
    default: { out = looked(speck); }
  }
  // Where two grains meet there is a fine line, dark here and gone there.
  let thin = max(0.006, 1.1 * dot_size);
  let seam = (1 - smoothstep(0.15 * thin, thin, found.edge)) * saturate(0.55 + 1.3 * toothed.y) * min(1.0, 0.006 / thin + 0.3);
  out.wash *= 1 - 0.50 * seam;
  // The upper side is polished. The others are broken, and there each sort has split in its own way.
  let broken = 1 - smoothstep(0.35, 0.75, facing.z);
  if (broken > 0) {
    let split = split_by(stuff.look, at, found.grain, facing, dot_size, toothed);
    out.wash *= mix(1, split.w, broken);
    out.rough = mix(out.rough, select(0.30, 0.20, stuff.look == GLASSY), broken);
    out.facing = normalize(mix(out.facing, split.xyz, broken));
    out.wash *= 1 - 0.45 * broken * (1 - smoothstep(0.0, 0.07, found.edge));
  }
  return out;
}
