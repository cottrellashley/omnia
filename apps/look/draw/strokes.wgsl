// The pen. Every stroke of the look is one gentle curve that is fixed to its thing, and is drawn at the size of the
// screen. Its width is counted in pixels, and everything else about it in the measures of the thing.

// How near the surfaces are, as the pass before has drawn them at the inner size.
@group(1) @binding(0) var depths: texture_depth_2d;
@group(1) @binding(1) var nearest: sampler;
// How near the lamp the first thing is that its light meets.
@group(1) @binding(2) var shades: texture_depth_2d;
@group(1) @binding(3) var in_shade: sampler_comparison;

override parts: u32 = 6;

struct Stroke {
  // Where it starts, bends and ends. The fourth numbers are its width in pixels, its level, and how far it hides.
  @location(0) start: vec4f,
  @location(1) bend: vec4f,
  @location(2) to: vec4f,
  @location(3) years: vec2f,
  // What sort it is, its ink, where it grows from, and the level that takes its place. Then the way its face looks, the
  // height that rises under it, and its chance.
  @location(4) how: vec4u,
  // How far off its start, its bend and its end lay on the coarser stroke that it comes out of.
  @location(5) out_a: vec4f,
  @location(6) out_b: vec4f,
  @location(7) out_c: vec2f,
}

struct Inked {
  @builtin(position) place: vec4f,
  // How far from the middle line, and half of the width there, in pixels.
  @location(0) side: f32,
  @location(1) half_width: f32,
  // Where the middle line is in the inner picture, and how near.
  @location(2) spine: vec3f,
  @location(3) at: vec3f,
  @location(4) @interpolate(flat) ink: vec4f,
  @location(5) @interpolate(flat) facing: vec3f,
  @location(6) @interpolate(flat) sort: u32,
  @location(7) along: f32,
  // Into how many pieces the stroke of a typical thing would fall, and where its gaps wander to. Any other is whole.
  @location(8) @interpolate(flat) broken: vec2f,
  @location(9) @interpolate(flat) is_on_face: u32,
  // How much nearer something must be to stand in front of it.
  @location(10) @interpolate(flat) before: f32,
}

// The part of its path that a flow covers at once.
const DASH = 0.55;

const EDGE = 0u;
const SHADE = 1u;
const FLOW = 2u;
const PLAIN = 3u;
const HILL = 4u;
const CUT = 5u;
const CLEARED = 6u;
// The pen that writes lamps, which nobody sees by day.
const LIGHT = 7u;

@vertex
fn drawn(stroke: Stroke, @builtin(vertex_index) corner: u32) -> Inked {
  return laid(stroke, corner);
}

