// The gas. Each stroke is the path that one parcel has taken over the last stretch of time, so it grows longer by
// itself when time runs. The longer the strokes, the fewer of them are drawn, so the sheet always holds about as much
// ink. The first of them are laid with a broad brush, and are the wash that the pen then goes over.

struct Drawn {
  @builtin(position) place: vec4f,
  @location(0) side: f32,
  @location(1) half_width: f32,
  // Where it is in the picture, and how far the sheet is lit there.
  @location(2) at: vec3f,
  @location(3) @interpolate(flat) by_day: vec3f,
  @location(4) @interpolate(flat) by_night: vec3f,
  @location(5) alpha: f32,
  // The brightness of the sheet at which this stroke turns from bright ink to dark ink.
  @location(6) @interpolate(flat) turns: f32,
  // How far along the stroke this is, in pixels, and which piece of the dry brush it takes. The pen takes none.
  @location(7) along: f32,
  @location(8) @interpolate(flat) bristles: f32,
}

// In how many arms the strokes lie. The gas round a young star has none, and then it falls in and is gathered. With
// arms it is a galaxy. A small one can stand aside, which is told in units and leans as it likes.
override arms: f32 = 0;
override size: f32 = 1;
override aside_x: f32 = 0;
override aside_y: f32 = 0;
override lean: f32 = 0;

const PARTS = 20u;
// The clock of the turning at the moment when the cloud begins to fall.
const BEFORE_THE_FALL = 5.0;
const BRUSHED = 460u;
// No stroke goes further round than this, or the picture would become a gramophone record.
const FURTHEST = 3.3;

struct Parcel {
  // The planet whose zone it lies in, and its own track.
  zone: u32,
  track: f32,
  // How far behind that planet it runs, as an angle, now and before there was a planet.
  behind: f32,
  at_first: f32,
  // Its place in the cloud before anything fell, and how close to a thread of the cloud it lies.
  first: vec3f,
  close: f32,
  // Numbers from 0 to 1 that are its own.
  own: vec4f,
  // No planet ever draws a free parcel in. It is blown away in the end.
  is_free: bool,
}

// Two fields of folds. A thread of the cloud runs where both are zero. The first three numbers are the slope.
fn folds(place: vec3f, scale: vec3f, shift: vec3f) -> vec4f {
  let at = place * scale + shift;
  let s = sin(at);
  let c = cos(at);
  let slope = vec3f(c.x * c.y - s.z * s.x, c.y * c.z - s.x * s.y, c.z * c.x - s.y * s.z);
  return vec4f(slope * scale, s.x * c.y + s.y * c.z + s.z * c.x);
}

fn one_fold(place: vec3f) -> vec4f { return folds(place, vec3f(0.62, 0.74, 0.55), vec3f(0.4, 1.9, 2.6)); }
fn other_fold(place: vec3f) -> vec4f { return folds(place, vec3f(0.50, 0.58, 0.81), vec3f(2.7, 0.2, 4.4)); }

// Which way the thread runs here.
fn along_thread(place: vec3f) -> vec3f {
  let way = cross(one_fold(place).xyz, other_fold(place).xyz);
  return way / max(length(way), 1e-3);
}

fn pulled(place: vec3f, fold: vec4f, share: f32) -> vec3f {
  return place - fold.xyz * clamp(fold.w / max(dot(fold.xyz, fold.xyz), 0.12), -1.6, 1.6) * share;
}

