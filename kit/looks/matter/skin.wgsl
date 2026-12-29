// Skin, and the leather that is made of it. Fine furrows run over it in a net, with finer ones between them, and pores open
// where they meet. The skin of somebody who is alive lets some light through, and small plates come off it. A recipe says so
// with a little `glow`. Leather has none, and no plates.
//
// The pattern is told in thousandths of a metre.

// How far apart the furrows lie, and the finer ones between them. Then how deep both are.
const FURROW = vec2f(0.40, 0.125);
const DEEP_FURROW = vec2f(0.021, 0.0050);
// How thick the upper skin is.
const UPPER_SKIN = 0.087;
// How wide a plate is that comes off it.
const PLATE = 0.038;
// How thick a bundle of threads is right under the surface, and how much thicker the bundles get for each millimetre further
// down.
const THIN_BUNDLE = 0.013;
const THICKER = 0.060;

// Where a pore lies: one to each field of a net, or none.
struct Pore {
  // The way from its middle, how wide it is, and three chances of it.
  out: vec2f,
  wide: f32,
  own: vec3f,
}

fn pore_at(at: vec2f) -> Pore {
  let share = at / 0.88;
  let base = floor(share - 0.5);
  var nearest = Pore(vec2f(9), 0, vec3f(0));
  for (var nth = 0; nth < 4; nth += 1) {
    let cell = base + vec2f(vec2i(nth & 1, nth >> 1));
    let own = strewn(vec3i(vec2i(cell), 733));
    if (own.z > 0.80) { continue; }
    let out = (share - cell - 0.5 - 0.55 * (own.xy - 0.5)) * 0.88;
    if (dot(out, out) < dot(nearest.out, nearest.out)) { nearest = Pore(out, mix(0.020, 0.046, own.z), own.yzx); }
  }
  return nearest;
}

// How high the skin lies at a place. Furrows run over it in three ways and cross. So the skin between them is laid out in small
// cushions with three or four sides.
fn skin_height(at: vec2f, pixel: f32) -> f32 {
  let bend = hills(vec3f(at / 1.9, 4.2), pixel / 1.9);
  var cushion = 1.0;
  for (var way = 0; way < 3; way += 1) {
    let turn = 0.35 + 1.08 * f32(way);
    let wide = FURROW.x * (0.90 + 0.14 * f32(way));
    let across = dot(at, vec2f(cos(turn), sin(turn))) / wide + 0.24 * bend[way];
    let along = dot(at, vec2f(-sin(turn), cos(turn)));
    // Each of them is deeper here than there.
    let nth = round(across);
    let own = strewn(vec3i(i32(nth), way, 39));
    let strong = 0.34 + 0.66 * smoothstep(-0.30, 0.45, hills(vec3f(along / 0.6, 1.7 * nth, 8.3 + f32(way)), pixel / 0.6).w + 0.5 * (own.x - 0.4));
    let away = abs(across - nth - 0.30 * (own.y - 0.5)) * wide;
    cushion *= 1 - strong * (0.55 * exp(-away * away / (0.026 * 0.026)) + 0.45 * exp(-away / 0.070));
  }
  let fine = mud(TURNED * vec3f(at / FURROW.y, 7.1), pixel / FURROW.y).x;
  let small = 1 - smoothstep(0.0, 0.34, fine);
  let pore = pore_at(at);
  let away = length(pore.out) / max(pore.wide, 1e-3);
  return -DEEP_FURROW.x * (1 - cushion) - DEEP_FURROW.y * small * small * cushion - 0.026 * exp(-away * away * 0.8);
}

