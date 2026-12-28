// The Sun and its planets: a wash that stops short of the stroke, a bold outline that is heavier on the dark side, and
// rows of strokes that go round the ball as its lines of latitude do.

struct Body {
  @builtin(position) place: vec4f,
  // From the middle of the body, in pixels.
  @location(0) off: vec2f,
  @location(1) @interpolate(flat) nth: u32,
}

// The body that is the nth from the back. So a near body is drawn over a far one.
fn from_the_back(nth: u32) -> u32 {
  for (var one = 0u; one < BODIES; one++) {
    var behind = 0u;
    for (var other = 0u; other < BODIES; other++) {
      let gap = sky.bodies[one].z - sky.bodies[other].z;
      if (gap > 0 || (gap == 0 && one > other)) { behind += 1u; }
    }
    if (behind == nth) { return one; }
  }
  return nth;
}

@vertex
fn stood(@builtin(instance_index) instance: u32, @builtin(vertex_index) corner: u32) -> Body {
  let nth = from_the_back(instance);
  let body = sky.bodies[nth];
  let off = (vec2f(f32(corner & 1u), f32(corner >> 1u)) * 2 - 1) * (body.w + 8 * sky.pen);
  if (body.w <= 0) { return Body(NOWHERE, vec2f(0), nth); }
  return Body(vec4f((body.xy + off) / sky.half_screen, 0.5, 1), off, nth);
}

// The colour of each body, and its bands. The height goes from -1 at one pole to 1 at the other.
fn wash_of(nth: u32, height: f32, blot: f32) -> vec3f {
  var washes = array<vec3f, BODIES>(
    vec3f(0.988, 0.846, 0.545), vec3f(0.89, 0.86, 0.82), vec3f(0.985, 0.89, 0.70), vec3f(0.72, 0.865, 0.945),
    vec3f(0.955, 0.70, 0.56), vec3f(0.975, 0.905, 0.82), vec3f(0.985, 0.915, 0.72), vec3f(0.76, 0.915, 0.915),
    vec3f(0.65, 0.795, 0.93), vec3f(0.90, 0.885, 0.865),
  );
  let plain = washes[nth];
  if (nth == 5u) {
    let band = smoothstep(0.15, 0.55, sin(height * 10.5 + 0.8 * (blot - 0.5) + 0.5));
    return mix(plain, vec3f(0.93, 0.70, 0.54), band * 0.8);
  }
  if (nth == 6u) { return mix(plain, vec3f(0.93, 0.80, 0.56), 0.6 * smoothstep(0.1, 0.8, sin(height * 13))); }
  if (nth == 3u) { return mix(plain, vec3f(0.80, 0.83, 0.62), smoothstep(0.50, 0.56, blot) * smoothstep(0.9, 0.7, abs(height))); }
  return plain;
}