fn parcel_of(nth: u32) -> Parcel {
  let seed = nth * 13u;
  let own = vec4f(chance(seed + 1u), chance(seed + 2u), chance(seed + 3u), chance(seed + 4u));
  let pick = chance(seed + 5u);
  var shares = array<f32, 9>(0.0, 0.040, 0.085, 0.138, 0.205, 0.42, 0.63, 0.82, 1.0);
  var zone = 1u;
  while (zone < 8u && pick > shares[zone]) { zone += 1u; }
  // Most of the gas of a zone lies in a lane round the track of its planet. Between the lanes the paper stays free.
  var tracks = TRACKS;
  let track = tracks[zone];
  let to_inner = select(0.16, 0.5 * (track - tracks[zone - 1u]), zone > 1u);
  let to_outer = select(0.66, 0.5 * (tracks[min(zone + 1u, 8u)] - track), zone < 8u);
  let spread = chance(seed + 6u) + chance(seed + 7u) - 1;
  let across = spread * select(select(0.56, 1.4, own.y > 0.88), 0.30, nth < BRUSHED);
  let wanted = track + across * select(to_outer, to_inner, across < 0);
  // Strokes follow each other in rows, like dashes that one hand has set down one after the other.
  let row = 0.030 + 0.004 * track;
  let own_track = (floor(wanted / row) + 0.5 + 0.35 * (own.x - 0.5)) * row;

  // In the cloud, what will lie far out is far from the axis.
  let angle = TURN * chance(seed + 8u);
  let reach = own_track * 1.05 + 1.1 * (own.z - 0.35);
  let tall = (chance(seed + 9u) + chance(seed + 10u) + chance(seed + 11u) - 1.5) * 4.6;
  var first = vec3f(cos(angle) * reach, sin(angle) * reach, tall);
  let close = 1 - own.y * own.y;
  let share = 0.46 + 0.52 * close;
  first = pulled(first, one_fold(first), share);
  first = pulled(first, other_fold(first), share);
  first = pulled(first, one_fold(first), share * 0.8);

  // The gas lies evenly round the track at first. Once there is a planet, half of the gas comes to trail behind it,
  // closer and closer together.
  let trailing = own.w * own.w * 0.8;
  let drawn_near = select(0.0, smoothstep(0.0, 0.30, gathered(zone)), chance(seed + 12u) < 0.64);
  let at_first = own.w * 0.985;
  let behind = mix(at_first, trailing, drawn_near);
  return Parcel(zone, own_track, behind * TURN, at_first * TURN, first, close, own, own.y > 0.80);
}

fn soft(x: f32) -> f32 { return x * x * (3 - 2 * x); }

// How far a zone has been gathered. The large planets came first.
fn gathered(zone: u32) -> f32 {
  let late = select(0.34 + 0.05 * f32(5u - zone), 0.045 * f32(zone - 5u), zone >= 5u);
  return clamp((sky.gather - late) / 0.62, 0, 1);
}

// How tightly the arms are wound: how far round a stroke goes while it comes 2.7 times as far out.
const WOUND = 3.3;

struct Spot {
  place: vec3f,
  track: f32,
  is_bulge: bool,
  is_knot: bool,
}

