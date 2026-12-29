// Cloth, and the threads that it is woven from. In the face of a block one set of threads runs along y, and the other along
// x. A thread along y goes over three of the others and under the fourth, and its neighbour does so one thread further on.
// So the cloth has slanting ridges. Each thread is spun from very many fibres, which lie aslant round it.
//
// The pattern is told in thousandths of a metre.

// How far apart the threads lie that run along y, and those along x.
const THREADS = vec2f(0.3413, 0.5);
// Half as wide as they are where they are pressed against each other, and half as thick.
const HALF_THREAD = vec2f(0.182, 0.236);
const HALF_THICK = vec2f(0.096, 0.104);
// How far the middle of a thread goes up and down.
const SWAYS = 0.080;
// After how many threads the weave begins again.
const WEAVE = 4.0;
// How many fibres lie side by side round a thread, how wide each of them is, and how many of them one meets on the way along
// it. That is once round for each 1.66 mm.
const FIBRES = 46.0;
const FIBRE = 0.0178;
const SLANT = 27.7;

// The thread that lies on top at a place.
struct OnThread {
  // Whether it runs along y, how far along it the place lies, and how far beside its middle, from -1 at one edge to 1.
  upright: bool,
  along: f32,
  side: f32,
  // How high the place lies, and how steeply it rises along x and y.
  high: f32,
  steep: vec2f,
  number: i32,
}

// How much a thread has turned to the other side of the cloth, so many threads from where it does: 1 there, and 0 from the next
// one on. Then how steeply that changes.
fn turns_over(away: f32) -> vec2f {
  let near = clamp(away / 0.90, -1.0, 1.0) * TURN / 2;
  return vec2f(0.5 + 0.5 * cos(near), -0.5 * sin(near) * TURN / 2 / 0.90 * step(abs(away), 0.90));
}

fn thread_at(at: vec2f) -> OnThread {
  // Where a thread along y goes under, the one that comes up there pushes it aside. So all of them wind a little.
  let row = at.x / THREADS.x;
  let winds = 0.050 * sin((at.y / THREADS.y + round(row)) * TURN / WEAVE);
  let share = vec2f(row + winds / THREADS.x * (1 - pow(abs(2 * (row - round(row))), 3.0)), at.y / THREADS.y);
  let nth = round(share);
  // Where the nearest crossing lies at which this thread along y goes under, and that one along x comes up.
  let from_under = share.y - (WEAVE * round((share.y + nth.x) / WEAVE) - nth.x);
  let from_over = share.x - (WEAVE * round((share.x + nth.y) / WEAVE) - nth.y);
  let under = turns_over(from_under);
  let over = turns_over(from_over);
  // A thread is thicker here and thinner there, and it is squeezed where it goes under.
  let uneven = 0.5 * hills(vec3f(at * vec2f(1.3, 0.21), 3.7), 0.02).w;
  let half = HALF_THREAD * (1 + vec2f(uneven, -uneven)) * vec2f(1.06 - 0.34 * under.x, 1.04);
  let side = (share - nth) * THREADS / half;
  let round_x = sqrt(max(1 - side.x * side.x, 0.0));
  let round_y = sqrt(max(1 - side.y * side.y, 0.0));
  let first = select(-1.0, SWAYS * (1 - 2 * under.x) + HALF_THICK.x * round_x, abs(side.x) < 1);
  let second = select(-1.0, SWAYS * (2 * over.x - 1) + HALF_THICK.y * round_y, abs(side.y) < 1);
  if (first >= second) {
    let steep = vec2f(-HALF_THICK.x * side.x / max(round_x, 0.22) / half.x, -2 * SWAYS * under.y / THREADS.y);
    return OnThread(true, at.y, side.x, first, steep, i32(nth.x));
  }
  let steep = vec2f(2 * SWAYS * over.y / THREADS.x, -HALF_THICK.y * side.y / max(round_y, 0.22) / half.y);
  return OnThread(false, at.x, side.y, second, steep, i32(nth.y));
}

