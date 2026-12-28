// How the outside of matter looks from close by. Each pattern is one that a recipe can name for a surface.
//
// A pattern belongs to its piece: it is worked out from the place in the piece, so it holds still while the piece moves
// and turns. It goes on to ever finer sizes, and leaves out those that are finer than a pixel.

const PLAIN = 0u;
// Clear crystal with a grey depth, full of fine cracks and veils: quartz, ice.
const GLASSY = 1u;
// Milky crystal that splits along flat steps, and shines all at once when they face the lamp: feldspar.
const MILKY = 2u;
// Dark sheets on sheets, like the pages of a book, that flash like metal: mica.
const FLAKY = 3u;
// Soft matter with a fine bumpy skin: a cell, a grain of starch, the coat of a virus.
const SOFT = 4u;
// A shell of glass with rows of ribs across it: a diatom.
const RIBBED = 5u;
// A skin of small lumps, and closer up of ever so many small balls side by side.
const BEADED = 6u;
// A thread wound round and round the z axis, layer on layer. Cut open, it shows the ends.
const WOUND = 7u;
// Clear skin or glass that is lit from the side, as in a microscope with a dark ground: its rim catches the light.
const RIMMED = 8u;
// The same, with a fine net all over it.
const NETTED = 9u;
// A clear ball with very many small cells of its colour set in its skin. Its middle is the middle of its piece.
const CELLED = 10u;

struct Looked {
  wash: vec3f,
  rough: f32,
  facing: vec3f,
  glow: f32,
}

// Smooth waves without order, from -1 to 1 along each axis. One wave is about as long as 1.
fn waves(place: vec3f) -> vec3f {
  let cell = floor(place);
  let within = place - cell;
  let blend = within * within * within * (within * (within * 6 - 15) + 10);
  let corner = vec3i(cell);
  var sum = vec3f(0);
  for (var nth = 0; nth < 8; nth += 1) {
    let step = vec3i(nth & 1, (nth >> 1) & 1, nth >> 2);
    let share = mix(1 - blend, blend, vec3f(step));
    sum += share.x * share.y * share.z * (2 * chances(corner_seed(corner + step)) - 1);
  }
  return sum;
}

fn corner_seed(corner: vec3i) -> u32 {
  let bits = vec3u(corner + 32768);
  return stirred(bits.x + (bits.y << 10) + (bits.y >> 22)) + stirred(bits.z * 7919 + 13);
}

// Waves on waves, each finer and lower than the last, down to the size of a pixel. The first is as long as `size`.
fn cloudy(place: vec3f, size: f32, pixel: f32, falls: f32) -> vec3f {
  var sum = vec3f(0);
  var long = size;
  var high = 1.0;
  for (var nth = 0; nth < 7; nth += 1) {
    let shows = smoothstep(1.5, 4.0, long / pixel);
    if (shows <= 0) { break; }
    sum += high * shows * waves(place / long + f32(nth) * 17.3);
    long /= 2.17;
    high *= falls;
  }
  return sum;
}

// Small balls side by side, anyhow, one to each cell of a frame of cells that are 1 wide. Tells the way from the middle of
// the nearest one, and how far off that is.
fn nearest_ball(place: vec3f) -> vec4f {
  let corner = floor(place - 0.5);
  var least = 9.0;
  var way = vec3f(0);
  for (var nth = 0; nth < 8; nth += 1) {
    let cell = vec3i(corner) + vec3i(nth & 1, (nth >> 1) & 1, nth >> 2);
    let bits = corner_seed(cell);
    let own = vec3f(vec3u(bits, bits >> 10, bits >> 20) & vec3u(1023)) / 1023;
    let between = place - (vec3f(cell) + 0.22 + 0.56 * own);
    let square = dot(between, between);
    if (square < least) {
      least = square;
      way = between;
    }
  }
  return vec4f(way, sqrt(least));
}

// How much a skin lights up toward its rim, where the eye looks along it.
fn rim_of(facing: vec3f, eye: vec3f) -> f32 {
  let aside = 1 - abs(dot(facing, eye));
  return aside * aside * (0.25 + 0.75 * aside);
}

// How many rows of cells each of six sides of a ball has. Six times its square is their number.
const ROWS_OF_CELLS = 18.0;

// How near a way out of the middle of a ball leads to one of the cells in its skin: 1 for its middle, and 0 outside it.
fn cell_at(out: vec3f, pixel: f32) -> f32 {
  let far = abs(out);
  var turned_out = out;
  var side = 0.0;
  if (far.y >= far.x && far.y >= far.z) { turned_out = out.yzx; side = 2; } else if (far.z >= far.x) { turned_out = out.zxy; side = 4; }
  let ahead = turned_out.x;
  if (ahead < 0) { side += 1; }
  // Equal steps of the angle, so that the cells in the corners of a side are no smaller.
  let place = (atan(turned_out.yz / ahead) * (4 / 3.141592654) + 1) / 2 * ROWS_OF_CELLS;
  let cell = clamp(floor(place), vec2f(0), vec2f(ROWS_OF_CELLS - 1));
  let bits = corner_seed(vec3i(vec2i(cell), i32(side)));
  let own = vec2f(vec2u(bits, bits >> 10) & vec2u(1023)) / 1023;
  let middle = tan(((cell + 0.28 + 0.44 * own) / ROWS_OF_CELLS * 2 - 1) * (3.141592654 / 4));
  let toward = normalize(vec3f(1, middle) * sign(ahead));
  let radius = 0.0215 * (0.85 + 0.3 * f32((bits >> 20) & 1023) / 1023);
  let soft = max(pixel, 0.004);
  return 1 - smoothstep(radius - soft, radius + soft, distance(turned_out, toward));
}