// Where a stroke of a galaxy lies. It follows its arm inward by an angle.
fn on_arm(nth: u32, own: vec4f, back: f32) -> Spot {
  let seed = nth * 13u;
  let pick = chance(seed + 5u);
  let c = vec3f(chance(seed + 6u), chance(seed + 7u), chance(seed + 8u));
  if (pick < 0.17) {
    // The old stars in the middle are a round swarm, and each stroke goes a little way round it.
    let far = 0.86 * pow(c.x, 1.3) + 0.05;
    let round = TURN * c.y - back * 0.55 + sky.turn * 0.02;
    let high = (c.z - 0.5) * 1.1 * far;
    return Spot(vec3f(vec2f(cos(round), sin(round)) * far, high), far, true, false);
  }
  let is_brush = nth < BRUSHED;
  let is_lane = is_brush && nth % 5u < 2u;
  let is_between = pick > 0.86 && !is_brush;
  let nth_arm = floor(c.y * arms);
  let arm = nth_arm / arms * TURN;
  // Stars crowd together in some stretches of an arm, and are few in others.
  let along = c.x + 0.030 * sin(TURN * c.x * 5 + nth_arm * 2.4) + 0.012 * sin(TURN * c.x * 13 + nth_arm);
  let first = 0.62 + 4.9 * pow(clamp(along, 0, 1), 0.88);
  let near = c.z + own.w - 1;
  let broad = 0.8 + 0.45 * sin(first * 2.7 + nth_arm * 1.9);
  var beside = near * near * near * 1.7 + near * 0.15 * broad;
  if (is_between) { beside = (own.w - 0.5) * TURN / arms; }
  // A thin wash lies between the arms, and holds the whole wheel together.
  let is_veil = is_brush && nth % 5u == 4u;
  if (is_brush) { beside = select(near * 0.20 * broad, (own.w - 0.5) * TURN / arms, is_veil); }
  // Dust lies along the inner side of an arm as a dark lane.
  if (is_lane) { beside = -0.23 + 0.05 * near; }
  let track = first * exp(-back / WOUND);
  var round = arm + WOUND * log(track) + beside + sky.turn * 0.02;
  // Here and there a spur leaves the arm and is less tightly wound.
  let is_spur = pick > 0.72 && pick < 0.86 && !is_brush;
  if (is_spur) {
    let spur = floor(chance(seed + 9u) * 8);
    let leaves = 1.25 * exp(0.17 * spur);
    let gone = own.w * own.w * 1.1 - back * 0.8;
    let aside = (c.z + own.x - 1) * 0.16;
    round = arm + WOUND * log(leaves) + 1.25 * gone + aside + sky.turn * 0.02;
    let out = leaves * exp(0.55 * gone);
    return Spot(vec3f(vec2f(cos(round), sin(round)) * out, (own.z - 0.5) * 0.14), out, false, false);
  }
  let wave = 0.05 * sin(2.3 * track + 9 * own.z);
  let place = vec3f(vec2f(cos(round), sin(round)) * (track + wave), (own.z - 0.5) * 0.16);
  return Spot(place, first, false, !is_between && own.y > 0.93 && abs(near) < 0.75);
}

fn phase_of(zone: u32) -> f32 {
  var phases = array<f32, 9>(0.0, 2.2, 4.4, 5.75, 0.6, 3.75, 1.05, 5.55, 2.65);
  return phases[zone];
}

struct Moment {
  place: vec3f,
  // How far it has fallen in, and how far its planet has drawn it to itself.
  settled: f32,
  taken: f32,
}

// Where a parcel is, at some setting of the clocks.
fn placed(parcel: Parcel, turn: f32, fall: f32, drift: f32) -> Moment {
  let settled = soft(clamp((fall - 0.42 * parcel.track / 5.4 - 0.12 * parcel.own.z) / 0.46, 0, 1));
  var tracks = TRACKS;
  let track = tracks[parcel.zone];
  let ready = gathered(parcel.zone);
  let taken = select(soft(clamp((ready - 0.62 * parcel.own.x) / 0.38, 0, 1)), 0.0, parcel.is_free);

  // In the cloud it drifts along its thread.
  let halfway = parcel.first + along_thread(parcel.first) * drift * 0.5;
  let in_cloud = parcel.first + along_thread(halfway) * drift;

  // On its track it runs with its planet, and slides along the track toward it when it is drawn in.
  let own_track = mix(parcel.track, track, taken);
  let speed = select(speed_at(track), speed_at(parcel.track), parcel.is_free);
  let round = turn * speed + phase_of(parcel.zone) - parcel.behind * (1 - taken);
  let wave = 0.014 * own_track * sin(2 * round + 3 * parcel.own.y);
  let thick = (parcel.own.z - 0.5) * 0.09 * own_track * (1 - 0.7 * taken);
  let blown = 1 + 0.35 * max(0, sky.clear - 0.5 * parcel.own.w);
  let on_track = vec3f(vec2f(cos(round), sin(round)) * own_track * blown, wave + thick);

  // On its way in it winds round the axis, faster as it comes closer. How often it goes round is settled once, before
  // the fall, so that no stroke ever jumps by a whole turn.
  let start = atan2(parcel.first.y, parcel.first.x);
  let drifted = atan2(in_cloud.y, in_cloud.x) - start;
  let aside = drifted - TURN * floor(drifted / TURN + 0.5);
  let round_first = BEFORE_THE_FALL * speed + phase_of(parcel.zone) - parcel.at_first;
  let twist = fract((round_first - start) / TURN) * TURN + round - round_first;
  let angle = start + aside + (twist - aside) * settled * settled;
  let reach = mix(max(length(in_cloud.xy), 0.6 * settled), length(on_track.xy), settled);
  let height = mix(in_cloud.z, on_track.z, 1 - (1 - settled) * (1 - settled));
  return Moment(vec3f(vec2f(cos(angle), sin(angle)) * reach, height), settled, taken);
}