// What the fibres of a thread do at a place on it: how light they are, which way they lean to its side and along it, and how
// much of it is a gap between them.
struct Fibres {
  tone: f32,
  lean: vec2f,
  gap: f32,
}

// `around` says how far round the thread the place lies, in turns, and `along` how far along it.
fn fibres_at(around: f32, along: f32, pixel: f32, seed: i32) -> Fibres {
  let size = pixel / FIBRE;
  let shows = smoothstep(0.9, 0.30, size);
  let strand = strand_at(around * FIBRES + SLANT * along, along / 0.75, max(size, 0.02), seed * 37);
  // A fibre has dried to a flat ribbon that twists, with a groove along each of its two flat sides.
  let twist = along / 0.021 * (0.6 + 0.5 * strand.own.z) + 9 * strand.own.x;
  let close = smoothstep(0.24, 0.07, size);
  let turned_up = sin(twist);
  let groove = (1 - smoothstep(0.10, 0.42, abs(strand.side + 0.45 * cos(twist)))) * abs(turned_up);
  let tone = mix(1.0, (0.52 + 0.62 * strand.high) * (0.86 + 0.30 * strand.own.z), shows) * (1 + close * (0.16 * turned_up - 0.24 * groove));
  let lean = shows * (0.85 * strand.side * strand.side * sign(strand.side) + close * 0.30 * cos(twist));
  return Fibres(tone, vec2f(lean, -0.52 * lean), 1 - smoothstep(0.0, 0.30, strand.high));
}

// The fibres of a thread that has been cut across, each a bean with a slit where it was hollow. Tells how much of the place
// is fibre, how light that is, and how much of it is slit.
fn cut_fibres(at: vec2f, pixel: f32, seed: i32) -> vec3f {
  let share = at / 0.0172;
  let base = floor(share - 0.5);
  var best = vec3f(-1, 1, 0);
  for (var nth = 0; nth < 4; nth += 1) {
    let cell = base + vec2f(vec2i(nth & 1, nth >> 1));
    let own = strewn(vec3i(vec2i(cell), seed));
    let turn = TURN / 2 * own.z;
    let out = share - cell - 0.5 - 0.30 * (own.xy - 0.5);
    let way = vec2f(cos(turn) * out.x + sin(turn) * out.y, cos(turn) * out.y - sin(turn) * out.x);
    // It is bent like a bean.
    let bent = vec2f(way.x, way.y - 0.42 * way.x * way.x + 0.05);
    let inside = 1 - length(bent / vec2f(0.66, 0.38 + 0.08 * own.x));
    if (inside > best.x) {
      let slit = 1 - smoothstep(0.03, 0.03 + max(0.05, pixel / 0.0172), abs(bent.y) + max(abs(bent.x) - 0.33, 0.0));
      best = vec3f(inside, 0.80 + 0.40 * own.y, slit);
    }
  }
  let edge = max(pixel / 0.0172 * 1.6, 0.10);
  return vec3f(smoothstep(-0.02, edge, best.x), best.yz);
}

// A loose fibre that lies over the threads: one to each field of a net, or none.
struct Loose {
  // How much of the pixel it covers, how much shadow it throws there, and which way it faces.
  covers: f32,
  shades: f32,
  lean: vec2f,
}