// Lays one corner of the ribbon that a stroke is drawn as. The corners go from its start to its end, two by two.
fn laid(stroke: Stroke, corner: u32) -> Inked {
  var out: Inked;
  out.place = NOWHERE;
  let kind = stroke.how.x & 15u;
  let root = f32((stroke.how.x >> 16u) & 255u) / 255.0;
  let is_letter = kind >= CLEARED;
  let share = select(risen(stroke.years), 1.0, kind == CUT);
  if (share < 0) { return out; }

  let seed = stroke.how.w;
  let has_root = any(stroke.out_a != vec4f(0)) || any(stroke.out_b != vec4f(0)) || stroke.out_c.x != 0;
  // Strokes that make one long curve are joined, and are neither pressed nor lifted where they meet.
  let joined = vec2f(f32((stroke.how.x >> 4u) & 1u), f32((stroke.how.x >> 5u) & 1u));
  let is_joined = max(joined.x, joined.y);
  // Strokes of one level do not all start at once, and letters are written one after the other. A long curve that draws
  // away from another one goes as a whole.
  let late = select(select(0.5 * chance(seed ^ 77u), 0.25, has_root && is_joined > 0), 0.8 * root, is_letter);
  let ends_at = grown_at(f32(stroke.how.x >> 24u) / 16.0);
  var arrived = grown_at(stroke.bend.w);
  // What is inside a wall is drawn as the wall opens.
  if (kind == CUT) { arrived = min(arrived, clamp((eye.opened - stroke.years.x - 0.4) / 1.3, 0, 1)); }
  // A name is written while its thing is built, and is taken away as it was written.
  if (is_letter) { arrived = min(min(clamp(arrived * 7, 0, 1), share), 1 - clamp(ends_at * 7, 0, 1)); }
  let grown = smoothstep(late, late + select(0.5, 0.2, is_letter), arrived);
  // A stroke that comes out of a coarser one is there as soon as that one is gone.
  if (select(grown <= 0.02, arrived <= 0, has_root)) { return out; }
  if (ends_at > 0 && !is_letter) { return out; }

  // It begins on the coarser stroke, and draws away from there to its own place.
  let near_root = 1 - grown;
  let rise = unpack2x16float(stroke.how.z);
  let start = raised(stroke.start.xyz + near_root * stroke.out_a.xyz, rise, share);
  let bend = raised(stroke.bend.xyz + near_root * vec3f(stroke.out_a.w, stroke.out_b.xy), rise, share);
  let to = raised(stroke.to.xyz + near_root * vec3f(stroke.out_b.zw, stroke.out_c.x), rise, share);
  if (share < 1 && min(stroke.start.z, stroke.to.z) > rise.x + rise.y * share + 0.4) { return out; }
  // A stroke that has turned away with its ball is left out before a pixel of it is worked out.
  let nearest_of_it = max(max(dot(start, eye.toward), dot(bend, eye.toward)), dot(to, eye.toward));
  if (eye.ball > 0 && !is_letter && nearest_of_it < 0) { return out; }

  var a = seen(start);
  var b = seen(bend);
  var c = seen(to);
  if (is_letter) {
    if (eye.ball > 0 && dot(stroke.start.xyz, eye.toward) < 0.08 * eye.ball) { return out; }
    // A letter is told in pixels from the place that it belongs to.
    let foot = seen(stroke.start.xyz);
    a = foot + vec3f(stroke.bend.xy * eye.pen, 0);
    b = foot + vec3f(vec2f(stroke.bend.z, stroke.to.x) * eye.pen, 0);
    c = foot + vec3f(stroke.to.yz * eye.pen, 0);
  }
  let long = max(distance(a.xy, b.xy) + distance(b.xy, c.xy), 0.01);

  let part = f32(corner >> 1u) / f32(parts);
  let side = f32(corner & 1u) * 2 - 1;
  // A stroke runs a little past its corner, or stops a little short of it, as a hand does.
  let past = select(0.0, 2.6 * chance(seed ^ 5u) - 0.7, kind == EDGE && is_joined == 0) * eye.pen / long;
  // A stroke that comes out of another has its whole length at once. Any other grows from its root.
  let length = select(grown, 1.0, has_root);
  let grows_from = select(root, 0.0, is_letter);
  var t = grows_from + (part * (1 + 2 * past) - past - grows_from) * length;
  // A flow is a dash that travels along its path, over and over, on the beat.
  if (kind == FLOW) {
    let turns = 1 + floor(2 * chance(seed ^ 91u));
    let head = fract(eye.beat * turns + chance(seed ^ 37u)) * (1 + DASH);
    t = mix(clamp(head - DASH, 0, 1), clamp(head, 0, 1), part);
  }

  let u = 1 - t;
  let at = u * u * start + 2 * u * t * bend + t * t * to;
  let middle = u * u * a + 2 * u * t * b + t * t * c;
  let run = 2 * u * (b.xy - a.xy) + 2 * t * (c.xy - b.xy);
  let way = normalize(select(vec2f(1, 0), run, dot(run, run) > 1e-6));
  let across = vec2f(-way.y, way.x);

  // The hand wavers by half a pixel, always at the same places along the stroke.
  let turn = 6.2831853 * vec2f(chance(seed ^ 11u), chance(seed ^ 13u));
  let waver = 0.62 * sin(turn.x + t * 5.1) + 0.38 * sin(turn.y + t * 13.7);
  let will_retire = (stroke.how.x >> 24u) < 240u;
  let loose = select(mix(1.0, 4 * t * u, is_joined), 0.0, will_retire) * select(1.0, grown, has_root);
  let sway = min(min(select(0.5, 0.4, is_letter) * eye.pen, 0.55), 0.014 * long) * waver * loose;

  // Strokes that turn away from the lamp are heavier, so that the drawing itself has a light side.
  let facing = from_two(unpack2x16snorm(stroke.how.y));
  let away = -dot(facing, eye.lamp);
  var heavy = select(1.0, 1 + 0.5 * clamp(away, -0.6, 1.0), kind == EDGE);
  // On a hill it is the slope that counts: thin where it leans to the lamp, and bold where it leans away.
  if (kind == HILL) {
    let overhead = select(eye.lamp.z, dot(normalize(stroke.start.xyz), eye.lamp), eye.ball > 0);
    heavy = clamp(0.6 + 3.6 * (overhead + away), 0.22, 1.6);
  }
  // The pen comes down firmly and is lifted at the end.
  let run_in = long * part * length;
  let run_out = long * (1 - part) * length;
  // As long as it still lies on the coarser stroke it looks as that one did.
  let still = select(0.0, near_root, has_root);
  let down = max(max(joined.x, still), smoothstep(0, min(5 * eye.pen, 0.3 * long), run_in));
  let lifted = max(max(joined.y, still), smoothstep(0, min(16 * eye.pen, 0.55 * long), run_out));
  let firm = select(0.3 + 0.7 * down * lifted, 1.0, is_letter);
  let press = mix(0.86 + 0.2 * sin(turn.y + t * 7.3), 0.92, is_joined);
  // A short stroke is a thin one, so a small thing far away does not turn into a blot. One that comes out of a coarser
  // stroke begins with the weight of that one, which was about three times as long.
  let read_as = long * select(1.0, 1 + 2 * near_root, has_root);
  let full = select(min(stroke.start.w * eye.pen * heavy, 0.5 * eye.pen + 0.13 * read_as), stroke.start.w * eye.pen, is_letter);
  // Toward the edge of a ball the strokes crowd together, so each of them grows thin there. The strokes down a slope
  // would fall over each other, so they are gone before that.
  let is_facing = dot(at, eye.toward) / max(eye.ball, 1);
  let on_ball = clamp(0.25 + 1.9 * is_facing, 0.2, 1) * select(1.0, smoothstep(0.2, 0.4, is_facing), kind == HILL);
  let turned = select(1.0, on_ball, eye.ball > 0 && !is_letter);
  // On a typical thing, some strokes that are too short to have a gap are gaps themselves.
  let is_typical = (stroke.how.x & 64u) != 0;
  let is_left_out = is_typical && chance(seed ^ 41u) < 0.2;
  let there = select(1.0, smoothstep(PIECE, 1.6 * PIECE, long / eye.pen), is_left_out);
  let width = full * firm * press * mix(0.55, 1.0, length) * turned * there;
  let half_width = 0.5 * width;

  let shift = across * (sway + side * (half_width + 1));
  out.place = clipped(vec3f(middle.xy + shift, middle.z));
  out.side = side * (half_width + 1);
  out.half_width = half_width;
  let on_inner = (vec2f(middle.x, -middle.y) / eye.half_screen + 1) * 0.5;
  // How many pixels nearer its side comes for each pixel aside. That is much where the side is seen at a flat angle.
  let slant = abs(dot(facing, eye.toward));
  let steep = select(sqrt(1 - slant * slant) / max(slant, 0.02), 0.0, eye.ball > 0);
  // The surfaces are known no better than to a pixel or two, so a stroke may lie that much behind them.
  let slack = stroke.to.w + (2.2 + 1.4 * max(steep - 6, 0)) * eye.pen / eye.a_metre;
  out.spine = vec3f(on_inner, 0.5 - 0.5 * (middle.z + slack) / eye.reach);
  out.at = at;
  out.ink = ink_of((stroke.how.x >> 8u) & 255u, sheet_here(stroke.start.xyz), chance(seed ^ 23u));
  if (kind == CLEARED) { out.ink = vec4f(mix(vec3f(0.12, 0.165, 0.30), eye.tint, eye.day), 0.94); }
  out.facing = facing;
  out.sort = kind;
  out.along = t;
  out.broken = select(vec2f(0), vec2f(long / (PIECE * eye.pen), turn.y), is_typical);
  out.is_on_face = stroke.how.x & 128u;
  // Its own side must not count as something that stands in front of it.
  out.before = 0.5 * (1.4 + max(CLEAR * steep, HALO_DEEP) * eye.pen / eye.a_metre) / eye.reach;
  return out;
}