// One stroke of a galaxy.
fn galactic(nth: u32, part: f32, side: f32) -> Drawn {
  var out: Drawn;
  out.place = NOWHERE;
  let seed = nth * 13u;
  let own = vec4f(chance(seed + 1u), chance(seed + 2u), chance(seed + 3u), chance(seed + 4u));
  let is_brush = nth < BRUSHED;
  let start = on_arm(nth, own, 0);
  let is_dot = start.is_knot && !is_brush;
  var long = select(0.10 + 0.40 * own.y * own.y, 1.3 + 1.1 * own.y, is_brush) / pow(start.track, 0.72);
  if (is_dot) { long = (2.6 + 4.6 * own.x * own.x) * sky.pen / (sky.a_unit * start.track); }
  let here = on_arm(nth, own, (1 - part) * long);
  let next = on_arm(nth, own, (1 - part - 0.02) * long);
  let turned = vec2f(cos(lean), sin(lean));
  let aside = vec2f(aside_x, aside_y) * sky.a_unit;
  let a = seen(vec3f(here.place.x, here.place.y * turned.x - here.place.z * turned.y, here.place.y * turned.y + here.place.z * turned.x) * size);
  let b = seen(vec3f(next.place.x, next.place.y * turned.x - next.place.z * turned.y, next.place.y * turned.y + next.place.z * turned.x) * size);
  let run = b.xy - a.xy;
  let way = select(vec2f(1, 0), normalize(run), dot(run, run) > 1e-8);
  let near = clamp(0.5 + a.z / (9.0 * size), 0, 1);
  let far_out = smoothstep(5.6, 3.6, start.track);
  let taper = smoothstep(0, 0.25, part) * smoothstep(0, 0.42, 1 - part);
  let small = mix(0.5, 1.0, sqrt(size));
  let bold = mix(1.05, 2.9, own.x * own.x) * mix(0.70, 1.12, near) * mix(0.62, 1.0, far_out) * small;
  let pen = 0.5 * bold * sky.pen * (0.3 + 0.7 * taper);
  let brush = 0.5 * sky.a_unit * size * mix(0.16, 0.30, smoothstep(0.6, 3.0, start.track)) * select(1.0, 0.45, nth % 5u < 2u) * (0.6 + 0.8 * own.x) * taper;
  var half_width = select(pen, brush, is_brush);
  // A knot of young stars is a round dot.
  if (is_dot) { half_width = 0.5 * (2.6 + 4.6 * own.x * own.x) * sky.pen * small * sqrt(max(0, 4 * part * (1 - part))); }
  let at = a.xy + aside + vec2f(-way.y, way.x) * side * (half_width + 1);
  out.place = vec4f(at / sky.half_screen, 0.5, 1);
  out.side = side * (half_width + 1);
  out.half_width = half_width;
  out.at = vec3f(at, 0);
  out.turns = 1;
  out.along = part * long * start.track * sky.a_unit;
  out.bristles = select(0.0, 1 + own.x, is_brush);
  out.by_day = vec3f(0);
  let pale = mix(vec3f(0.42, 0.57, 0.86), vec3f(0.92, 0.95, 1.0), own.x);
  let gold = mix(vec3f(0.86, 0.60, 0.34), vec3f(1.0, 0.90, 0.70), own.x);
  let middle = smoothstep(2.1, 0.5, start.track + 0.6 * (own.z - 0.5));
  out.by_night = mix(pale, gold, middle);
  if (is_dot) { out.by_night = select(vec3f(1.0, 0.47, 0.52), vec3f(0.86, 0.94, 1.0), own.z > 0.62); }
  out.alpha = mix(0.55, 1.0, near) * mix(0.55, 1.0, far_out);
  if (is_brush) {
    out.by_night = mix(vec3f(0.060, 0.100, 0.235), vec3f(0.300, 0.180, 0.085), middle);
    out.alpha = mix(0.45, 0.80, near) * mix(0.25, 1.0, far_out);
    if (nth % 5u == 4u && !start.is_bulge) { out.alpha *= 0.42; }
    if (nth % 5u < 2u && !start.is_bulge) {
      out.by_night = vec3f(-0.012, -0.016, -0.030);
      out.alpha = 0.8;
    }
  }
  return out;
}