fn loose_at(at: vec2f, field: f32, pixel: f32, lamp: vec3f, seed: i32) -> Loose {
  let share = at / field;
  let base = floor(share - 0.5);
  var all = Loose(0, 0, vec2f(0));
  for (var nth = 0; nth < 4; nth += 1) {
    let cell = base + vec2f(vec2i(nth & 1, nth >> 1));
    let own = strewn(vec3i(vec2i(cell), seed));
    if (own.x > 0.62) { continue; }
    let turn = TURN * own.z;
    let along = vec2f(cos(turn), sin(turn));
    let across = vec2f(-along.y, along.x);
    let out = share - cell - 0.5 - 0.35 * (own.yz - 0.5);
    let far = dot(out, along);
    let bend = 1.7 * (fract(own.x * 23.1) - 0.5);
    let line = bend * far * far + 0.055 * sin(9 * far + 20 * own.y);
    let steep = 2 * bend * far + 0.495 * cos(9 * far + 20 * own.y);
    let away = (dot(out, across) - line) / sqrt(1 + steep * steep) * field;
    let ends = 1 - smoothstep(0.42, 0.52, abs(far) + 0.12 * own.y);
    let half = 0.0082;
    let covers = line_of(away, half, pixel) * ends;
    if (covers > all.covers) {
      all.covers = covers;
      all.lean = (across - steep * along) / sqrt(1 + steep * steep) * clamp(away / half, -1.0, 1.0);
    }
    let shifted = away + dot(across, lamp.xy) * 0.034;
    all.shades = max(all.shades, (1 - smoothstep(0.3 * half, 2.6 * half + pixel, abs(shifted))) * ends);
  }
  return all;
}

// A thread by itself, on a form that runs along y. Where that has flat ends, the thread was cut across there.
fn spun(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  let seed = i32(speck.own % 911u) + 3;
  if (speck.sides.y > 0 && abs(speck.facing.y) > 0.7) {
    let ends = cut_fibres(at.xz, pixel, seed);
    let shows = smoothstep(1.0, 0.35, pixel / 0.0172);
    let fine = hills(TURNED * at / 0.011, pixel / 0.011);
    let wash = stuff.wash * mix(0.62, mix(0.10, ends.y * (1 - 0.80 * ends.z), ends.x), shows) * (1 + 0.16 * fine.w);
    // Light comes along the fibres from inside.
    return Looked(max(wash, vec3f(0.002)), 0.9, normalize(speck.facing + 0.10 * fine.xyz), 0.22, 0);
  }
  let around = atan2(speck.facing.x, speck.facing.z) / TURN;
  let fibres = fibres_at(around, at.y, pixel, seed);
  let across = normalize(cross(vec3f(0, 1, 0), speck.facing) + vec3f(1e-5, 0, 0));
  let wash = stuff.wash * fibres.tone * (1 + 0.10 * speck.same.x) * (1 - 0.55 * fibres.gap);
  let facing = speck.facing + 0.75 * (fibres.lean.x * across + fibres.lean.y * vec3f(0, 1, 0));
  return Looked(max(wash, vec3f(0.002)), stuff.rough, normalize(facing), 0, 0);
}