@fragment
fn drawn(body: Body) -> @location(0) vec4f {
  let ball = sky.bodies[body.nth];
  let angle = atan2(body.off.y, body.off.x);
  let seed = f32(body.nth) * 1.7;
  // The hand goes round, and does not close the circle exactly.
  let waver = (0.35 * sin(2 * angle + seed) + 0.25 * sin(3 * angle + 2 * seed)) * min(sky.pen * 1.4, 0.03 * ball.w);
  let round = ball.w + waver;
  let far = length(body.off);
  let is_sun = body.nth == 0;
  // The light comes from the Sun. The hand raises it a little toward the eye, so that no body turns its back on us. The
  // Sun has no dark side, and by habit its lower right edge is hatched.
  let to_sun = (sky.sun - ball.xy) / max(length(sky.sun - ball.xy), 1);
  let lamp = select(normalize(vec3f(to_sun, 0.62)), normalize(vec3f(-0.62, 0.58, 0.52)), is_sun);
  let share = body.off / ball.w;
  let facing = vec3f(share, sqrt(max(0, 1 - dot(share, share))));
  let toward_lamp = dot(facing, lamp);
  let sheet = sheet_at(lit_at(ball.xy));
  let is_day = sheet.g > 0.5;

  let axis = normalize(select(vec3f(0.26, 0.88, 0.40), vec3f(-0.58, 0.68, 0.45), is_sun) + 0.25 * vec3f(sin(seed * 3.1), 0, 0));
  let height = dot(facing, axis);

  // The wash is laid a little away from the light, so that a sickle of the sheet stays free.
  let aside = body.off + lamp.xy * min(3.6 * sky.pen, 0.10 * ball.w);
  let blot = textureSampleLevel(blots, smooth_out, (body.off + 300 * seed) / (max(4.4 * ball.w, 260 * sky.pen)), 0).rg;
  let gap = (1.4 + 1.2 * blot.y) * sky.pen;
  let laid = clamp(round - gap - length(aside) + 0.5, 0, 1);
  let edge = 1 - smoothstep(0, 5 * sky.pen, round - gap - length(aside));
  let pigment = wash_of(body.nth, height, blot.x);
  let wash = pow(pigment, vec3f(0.80 + 0.45 * blot.x + 0.35 * edge));
  let shade = select(vec3f(1), vec3f(0.84, 0.875, 0.94), toward_lamp < 0.02 && !is_sun);
  // On the dark sheet the same pigment glows where the light falls, and sinks into the sheet where it does not.
  let last_light = clamp((toward_lamp + 0.035 * (blot.y - 0.5)) * ball.w / 3 + 0.5, 0, 1);
  let by_night = mix(sheet * 0.8, pow(pigment, vec3f(2.3)) * mix(0.50, 0.74, blot.x), last_light);
  let sun_by_night = wash * vec3f(1.0, 0.93, 0.80);
  let covered = select(laid, 1.0, is_sun && !is_day);
  var colour = mix(sheet, select(select(by_night, sun_by_night, is_sun), wash * shade, is_day), covered);

  // Rows that go round the ball. On paper they lie on its dark side, and on the dark sheet they lie where the light
  // falls.
  let rows = clamp(floor(ball.w / (5.4 * sky.pen)), 3, 24);
  let at_row = height * rows + 0.5 * chance(body.nth + 7u);
  let slope = length(axis.xy - facing.xy * axis.z / max(facing.z, 0.12)) * rows / ball.w;
  let to_row = abs(fract(at_row) - 0.5) / max(slope, 1e-4);
  let starts = 0.12 * chance(u32(floor(at_row) + 90) + body.nth * 31u);
  let dark_side = smoothstep(0.03 - starts, -0.22 - starts, toward_lamp);
  let bright_side = smoothstep(0.30 + 3 * starts, 0.80 + starts, toward_lamp) * 0.7;
  let on_rim = smoothstep(0.42 + 1.4 * starts, 0.05, toward_lamp);
  let deep = select(select(bright_side, dark_side, is_day), on_rim, is_sun);
  let row_half = 0.5 * mix(0.9, 2.8, deep) * sky.pen * min(1, ball.w / (18 * sky.pen));
  let hatched = clamp(row_half + 0.5 - to_row, 0, 1) * step(0.01, deep) * clamp(round - far, 0, 1);

  // The outline is bold on the side away from the light on paper, and on the side toward it on the dark sheet.
  let away = dot(normalize(body.off + 0.001), -normalize(lamp.xy + 0.001)) * select(-1.0, 1.0, is_day);
  let widest = select(3.4, 5.0, is_sun);
  let half_line = 0.5 * sky.pen * min(widest, 0.8 + 0.16 * ball.w / sky.pen) * (1 + 0.34 * away) * (0.92 + 0.12 * sin(5 * angle + seed));
  let line = clamp(half_line + 0.5 - abs(far - round), 0, 1);
  let chalk = mix(vec3f(0.92, 0.94, 0.99), pow(pigment, vec3f(0.8)), 0.5);
  let ink = select(select(chalk, vec3f(1.0, 0.88, 0.62), is_sun), vec3f(0.07, 0.065, 0.085), is_day);
  // By night the rows on the Sun are a deeper gold, for its light is what the ink is made of.
  let ink_of_rows = select(ink, vec3f(0.80, 0.42, 0.12), is_sun && !is_day);
  let strength = select(select(0.55, 0.80, is_sun), 0.96, is_day);
  colour = mix(colour, ink_of_rows, hatched * strength);
  let inside = clamp(round + 0.5 - far, 0, 1);
  let alpha = max(inside, line * 0.96);
  return vec4f(mix(colour, ink, line * 0.96) * alpha, alpha);
}

// The rays of the Sun are light, and no thing. So they lie on the sheet and do not turn with the view.
struct Ray {
  @builtin(position) place: vec4f,
  @location(0) side: f32,
  @location(1) half_width: f32,
  @location(2) @interpolate(flat) ink: vec3f,
}

const RAYS = 60u;