fn furrowed(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let is_alive = step(0.0001, stuff.glow);
  if (speck.facing.z < 0.55) { return cut_skin(speck, is_alive); }

  let broad = hills(TURNED * at / 1.7 + 3, pixel / 1.7);
  let fine = hills_on_hills(TURNED * at / 0.11 + 9, pixel / 0.11, 2, 0.6);
  let step_aside = max(0.012, pixel);
  let high = skin_height(at.xy, pixel);
  let steep = (vec2f(skin_height(at.xy + vec2f(step_aside, 0), pixel), skin_height(at.xy + vec2f(0, step_aside), pixel)) - high) / step_aside;
  let shows = smoothstep(0.26, 0.06, pixel);

  // In a furrow lies less light, and what comes back out of there is redder.
  let deep = saturate(-high / 0.030);
  let reddened = mix(vec3f(1), mix(vec3f(0.62, 0.52, 0.48), vec3f(0.86, 0.69, 0.63), is_alive), deep);
  var wash = stuff.wash * (1 + 0.10 * broad.w + 0.07 * fine.w) * mix(vec3f(1), reddened, shows);
  // Blood shows through here more than there.
  wash *= mix(vec3f(1), vec3f(1.03, 0.95, 0.94), is_alive * saturate(0.4 + 1.2 * broad.x));
  var rough = stuff.rough + 0.10 * deep - 0.05 * fine.w;
  var lean = vec3f(shows * clamp(0.95 * steep, vec2f(-0.9), vec2f(0.9)), 0) + 0.022 * vec3f(fine.xy, 0);

  let pore = pore_at(at.xy);
  let into = smoothstep(1.0, 0.45, length(pore.out) / max(pore.wide, 1e-3)) * smoothstep(1.0, 0.35, pixel / 0.03);
  wash *= 1 - 0.62 * into;
  rough = mix(rough, 0.7, into);

  // Plates of dead skin, each no thicker than a thousandth of a millimetre. Some have come loose along one side.
  let plates = is_alive * smoothstep(0.55, 0.16, pixel / PLATE);
  if (plates > 0) {
    let plate = mud(TURNED * vec3f(at.xy / PLATE, 1.5), pixel / PLATE);
    let own = fract(vec2f(plate.z * 37.3, plate.z * 91.7));
    let seam = 1 - smoothstep(0.02, 0.05 + 0.7 * pixel / PLATE, plate.x);
    wash *= 1 + plates * (0.09 * (own.x - 0.5) - 0.12 * seam);
    lean += plates * vec3f(0.10 * (own - 0.5), 0);
    // A loose one is pale, and throws a line of shadow.
    let loose = step(0.88, own.y) * plates;
    wash = mix(wash, wash * 1.22 + vec3f(0.02), loose * (1 - seam));
    wash *= 1 - 0.35 * loose * seam;
  }
  let facing = normalize(speck.facing - (lean - speck.facing * dot(lean, speck.facing)));
  return Looked(max(wash, vec3f(0.002)), clamp(rough, 0.2, 1.0), facing, stuff.glow, 0);
}

// Cells side by side in rows, in a cut. How far a place is from the edge of its cell, the way from the middle of that, and
// three chances of it. All of it counts in cells.
struct InRow {
  edge: f32,
  out: vec2f,
  own: vec3f,
}

fn row_at(at: vec2f, seed: i32) -> InRow {
  let base = floor(at);
  var first = vec2f(9);
  var second = vec2f(9);
  var own = vec3f(0);
  for (var nth = 0; nth < 9; nth += 1) {
    let cell = base + vec2f(vec2i(nth % 3 - 1, nth / 3 - 1));
    let some = strewn(vec3i(vec2i(cell), seed));
    // Each row is shifted against the last.
    let shift = 0.5 * fract(0.5 * cell.y) * 2;
    let out = at - cell - vec2f(0.25 + shift, 0.5) - vec2f(0.44, 0.30) * (some.xy - 0.5);
    if (dot(out, out) < dot(first, first)) {
      second = first;
      first = out;
      own = some;
    } else if (dot(out, out) < dot(second, second)) {
      second = out;
    }
  }
  let across = first - second;
  return InRow(abs(dot(0.5 * (first + second), across)) / max(length(across), 1e-3), first, own);
}