// How far short of what stands before it a stroke stops, in pixels.
const CLEAR = 4.5;
// And how much nearer that must be, at least.
const HALO_DEEP = 30.0;

// How long a piece of a broken stroke is at least, and how far its gaps reach to each side, in pixels.
const PIECE = 34.0;
const GAP = 1.6;

// How far the pen is down at a place on the stroke of a typical thing, from 0 to 1. The gaps keep their places on the
// thing. As a piece grows to twice its length on the screen, a new gap opens in the middle of it.
fn down_at(along: f32, broken: vec2f) -> f32 {
  let level = max(log2(broken.x), 0);
  let pieces = exp2(floor(level));
  // They wander a little along the stroke, but never over its ends.
  let at = (along + 0.18 * along * (1 - along) * sin(11 * along + broken.y)) * pieces;
  let pixels = broken.x * PIECE / pieces;
  let old = select(1e3, abs(at - clamp(round(at), 1, max(pieces - 1, 1))) * pixels, pieces > 1);
  let new_one = abs(fract(at) - 0.5) * pixels;
  let opens = smoothstep(0.1, 0.7, fract(level));
  return min(smoothstep(GAP, GAP + 6, old), mix(1, smoothstep(GAP, GAP + 6, new_one), opens));
}

// Black, blue, rust and the rest by day. At night the same pens write in light.
fn ink_of(pen: u32, sheet: f32, turn: f32) -> vec4f {
  let by_day = array(
    vec3f(0.07, 0.065, 0.085), vec3f(0.15, 0.34, 0.50), vec3f(0.56, 0.25, 0.13), vec3f(0.25, 0.33, 0.17),
    vec3f(0.36, 0.33, 0.35), vec3f(0.11, 0.13, 0.23), vec3f(0.66, 0.47, 0.20), vec3f(0), vec3f(0.37, 0.38, 0.45),
  );
  let by_night = array(
    vec3f(0.87, 0.88, 0.94), vec3f(0.46, 0.66, 0.90), vec3f(0.80, 0.52, 0.36), vec3f(0.46, 0.60, 0.52),
    vec3f(0.55, 0.57, 0.68), vec3f(0.30, 0.38, 0.60), vec3f(0.72, 0.62, 0.42), vec3f(1.0, 0.82, 0.48),
    vec3f(0.62, 0.66, 0.79),
  );
  // Each stroke turns from dark to bright at a moment of its own, so that the sheet is never without strokes.
  let is_day = sheet > 0.5 + 0.12 * turn;
  if (pen == LIGHT) { return vec4f(by_night[pen], select(1.0, 0.0, is_day)); }
  return vec4f(select(by_night[pen], by_day[pen], is_day), select(0.78, 0.94, is_day));
}