@vertex
fn rayed(@builtin(instance_index) nth: u32, @builtin(vertex_index) corner: u32) -> Ray {
  let sun = sky.bodies[0];
  let part = f32(corner >> 1u) / 2.0;
  let side = f32(corner & 1u) * 2 - 1;
  let is_long = nth % 4u == 0u;
  let own = chance(nth * 5u + 3u);
  let angle = (f32(nth) + 0.35 * (chance(nth * 5u) - 0.5)) / f32(RAYS) * TURN;
  let way = vec2f(cos(angle), sin(angle));
  let breath = 1 + 0.10 * sin(TURN * (sky.beat * f32(1u + nth % 2u) + own));
  let long = sun.w * select(0.30 + 0.28 * own, 0.74 + 0.30 * own, is_long) * breath * sky.burns;
  let start = sun.w * 1.20 + 1.5 * sky.pen;
  let at = way * (start + part * long);
  let width = select(2.6, 4.4, is_long) * sky.pen * min(1, sun.w / (44 * sky.pen)) * (1 - 0.5 * part);
  if (long < 1.5 * sky.pen || sun.w <= 0) { return Ray(NOWHERE, 0, 0, vec3f(0)); }
  let half_width = 0.5 * width;
  let shifted = sun.xy + at + vec2f(-way.y, way.x) * side * (half_width + 1);
  let ink = select(vec3f(1.0, 0.82, 0.50), vec3f(0.075, 0.07, 0.09), lit_at(sun.xy + at) > 0.48);
  return Ray(vec4f(shifted / sky.half_screen, 0.5, 1), side * (half_width + 1), half_width, ink);
}

@fragment
fn shone(ray: Ray) -> @location(0) vec4f {
  let cover = clamp(ray.half_width + 0.5 - abs(ray.side), 0, 1) * 0.95;
  return vec4f(ray.ink * cover, cover);
}

// The mark for a happening that was over before an eye could see it: strokes that spring out round its place, and are
// gone. How far they have come follows from the date and the pace alone. They keep their size on the screen.
const SPRINGS = 9u;

@vertex
fn sprung(@builtin(instance_index) nth: u32, @builtin(vertex_index) corner: u32) -> Ray {
  let over = sky.passed.w;
  if (over <= 0 || over >= 1) { return Ray(NOWHERE, 0, 0, vec3f(0)); }
  let part = f32(corner >> 1u) / 2.0;
  let side = f32(corner & 1u) * 2 - 1;
  let angle = (f32(nth) + 0.3 + 0.34 * (chance(nth * 7u + 5u) - 0.5)) / f32(SPRINGS) * TURN;
  let way = vec2f(cos(angle), sin(angle));
  // The far end runs ahead, and the near end comes after it.
  let reach = (54 + 18 * chance(nth * 7u + 6u)) * sky.pen;
  let far = 1 - pow(1 - min(1.5 * over, 1), 3);
  let near = 1 - pow(1 - max(1.5 * over - 0.5, 0), 2);
  let start = sky.passed.z + 12 * sky.pen;
  let at = way * (start + reach * mix(near, far, part));
  let half_width = 0.5 * sky.pen * mix(5.6, 2.6, part) * smoothstep(0, 0.35, far - near);
  let shifted = sky.passed.xy + at + vec2f(-way.y, way.x) * side * (half_width + 1);
  let ink = select(vec3f(0.92, 0.94, 0.99), vec3f(0.07, 0.065, 0.085), lit_at(sky.passed.xy) > 0.48);
  return Ray(vec4f(shifted / sky.half_screen, 0.5, 1), side * (half_width + 1), half_width, ink);
}

// The tracks that the planets keep to, and the rings of the sixth.
struct Track {
  @builtin(position) place: vec4f,
  @location(0) side: f32,
  @location(1) half_width: f32,
  @location(2) at: vec3f,
  @location(3) alpha: f32,
  @location(4) ink: vec3f,
  @location(5) @interpolate(flat) is_ring: f32,
}

const ROUND = 120u;
// For each ring: how far out it lies, counted in radii of the ball, and the width of its stroke. The first is a wash.
const RINGS = array<vec2f, 5>(vec2f(1.725, 0), vec2f(1.38, 1.5), vec2f(1.62, 1.2), vec2f(1.86, 2.6), vec2f(2.08, 1.5));