@vertex
fn drawn(@builtin(instance_index) nth: u32, @builtin(vertex_index) corner: u32) -> Drawn {
  if (arms > 0) { return galactic(nth, f32(corner >> 1u) / f32(PARTS), f32(corner & 1u) * 2 - 1); }
  var out: Drawn;
  out.place = NOWHERE;
  let parcel = parcel_of(nth);
  let still_there = 1 - smoothstep(0.0, 0.18, sky.clear * 1.2 - parcel.own.w);
  if (still_there <= 0.01) { return out; }

  let part = f32(corner >> 1u) / f32(PARTS);
  let side = f32(corner & 1u) * 2 - 1;
  let is_brush = nth < BRUSHED;
  // Its own length on its track, and what the speed of time adds to it.
  let own_long = select(0.16 + 0.62 * parcel.own.y * parcel.own.y, 0.45 + 0.75 * parcel.own.y, is_brush);
  let speed = speed_at(parcel.track);
  let furthest = FURTHEST / speed;
  let own_time = min(own_long / (speed * parcel.track), furthest);
  let long_time = min(own_time + sky.drawn_out * (0.5 + parcel.own.w), furthest);
  let ago = (1 - part) * long_time;
  // In the cloud a stroke travels along its thread on the beat, and begins and ends at nothing.
  let trip = fract(sky.beat + parcel.own.w);
  let thread = select(0.36 + 0.66 * parcel.own.z, 1.1, is_brush);
  let drift = (trip - 0.5) * 0.5 + (part - 0.5) * thread;
  let fall_ago = (1 - part) * min(0.012 + 0.006 * sky.drawn_out, 0.05);

  let here = placed(parcel, sky.turn - ago, sky.fall - fall_ago, drift);
  let bit = 0.02;
  let next = placed(parcel, sky.turn - ago + bit * long_time, sky.fall - fall_ago + bit * 0.012, drift + bit * thread);
  if (here.taken >= 0.995) { return out; }

  // The longer the strokes are drawn out, the fewer there are. On its track a stroke is longer than in the cloud.
  let share = mix(1.0, 0.70 * pow(own_time / long_time, 0.84), smoothstep(0.0, 0.45, here.settled));
  let kept = clamp((share * 1.12 - chance(nth * 13u + 12u)) * 9 + 1, 0, 1);
  if (kept <= 0.02) { return out; }

  let a = seen(here.place);
  let b = seen(next.place);
  let run = b.xy - a.xy;
  let way = select(vec2f(1, 0), normalize(run), dot(run, run) > 1e-8);
  let across = vec2f(-way.y, way.x);

  // Near strokes are bold, and far ones are thin. In the cloud, those on a thread are bold.
  let near = clamp(0.5 + a.z / 9.0, 0, 1);
  let crowded = here.taken * smoothstep(1.6, 0.2, parcel.behind * (1 - here.taken));
  let heavy = mix(mix(0.40, 1.20, parcel.close * parcel.close), 1.0, here.settled);
  let bold = mix(1.25, 3.0, parcel.own.x * parcel.own.x) * mix(0.60, 1.10, near) * (1 + 0.4 * crowded) * heavy;
  let taper = smoothstep(0, 0.25, part) * smoothstep(0, 0.42, 1 - part);
  let ends = mix(sin(3.14159 * trip), 1.0, here.settled) * still_there * kept;
  // A brush is as broad as its lane, so it grows with the thing. A pen is as broad as the screen asks.
  let brush = 0.5 * sky.a_unit * mix(0.15, 0.075 + 0.030 * parcel.track, here.settled * here.settled) * (0.6 + 0.8 * parcel.own.x) * sqrt(taper);
  let half_width = select(0.5 * bold * sky.pen * (0.3 + 0.7 * taper), brush, is_brush) * ends;
  let at = a.xy + across * side * (half_width + 1);
  out.place = vec4f(at / sky.half_screen, 0.5, 1);
  out.side = side * (half_width + 1);
  out.half_width = half_width;
  out.at = vec3f(at, lit_at(a.xy));
  // Near the Sun only stone and iron stay solid, and further out there is ice as well.
  let is_warm = parcel.track < 2.14;
  let blue = vec3f(0.17, 0.37, 0.53);
  let rust = vec3f(0.60, 0.29, 0.13);
  let black = vec3f(0.075, 0.07, 0.09);
  out.by_day = select(select(black, blue, parcel.own.z < 0.68), select(black, rust, parcel.own.z < 0.62), is_warm);
  let pale = mix(vec3f(0.40, 0.55, 0.82), vec3f(0.90, 0.93, 0.99), parcel.own.x);
  let ember = mix(vec3f(0.83, 0.47, 0.27), vec3f(1.0, 0.84, 0.58), parcel.own.x);
  out.by_night = mix(pale, select(pale, ember, is_warm), here.settled * smoothstep(0.1, 0.8, sky.burns));
  out.alpha = mix(0.45, 1.0, near);
  out.turns = 0.44 + 0.10 * parcel.own.x;
  out.along = part * long_time * speed * parcel.track * sky.a_unit;
  out.bristles = select(0.0, 1 + parcel.own.x, is_brush);
  if (is_brush) {
    // By day the brush takes a part of the light of the sheet away, and by night it adds some.
    out.by_day = select(vec3f(0.790, 0.880, 0.945), vec3f(0.985, 0.865, 0.750), is_warm);
    let warmth = select(0.0, here.settled * smoothstep(0.1, 0.8, sky.burns), is_warm);
    out.by_night = mix(vec3f(0.080, 0.135, 0.300), vec3f(0.300, 0.140, 0.060), warmth);
    out.alpha = mix(0.35, 0.80, near) * mix(0.42 * parcel.close, 1.0, here.settled);
  }
  return out;
}