// A side along which it was cut. In living skin the upper skin lies on the lower one, and reaches down into it. In leather
// the upper skin is gone. There are bundles of threads, fine ones above and thick ones below.
fn cut_skin(speck: Speck, is_alive: f32) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let deep = under_face(speck) / speck.each;
  let along = select(at.y, at.x, abs(speck.facing.y) > abs(speck.facing.x));
  let up = vec3f(0, 0, 1);
  let wave = hills(vec3f(along / 0.62, deep / 0.62, 3.3), pixel / 0.62);

  // The bundles run in waves, and get thicker further down. How many of them lie above a place follows from that, so that no
  // two of them ever meet in a ring.
  let thick = THIN_BUNDLE + THICKER * deep;
  let over = log(1 + THICKER / THIN_BUNDLE * max(deep + 0.030 * wave.w, -0.1)) / THICKER;
  let strand = strand_at(over, along / 0.44, pixel / thick, 17);
  let shows = smoothstep(1.0, 0.35, pixel / thick);
  let hair = 0.5 + 0.5 * sin(TURN * (over * 7.3 + 0.35 * sin(along / 0.021)));
  let hairs = smoothstep(0.30, 0.08, pixel / (thick / 7.3));
  let threads = mix(0.80, (0.34 + 0.74 * strand.high) * (0.82 + 0.36 * strand.own.z) * (1 - 0.20 * hairs * hair), shows);
  var wash = stuff.wash * mix(vec3f(1), vec3f(1.16, 1.00, 0.96), is_alive) * threads;
  var lean = up * (-0.55 * shows * strand.side * abs(strand.side));
  var rough = 0.62;

  if (is_alive > 0) {
    // The upper skin reaches down between knolls of the lower one, and each knoll has a small loop of blood in it.
    let turns = along / 0.118 + 0.20 * sin(along / 0.083) + 0.13 * sin(along / 0.037 + 1);
    let phase = fract(turns) - 0.5;
    let knoll = 0.5 + 0.5 * cos(TURN * phase);
    let own = strewn(vec3i(i32(floor(turns)), 5, 71));
    let edge = UPPER_SKIN + 0.026 - (0.034 + 0.022 * own.x) * knoll * knoll + 0.004 * sin(along / 0.017);
    let in_loop = vec2f(phase * 0.118 + (0.7 * own.z - 0.35) * max(deep - edge - 0.026, 0.0), deep - edge - 0.026);
    let bow = select(abs(in_loop.x), length(in_loop), in_loop.y < 0);
    let vessel = smoothstep(0.0042 + 0.6 * pixel, 0.0042 - 0.6 * pixel, abs(bow - 0.0085)) * step(in_loop.y, 0.11 + 0.05 * own.y) * step(0.0, deep - edge);
    wash = mix(wash, vec3f(0.40, 0.045, 0.036), 0.9 * vessel);
    lean *= 1 - vessel;
    // Thin cells lie between the threads and make them.
    let maker = row_at(vec2f(along / 0.052, deep / 0.022), 23);
    let is_maker = step(maker.own.z, 0.42) * smoothstep(1.0, 0.7, length(maker.out * vec2f(4.2, 7.5))) * smoothstep(0.012, 0.003, pixel);
    wash = mix(wash, vec3f(0.30, 0.13, 0.19), 0.75 * is_maker * step(0.012, deep - edge) * (1 - vessel));

    // Living cells: tall ones side by side at the foot, then round ones, and flat ones further up.
    const HORNY = 0.0121;
    const TALL = 0.0105;
    let upper = 1 - smoothstep(-0.6 * pixel, 0.6 * pixel, deep - edge);
    let up_here = saturate((deep - HORNY) / (edge - TALL - HORNY));
    let is_tall = deep > edge - TALL;
    let low = row_at(vec2f(along / 0.0072, 0.5), 31);
    let high = row_at(vec2f(along / 0.0135, 7 * pow(max(up_here, 1e-4), 0.72)), 37);
    var cell = high;
    var size = vec2f(0.0135, 0.0095);
    if (is_tall) {
      cell = low;
      cell.out.y = (deep - edge) / TALL + 0.45;
      cell.edge = min(low.edge, (0.5 - abs((deep - edge) / TALL + 0.5)) * TALL / 0.0072);
      size = vec2f(0.0072, TALL);
    }
    let line = smoothstep(0.02, 0.055 + 0.8 * pixel / size.x, cell.edge);
    let kernel = length(cell.out * select(vec2f(3.6, mix(6.0, 3.4, up_here)), vec2f(3.0, 3.1), is_tall));
    let is_kernel = smoothstep(1.0 + 1.6 * pixel / size.x, 1.0 - 1.6 * pixel / size.x, kernel) * smoothstep(0.10, 0.22, up_here);
    var living = mix(vec3f(0.80, 0.52, 0.42), vec3f(0.62, 0.33, 0.27), up_here) * (0.90 + 0.20 * cell.own.z);
    // The cells at the foot make the colour of the skin.
    living = mix(living, living * vec3f(0.62, 0.46, 0.42), smoothstep(0.55, 1.0, up_here) * smoothstep(-0.25, -0.05, -cell.out.y) );
    living = mix(living * vec3f(0.60, 0.50, 0.50), living, line);
    living = mix(living, vec3f(0.28, 0.10, 0.17) * (0.85 + 0.4 * smoothstep(0.55, 0.0, kernel)), 0.92 * is_kernel);
    // Dark grains lie in the last living cells.
    let grain = nearest_ball(vec3f(along, deep, 0.4) / 0.0021).w;
    let is_grain = smoothstep(0.34, 0.24, grain) * smoothstep(0.24, 0.12, up_here) * smoothstep(0.0011, 0.0005, pixel);
    living = mix(living, vec3f(0.26, 0.12, 0.18), 0.8 * is_grain);

    // The horny layer: dead plates, laid flat over each other.
    let leaf = (deep + 0.0011 * sin(along / 0.0061 + 9 * wave.y) + 0.0004 * sin(along / 0.0019)) / 0.00082;
    let plate = strewn(vec3i(i32(floor(leaf)), i32(floor(along / 0.034 + 0.41 * floor(leaf))), 3));
    let gap = min(fract(leaf), 1 - fract(leaf));
    let gaps = smoothstep(0.9, 0.3, pixel / 0.00082);
    let dead = stuff.wash * vec3f(1.12, 1.02, 0.90) * mix(0.84, (0.72 + 0.34 * plate.x) * mix(0.42, 1.0, smoothstep(0.04, 0.22 + 0.4 * plate.y, gap)), gaps);
    let is_dead = 1 - smoothstep(-0.6 * pixel, 0.6 * pixel, deep - HORNY);
    living = mix(living, dead, is_dead);
    wash = mix(wash, living, upper);
    let round_cell = (1 - is_dead) * smoothstep(0.35, 0.10, pixel / size.x) * smoothstep(0.30, 0.0, cell.edge);
    lean = mix(lean, 0.34 * round_cell * vec3f(cell.out.x, 0, -cell.out.y), upper);
    rough = mix(rough, 0.46, upper);
  }
  let facing = normalize(speck.facing + lean - speck.facing * dot(lean, speck.facing));
  return Looked(max(wash, vec3f(0.002)), rough, facing, 0.20, 0);
}

// A thin dry skin that has shrunk onto what it covers, such as a dead cell. Sharp folds run over it, and fine ones between
// them.
fn wrinkled(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = TURNED * (speck.place / speck.each) + 9 * speck.same;
  let fold = mountains(at, pixel);
  let small = mountains(at * 3.7 + 5, pixel * 3.7);
  let broad = hills(at / 3.1, pixel / 3.1);
  let high = 0.7 * fold.w + 0.3 * small.w;
  let steep = 0.115 * fold.xyz + 0.075 * small.xyz + 0.10 * broad.xyz;
  let wash = stuff.wash * (0.80 + 0.40 * high) * (1 + 0.08 * broad.w);
  let facing = normalize(speck.facing - (steep - speck.facing * dot(steep, speck.facing)));
  return Looked(max(wash, vec3f(0.002)), stuff.rough, facing, stuff.glow, 0);
}