@fragment
fn inked(stroke: Inked) -> @location(0) vec4f {
  // On a ball, whatever has turned away is hidden.
  if (eye.ball > 0 && stroke.sort < CLEARED && dot(stroke.at, eye.toward) < 0) { discard; }
  // A stroke on a face knows how near its face is, and ends sharply where something begins that stands before it.
  let four = textureGather(depths, nearest, stroke.spine.xy);
  let part = fract(stroke.spine.xy * vec2f(textureDimensions(depths)) - 0.5);
  var shows = step(stroke.spine.z, amid(four, part));
  // A stroke along an edge is hidden where every surface round its middle is nearer than it is, because one of them may
  // be the steep side of its own thing. It fades toward such a place, or it would fall into dots wherever it runs beside
  // the edge of what hides it.
  if (stroke.is_on_face == 0) {
    shows = smoothstep(0, 0.3, amid(step(vec4f(stroke.spine.z), four), part));
  }
  if (shows <= 0) { discard; }
  // What lies behind stops a little short of what stands in front of it, so that near and far read at once.
  let clear = CLEAR * eye.pen / (2 * eye.half_screen);
  let sides = vec4f(
    textureSampleLevel(depths, nearest, stroke.spine.xy + vec2f(clear.x, 0), 0),
    textureSampleLevel(depths, nearest, stroke.spine.xy - vec2f(clear.x, 0), 0),
    textureSampleLevel(depths, nearest, stroke.spine.xy + vec2f(0, clear.y), 0),
    textureSampleLevel(depths, nearest, stroke.spine.xy - vec2f(0, clear.y), 0),
  );
  if (min(min(sides.x, sides.y), min(sides.z, sides.w)) < stroke.spine.z - stroke.before) { discard; }
  var half_width = stroke.half_width;
  if (stroke.broken.x > 0) { half_width *= down_at(stroke.along, stroke.broken); }
  var cover = clamp(half_width + 0.5 - abs(stroke.side), 0, 1) * min(1, 2 * half_width);
  if (stroke.sort == SHADE) { cover *= shade_at(stroke.at, stroke.facing); }
  let alpha = cover * shows * stroke.ink.a;
  return vec4f(stroke.ink.rgb * alpha, alpha);
}