// What a surface looks like at a place of its piece. `edge` tells how far away the next grain begins, `each` how wide a
// grain or the whole piece is, `pixel` how wide one pixel is there, and `sight` leads to the eye.
fn looked(stuff: Stuff, place: vec3f, own: u32, edge: f32, each: f32, pixel: f32, facing: vec3f, sight: vec3f, is_cut: bool) -> Looked {
  let same = 2 * chances(own) - 1;
  var out = Looked(stuff.wash * (1 + 0.05 * same.x), stuff.rough, facing, stuff.glow);
  let eye = normalize(sight);
  switch stuff.look {
    case GLASSY: {
      // The line of sight goes on inside. What it meets there is seen through the surface, and moves behind it.
      let inward = -eye;
      var veils = 0.0;
      var bright = 0.0;
      for (var nth = 1; nth <= 3; nth += 1) {
        let deep = place + inward * each * 0.11 * f32(nth);
        let cloud = cloudy(deep, each * 0.9, pixel * 2, 0.55);
        veils += smoothstep(0.1, 0.75, cloud.x + 0.35 * cloud.y) / f32(nth);
        bright += pow(saturate(1 - abs(cloud.z * 1.6)), 14.0) / f32(nth);
      }
      let fine = cloudy(place, each * 0.4, pixel, 0.62);
      out.wash = stuff.wash * (0.62 + 0.16 * same.y + 0.42 * veils) + vec3f(0.10, 0.11, 0.12) * bright;
      out.rough = saturate(stuff.rough + 0.10 * fine.x);
      out.facing = normalize(facing + 0.10 * fine + 0.05 * same);
    }
    case MILKY: {
      let steps = normalize(same + 0.001);
      let level = dot(place, steps) / each;
      let fine = cloudy(place, each * 0.8, pixel, 0.6);
      // Thin streaks of another feldspar run through it, all one way.
      let streaks = smoothstep(0.55, 0.9, sin(34 * level + 4 * fine.x) * 0.5 + 0.5 + 0.25 * fine.y);
      out.wash = stuff.wash * (0.90 + 0.13 * fine.x + 0.10 * same.y) + 0.07 * streaks;
      out.rough = saturate(stuff.rough + 0.12 * fine.z);
      // It breaks along flat steps, so all of a grain shines at one moment.
      let flat = select(-steps, steps, dot(steps, facing) > 0);
      out.facing = normalize(mix(facing, flat, 0.22) + 0.07 * fine);
    }
    case FLAKY: {
      let sheets = normalize(same + 0.001);
      let level = dot(place, sheets) / each;
      let fine = cloudy(place, each * 0.7, pixel, 0.6);
      let lines = waves(vec3f(level * 60, 3.0, 7.0)).x * smoothstep(1.0, 3.0, each / 60 / pixel);
      let flat = select(-sheets, sheets, dot(sheets, facing) > 0);
      let on_edge = 1 - abs(dot(sheets, facing));
      out.wash = stuff.wash * (0.85 + 0.35 * lines * on_edge + 0.2 * fine.x);
      out.rough = mix(stuff.rough * 0.7, 0.6, on_edge * 0.6);
      out.facing = normalize(mix(facing, flat, 0.55 * (1 - 0.5 * on_edge)) + 0.05 * fine);
    }
    case SOFT: {
      let bumps = cloudy(place, each * 0.35, pixel, 0.7);
      out.wash = stuff.wash * (1 + 0.16 * bumps.x);
      out.facing = normalize(facing + 0.30 * bumps);
    }
    case RIBBED: {
      // The boat lies along x, and z leads out of its two broad faces. Fine ribs run from its keel to its sides, and fan
      // out from the middle. Where nothing lies behind it, the ribs and the rim are what catches the light.
      let rib = each * 0.004;
      let near_middle = 1 - smoothstep(0.0, each * 0.10, abs(place.x));
      let leant = abs(place.x) + abs(place.y) * mix(-0.10, 0.75, near_middle);
      let on_face = smoothstep(0.30, 0.55, abs(normalize(facing * vec3f(0.2, 1, 1)).z));
      let keel = 1 - smoothstep(each * 0.0012, each * 0.0030 + pixel, abs(place.y));
      let gap = 1 - smoothstep(each * 0.006, each * 0.011, abs(place.x));
      let shows = smoothstep(2.0, 5.0, rib / pixel) * on_face * (1 - keel) * (1 - gap);
      let ribs = 0.5 + 0.5 * cos(TURN * leant / rib);
      // Close up each rib is a row of fine holes.
      let holes = smoothstep(4.0, 9.0, rib * 0.45 / pixel) * (0.5 + 0.5 * cos(TURN * place.y / (rib * 0.45)));
      let bright = shows * ribs * (1 - 0.6 * holes);
      let line = on_face * smoothstep(1.0, 3.0, each * 0.0024 / pixel) * (1 - gap) * (1 - smoothstep(each * 0.0003, each * 0.0009 + pixel, abs(place.y)));
      out.wash = stuff.wash * (1 + 0.35 * bright);
      out.glow += 0.62 * rim_of(facing, eye) + 0.62 * bright + 0.9 * line + 0.20 * on_face * keel;
      out.facing = normalize(facing + vec3f(0.30 * shows * sin(TURN * leant / rib) * sign(place.x), 0, 0));
    }
    case BEADED: {
      // Lumps as wide as a hundredth of the reach, and on them balls a quarter as wide.
      let lump = nearest_ball(place / (each * 0.0125));
      let ball = nearest_ball(place / (each * 0.0026));
      let lumps = smoothstep(2.0, 6.0, each * 0.0125 / pixel);
      let balls = smoothstep(2.5, 8.0, each * 0.0026 / pixel);
      out.wash = stuff.wash * (1 + 0.06 * same.x) * (1 - 0.34 * lumps * smoothstep(0.30, 0.72, lump.w)) * (1 - 0.42 * balls * smoothstep(0.34, 0.74, ball.w));
      out.facing = normalize(facing + 0.62 * lumps * lump.xyz + 1.15 * balls * ball.xyz);
    }
    case WOUND: {
      let step = each * 0.0192;
      let swayed = place + 0.45 * step * waves(place / (step * 7));
      let out_from = length(swayed.xy);
      let layer = round(out_from / (step * 0.866));
      let shift = 0.5 * abs(layer % 2);
      let turn_at = round(swayed.z / step + shift) - shift;
      let aside = vec2f(out_from / step - 0.866 * layer, swayed.z / step - turn_at) * 2;
      let shows = smoothstep(2.0, 6.0, step / pixel);
      let deep = length(aside);
      out.wash = stuff.wash * (1 + 0.10 * waves(vec3f(layer * 3.1, turn_at * 1.7, 5.5)).x) * mix(0.62, 1.12 - 0.80 * smoothstep(0.55, 1.06, deep), shows);
      let away = vec3f(swayed.xy / max(out_from, 1e-6) * aside.x, aside.y);
      out.facing = normalize(facing + 0.85 * shows * away);
    }
    case RIMMED: {
      let rim = rim_of(facing, eye);
      out.glow += 0.55 * rim;
      if (stuff.clear <= 0) {
        // It is drawn as solid and seems clear: its middle takes on the colour of what fills the sample.
        let through = mix(sample.dark, sample.light, 0.5) + stuff.wash * 0.20;
        let aside = 1 - abs(dot(facing, eye));
        out.wash = mix(through, stuff.wash, saturate(0.12 + 1.2 * aside * aside));
      }
    }
    case NETTED: {
      let size = each * 0.0034;
      let shows = smoothstep(3.0, 9.0, size / pixel);
      let near = nearest_ball(place / size);
      let line = shows * smoothstep(0.42, 0.72, near.w);
      out.wash = stuff.wash * (1 + 0.5 * line);
      out.glow += 0.55 * rim_of(facing, eye) + 0.10 * line;
      out.facing = normalize(facing + 0.10 * shows * near.xyz);
    }
    case CELLED: {
      let radius = length(place);
      let on = place / radius;
      // The far side shows through a clear ball.
      let far_side = on - 2 * dot(on, eye) * eye;
      let seen = pixel / radius;
      let shows = smoothstep(0.050, 0.018, seen);
      let cells = mix(0.23, cell_at(on, seen), shows);
      let beyond = mix(0.23, cell_at(far_side, seen), shows) * step(0.001, stuff.clear);
      let green = max(cells, 0.45 * beyond);
      let is_clear = stuff.clear > 0;
      let between = select(stuff.wash * 0.42, mix(stuff.wash, vec3f(0.62, 0.72, 0.58), 0.6), is_clear);
      out.wash = mix(between, stuff.wash, green);
      out.glow += select(0.10 * cells, 2.6 * cells + 1.0 * beyond + 0.5 * rim_of(facing, eye), is_clear);
      if (!is_clear) { out.facing = normalize(facing + 0.4 * (cells - 0.3) * on); }
    }
    default: {}
  }
  // Two grains never quite touch. A thin dark line stands between them, and never gets thinner than a pixel.
  let thin = max(0.012, 1.2 * pixel / each);
  let seam = 1 - smoothstep(0.0, thin, edge);
  out.wash *= 1 - 0.55 * seam * min(1.0, 0.012 / thin + 0.25);
  if (is_cut) { out.rough = mix(out.rough, 0.35, 0.5); }
  return out;
}