fn woven(speck: Speck, plainly: Looked) -> Looked {
  if (speck.sides.y == 0) { return spun(speck, plainly); }
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  if (speck.facing.z < 0.55) { return cut_cloth(speck); }

  let broad = hills(TURNED * at / 2.3 + 5, pixel / 2.3);
  // No thread is quite straight.
  let place = at.xy + 0.030 * vec2f(hills(vec3f(at.x * 1.1, at.y * 0.34, 1.5), 0.02).w, hills(vec3f(at.y * 0.9, at.x * 0.34, 8.5), 0.02).w);
  let on = thread_at(place);
  let shows = smoothstep(1.4, 4.0, THREADS.x / pixel);
  let own = strewn(vec3i(on.number, select(7, 3, on.upright), 91));
  let fibres = fibres_at(asin(clamp(on.side, -1.0, 1.0)) / TURN, on.along + own.x, pixel / max(sqrt(1 - on.side * on.side), 0.35), on.number * 2 + select(1001, 0, on.upright));

  // What lies deep between the threads gets little light, and the ridges throw a shadow away from the lamp.
  let toward = speck.lamp.xy / max(speck.lamp.z, 0.3);
  let step_out = 0.105;
  let higher = thread_at(place + toward * step_out).high - on.high - step_out;
  let shaded = smoothstep(0.0, 0.055, higher);
  let open = smoothstep(-0.13, 0.13, on.high);
  let edge = smoothstep(0.62, 1.0, abs(on.side));
  let dark = mix(0.34, 1.0, open) * (1 - 0.34 * shaded) * (1 - 0.34 * edge);

  let tone = (1 + 0.16 * (own.y - 0.5)) * (1 + 0.10 * broad.w);
  var wash = stuff.wash * tone * mix(0.86, fibres.tone * dark * (1 - 0.40 * fibres.gap) * 1.12, shows);
  // Where cloth is worn, the fibres on its ridges have gone pale.
  wash = mix(wash, wash * 1.18 + vec3f(0.012), shows * smoothstep(0.10, 0.17, on.high));

  let along = select(vec2f(1, 0), vec2f(0, 1), on.upright);
  let across = select(vec2f(0, 1), vec2f(1, 0), on.upright);
  var steep = clamp(on.steep, vec2f(-1.9), vec2f(1.9));
  steep -= 0.62 * (fibres.lean.x * across + fibres.lean.y * along);
  var facing = vec3f(-0.80 * shows * steep - 0.05 * broad.xy, 1);

  // Loose fibres.
  var rough = stuff.rough;
  let loose_shows = smoothstep(2.2, 0.8, pixel / 0.0164);
  if (loose_shows > 0) {
    for (var layer = 0; layer < 2; layer += 1) {
      let loose = loose_at(at.xy + 0.37 * f32(layer), select(1.15, 0.74, layer == 1), pixel, speck.lamp, 501 + layer);
      wash *= 1 - 0.38 * loose_shows * loose.shades * (1 - loose.covers);
      wash = mix(wash, stuff.wash * 1.30 + vec3f(0.018), 0.88 * loose_shows * loose.covers);
      facing = mix(facing, vec3f(0.9 * loose.lean, 1), 0.88 * loose_shows * loose.covers);
    }
  }
  return Looked(max(wash, vec3f(0.002)), rough, normalize(facing), 0, 0);
}

// A side along which the cloth was cut. The threads that led toward it are cut across, and others lie along it.
fn cut_cloth(speck: Speck) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  // Whether the threads along y are the ones that are cut across there.
  let first = abs(speck.facing.y) > abs(speck.facing.x);
  let along = select(at.y, at.x, first);
  let inward = select(at.x, at.y, first);
  let apart = select(THREADS.y, THREADS.x, first);
  let other = select(THREADS.x, THREADS.y, first);
  let half = select(HALF_THREAD.y, HALF_THREAD.x, first);
  let thick = select(HALF_THICK.y, HALF_THICK.x, first);
  let nth = round(along / apart);
  let share = inward / other;
  let from_turn = share - (WEAVE * round((share + nth) / WEAVE) - nth);
  let sways = SWAYS * (1 - 2 * turns_over(from_turn).x) * select(-1.0, 1.0, first);
  let side = vec2f((along - nth * apart) / half, (at.z - sways) / (1.12 * thick));
  let inside = 1 - length(side);
  let fine = hills(TURNED * at / 0.09, pixel / 0.09);
  // Behind them the others go on, in the shadow.
  var wash = stuff.wash * (0.13 + 0.05 * fine.w);
  var facing = speck.facing;
  if (inside > -0.02) {
    let ends = cut_fibres(vec2f(along, at.z), pixel, i32(nth) * 5 + select(400, 0, first));
    let shows = smoothstep(1.0, 0.35, pixel / 0.0172);
    let tone = mix(0.62, mix(0.16, ends.y * (1 - 0.72 * ends.z), ends.x), shows);
    wash = mix(wash, stuff.wash * 1.22 * tone * (0.72 + 0.28 * smoothstep(0.0, 0.35, inside)), smoothstep(-0.02, 0.05 + pixel / half, inside));
    facing = normalize(facing + 0.12 * shows * (1 - ends.x) * fine.xyz);
  }
  return Looked(max(wash, vec3f(0.002)), min(stuff.rough + 0.05, 1), facing, 0.16, 0);
}