// What four neighbours come to at a place between them.
fn amid(four: vec4f, part: vec2f) -> f32 {
  return mix(mix(four.w, four.z, part.x), mix(four.x, four.y, part.x), part.y);
}

struct Told {
  @builtin(position) pixel: vec4f,
  @location(0) @interpolate(flat) drawn: vec4f,
}

// How many strokes stand in one row of what is written down, and how many rows there are.
const TOLD_A_ROW = 16u;
override rows: u32 = 1;

// Writes down where the pen draws the start, the middle and the end of a stroke, in place of drawing it. Each point
// gets a pixel of its own. It says how far to the right and up from the middle of the screen, and whether anything is
// drawn.
@vertex
fn told(stroke: Stroke, @builtin(vertex_index) point: u32, @builtin(instance_index) nth: u32) -> Told {
  let corner = point * parts / 2 * 2;
  let sides = array(laid(stroke, corner), laid(stroke, corner + 1));
  let middle = 0.5 * (sides[0].place.xy + sides[1].place.xy) * eye.half_screen;
  let pixel = vec2f(f32(3 * (nth % TOLD_A_ROW) + point) + 0.5, f32(nth / TOLD_A_ROW) + 0.5);
  let at = 2 * pixel / vec2f(f32(3 * TOLD_A_ROW), f32(rows)) - 1;
  return Told(vec4f(at.x, -at.y, 0, 1), vec4f(middle, select(0.0, 1.0, sides[0].half_width > 0), 0));
}

@fragment
fn kept(point: Told) -> @location(0) vec4f {
  return point.drawn;
}

// How deep in shade a place on a face is: 1 where the lamp does not reach it.
fn shade_at(place: vec3f, facing: vec3f) -> f32 {
  let toward_lamp = dot(facing, eye.lamp);
  let own = 1 - smoothstep(0.02, 0.18, toward_lamp);
  let on_lamp = eye.to_lamp * vec4f(place + facing * 0.12, 1);
  let uv = vec2f(on_lamp.x, -on_lamp.y) * 0.5 + 0.5;
  let lit = textureSampleCompareLevel(shades, in_shade, uv, on_lamp.z - 0.0008);
  let thrown = (1 - smoothstep(0.3, 0.7, lit)) * eye.sharp;
  return max(own, thrown);
}