// The angle on a track where a corner stands. When only a part of the track is seen, all of the corners stand on that
// part, so that it stays round however near we are.
fn angle_on(track: f32, share: f32) -> f32 {
  let tilt = select(sky.toward.z, 0.12, abs(sky.toward.z) < 0.12);
  let off = -sky.sun / sky.a_unit;
  let middle = off.x * sky.right + off.y * sky.up - (off.x * sky.right.z + off.y * sky.up.z) / tilt * sky.toward;
  let wide = min(TURN, 2.4 * length(sky.half_screen) / (sky.a_unit * track * abs(tilt)));
  return atan2(middle.y, middle.x) + (share - 0.5) * wide;
}

@vertex
fn tracked(@builtin(instance_index) nth: u32, @builtin(vertex_index) corner: u32) -> Track {
  let is_ring = nth >= 8u;
  let side = f32(corner & 1u) * 2 - 1;
  var tracks = TRACKS;
  var rings = RINGS;
  let share = f32(corner >> 1u) / f32(ROUND);
  let angle = select(angle_on(tracks[min(nth + 1u, 8u)], share), share * TURN, is_ring);
  var at = seen(vec3f(cos(angle), sin(angle), 0) * tracks[min(nth + 1u, 8u)]);
  var way = vec3f(-sin(angle), cos(angle), 0);
  var width = 1.3;
  var alpha = 0.75 * sky.clear * (0.55 + 0.45 * sin(angle * 3 + f32(nth) * 2.1));
  if (is_ring) {
    let ring = rings[nth - 8u];
    // The rings lean against the plane of the tracks, and always the same way.
    let across = normalize(vec3f(1.0, 0.2, 0.0));
    let leaning = normalize(vec3f(-0.18, 0.88, 0.44));
    let round = across * cos(angle) + leaning * sin(angle);
    way = leaning * cos(angle) - across * sin(angle);
    let body = sky.bodies[6];
    let radius = body.w * select(ring.x, ring.x + 0.345 * side, nth == 8u);
    at = vec3f(body.xy + vec2f(dot(round, sky.right), dot(round, sky.up)) * radius, body.z + dot(round, sky.toward) * radius / sky.a_unit);
    width = ring.y * min(1, body.w / (18 * sky.pen));
    alpha = smoothstep(0.55, 0.85, sky.gather);
  }
  if (alpha <= 0.01) { return Track(NOWHERE, 0, 0, vec3f(0), 0, vec3f(0), 0); }
  let is_day = lit_at(at.xy) > 0.48;
  if (nth == 8u) {
    let wash = select(vec3f(0.62, 0.52, 0.36), vec3f(0.965, 0.90, 0.76), is_day);
    return Track(vec4f(at.xy / sky.half_screen, 0.5, 1), 0, 1e3, at, alpha * select(0.42, 0.85, is_day), wash, 1);
  }
  let run = vec2f(dot(way, sky.right), dot(way, sky.up));
  let aside = normalize(vec2f(-run.y, run.x) + vec2f(1e-5, 0));
  let half_width = 0.5 * width * sky.pen;
  let shifted = at.xy + aside * side * (half_width + 1);
  let ink = select(select(vec3f(0.62, 0.72, 0.90), vec3f(0.96, 0.90, 0.76), is_ring), vec3f(0.10, 0.10, 0.13), is_day);
  return Track(vec4f(shifted / sky.half_screen, 0.5, 1), side * (half_width + 1), half_width, vec3f(shifted, at.z), alpha, ink, select(0.0, 1.0, is_ring));
}

// A ring lies in the shadow of its ball where the ball stands between it and the lamp.
fn is_in_shadow(at: vec3f) -> bool {
  let ball = sky.bodies[6];
  let off = vec3f(at.xy - ball.xy, (at.z - ball.z) * sky.a_unit);
  let to_sun = (sky.sun - ball.xy) / max(length(sky.sun - ball.xy), 1);
  let lamp = normalize(vec3f(to_sun, 0.62));
  let along = dot(off, lamp);
  return along < 0 && length(off - along * lamp) < ball.w;
}

@fragment
fn followed(track: Track) -> @location(0) vec4f {
  for (var nth = 0u; nth < BODIES; nth++) {
    let body = sky.bodies[nth];
    if (body.w > 0 && track.at.z < body.z && distance(track.at.xy, body.xy) < body.w + 2.5 * sky.pen) { discard; }
  }
  var cover = clamp(track.half_width + 0.5 - abs(track.side), 0, 1) * min(1, 2 * track.half_width) * track.alpha;
  if (track.is_ring > 0 && is_in_shadow(track.at)) { cover *= 0.18; }
  return vec4f(track.ink * cover, cover);
}