@fragment
fn inked(stroke: Drawn) -> @location(0) vec4f {
  // The gas never crosses a body, and stops a little before it.
  for (var nth = 0u; nth < BODIES; nth++) {
    let body = sky.bodies[nth];
    if (body.w > 0 && distance(stroke.at.xy, body.xy) < body.w + 5 * sky.pen) { discard; }
  }
  var cover = clamp(stroke.half_width + 0.5 - abs(stroke.side), 0, 1) * min(1, 2 * stroke.half_width) * stroke.alpha;
  if (stroke.bristles > 0) {
    // A brush that is nearly dry leaves streaks of the sheet free, most of all at its sides.
    let across = stroke.side / max(stroke.half_width, 1);
    let uv = vec2f(stroke.along / (1500 * sky.pen), 0.11 * across + stroke.bristles * 7.3);
    let dry = textureSampleLevel(blots, smooth_out, uv, 0).g;
    cover *= smoothstep(0.10, 0.34, dry + 0.42 * (1 - across * across) - 0.22) * 0.85;
    let sheet = sheet_at(stroke.at.z);
    let brushed = mix(sheet + stroke.by_night, sheet * stroke.by_day, smoothstep(0.42, 0.62, stroke.at.z));
    return vec4f(brushed * cover, cover);
  }
  let is_day = stroke.at.z > stroke.turns;
  cover *= select(0.85, 0.95, is_day);
  return vec4f(select(stroke.by_night, stroke.by_day, is_day) * cover, cover);
}
