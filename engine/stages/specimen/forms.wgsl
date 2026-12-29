// The forms of a specimen. Each is drawn as a flat piece of the picture that is large enough to hold it, and for each
// pixel of that the line of sight is followed through the form itself. So a ball is round at any size. A solid with flat sides
// is drawn as its triangles instead, in `solids.wgsl`, unless it is clear or its piece is cut open.
//
// Many forms lie behind one pixel, and only the first of them is seen. So what is solid is drawn in two steps. The first
// keeps no more than which form is nearest. The second goes over the picture once, and asks that form alone how it looks.

struct Stuff {
  wash: vec3f,
  rough: f32,
  clear: f32,
  glow: f32,
  look: u32,
  // How wide its pattern is, in shares of the reach. With 0 it goes by the specimen.
  wide: f32,
}

struct Piece {
  // The first of each, and how many there are.
  forms: vec2u,
  copies: vec2u,
  // How often the copies repeat along each step, and what they do that stand in the way.
  counts: vec3u,
  way: u32,
  step_a: vec3f,
  within: f32,
  step_b: vec3f,
  in_step: f32,
  step_c: vec3f,
  stray: f32,
  // An axis and how far, in radians. Without an axis each copy rocks about axes of its own.
  rock: vec4f,
  spin: vec4f,
  wave: vec4f,
  long: f32,
  runs: f32,
  swell: f32,
  seed: u32,
}

@group(0) @binding(0) var<uniform> picture: Picture;
@group(1) @binding(0) var<uniform> samples: array<Sample, 2>;
// All that is held of any specimen lies in one row each.
@group(1) @binding(1) var<storage, read> rows: array<vec4u>;
@group(1) @binding(2) var<uniform> stuffs: array<Stuff, 256>;
// The stuff of each sort of grain, four to a row.
@group(1) @binding(3) var<uniform> sorts: array<vec4u, 64>;
@group(1) @binding(4) var<uniform> pieces: array<Piece, 128>;
// Whether this pass draws what is clear, or what is not. A piece can have forms of both sorts.
override draws_clear = false;
// Whether the specimen is one of those with a block of grains. The others are drawn without the long way of finding one.
override has_grains = false;
// The piece that a pass is at work on.
var<private> part: u32;

// Takes up the sample and the piece that a number speaks of.
fn take_up(who: u32) {
  which = who >> 31;
  part = samples[which].firsts.x + ((who >> PIECE_AT) & 31);
}

const BALL = 0u;
const EGG = 1u;
const ROD = 2u;
const SOLID = 3u;
const GRAINS = 4u;

const STAYS = 0u;
const MAKES_WAY = 1u;
const IS_CUT = 2u;

// A copy that makes way begins to shrink where it stands so far before the middle of the picture, and is gone here.
const WAY_BEGINS = 0.10;
const WAY_ENDS = 0.24;
// What is cut open is cut so far before the middle.
const KNIFE = 0.55;
// The eye sees nothing nearer to it than this.
const TOO_NEAR = 1.02;
// How many pixels across something is when it begins to show, and when it shows whole.
const BEGINS = 0.35;
const WHOLE = 1.1;
// A rod is never drawn thinner than a pixel, or it would fall apart into dashes. One that glows is a line of light, and
// gets fainter instead. Below this share of its light it gets no fainter, or it would stand dark before what is brighter.
// From there on it dissolves into dust, as every other rod does.
const FAINTEST = 0.3;
// Its sides are smooth up to this many pixels from its axis to its side, and beyond them it is a rod like any other.
const SMOOTH = 4.0;
// The lens spreads a line far wider than it is where it lies out of focus. So a line, up to this radius in widths, fades
// toward the eye from the one place before the middle to the other, and grows fainter far behind the middle. It never
// lies across the picture as a bar.
const LINE = 0.004;
const LINE_BEGINS = 0.10;
const LINE_ENDS = 0.48;

// One form as the picture sees it. Whatever is drawn of it follows from this and from the pixel.
struct Form {
  // Its two ends, each with its radius.
  from_end: vec4f,
  to_end: vec4f,
  // Its sort, its stuff, its sides, and a number of its own.
  what: vec4u,
  // The copy that it is part of: how it is turned, where it lies in the sample, and how large it is.
  turn: vec4f,
  home: vec4f,
  // For a fine line: how much of it stands, how bright that is, its radius in pixels, and how smooth its sides are.
  line: vec4f,
}

const NO_FORM = Form(vec4f(0), vec4f(0), vec4u(0), vec4f(0), vec4f(0), vec4f(0));

struct Put {
  @builtin(position) corner: vec4f,
  @location(0) @interpolate(flat) from_end: vec4f,
  @location(1) @interpolate(flat) to_end: vec4f,
  @location(2) @interpolate(flat) what: vec4u,
  @location(3) @interpolate(flat) turn: vec4f,
  @location(4) @interpolate(flat) home: vec4f,
  @location(5) @interpolate(flat) line: vec4f,
  @location(6) @interpolate(flat) who: u32,
}

// The point of the picture at which a pixel lies. Both steps get it in the same way, so that they meet the same form.
fn point_at(corner: vec2f) -> vec2f {
  return (corner - picture.size / 2) * vec2f(1, -1) * picture.pixel;
}

fn form_of(put: Put) -> Form {
  return Form(put.from_end, put.to_end, put.what, put.turn, put.home, put.line);
}

// How much of a line the lens leaves at one of its ends: before the middle, and behind it.
fn left_of_line(end: vec4f) -> vec2f {
  let line = 1 - smoothstep(LINE, 2 * LINE, end.w / max(1 - picture.perspective * end.z, 0.1));
  return 1 - line * vec2f(smoothstep(LINE_BEGINS, LINE_ENDS, end.z), 0.65 * smoothstep(0.8, 3.5, -end.z));
}

// Where a point of the sample lies, along the three ways in which the picture is seen.
fn seen(place: vec3f) -> vec3f {
  let to_eye = samples[which].x.xyz * place.x + samples[which].y.xyz * place.y + samples[which].z.xyz * place.z;
  return along_ways(to_eye * samples[which].reach + samples[which].at);
}

fn along_ways(place: vec3f) -> vec3f {
  return vec3f(dot(picture.right.xyz, place), dot(picture.up.xyz, place), dot(picture.toward.xyz, place));
}

// The other way round, for a way and not for a place: from the picture into the samples[which].
fn into_sample(way: vec3f) -> vec3f {
  let to_eye = picture.right.xyz * way.x + picture.up.xyz * way.y + picture.toward.xyz * way.z;
  return vec3f(dot(samples[which].x.xyz, to_eye), dot(samples[which].y.xyz, to_eye), dot(samples[which].z.xyz, to_eye));
}

// How far before the middle of the picture a place lies for the eye, whoever sees it.
fn before_the_eye(place: vec3f) -> f32 {
  return picture.right.z * place.x + picture.up.z * place.y + picture.toward.z * place.z;
}

// How far one end of a form can reach in the picture.
fn reached(end: vec4f, least: ptr<function, vec2f>, most: ptr<function, vec2f>) {
  let near = max(1 - picture.perspective * (end.z + end.w), 0.04);
  let far = max(1 - picture.perspective * (end.z - end.w), 0.04);
  *least = min(*least, min((end.xy - end.w) / near, (end.xy - end.w) / far));
  *most = max(*most, max((end.xy + end.w) / near, (end.xy + end.w) / far));
}

// What a length is divided by at the nearest point of a ball. Past the eye it is less than nothing.
fn nearest_of(end: vec4f) -> f32 {
  return 1 - picture.perspective * (end.z + end.w);
}

// With an end closer to the eye than this, a rod is held by a flat piece that stands upright, as all other forms are.
const CLOSE = 0.2;

// A corner of a flat piece of the picture that holds a rod and runs along it. A rod is long and thin, so where it leans, an
// upright piece would be nearly empty.
fn beside_rod(one: vec4f, two: vec4f, share: vec2f) -> vec2f {
  let from_here = disc_of(one);
  let to_there = disc_of(two);
  let along = to_there.xy - from_here.xy;
  let long = length(along);
  let way = select(vec2f(1, 0), along / max(long, 1e-9), long > 1e-6);
  let wide = max(from_here.z, to_there.z);
  let far = mix(-from_here.z, long + to_there.z, share.x);
  return from_here.xy + way * far + vec2f(-way.y, way.x) * wide * (2 * share.y - 1);
}

// A disc in the picture that holds all of a ball, with a pixel to spare: its middle and its radius.
fn disc_of(end: vec4f) -> vec3f {
  let middle = end.xy / (1 - picture.perspective * end.z);
  return vec3f(middle, end.w * (1 + picture.perspective * length(middle)) / nearest_of(end) + picture.pixel);
}

// Where a form stands at this moment, as whoever looks at the picture sees it. What does not show has no size.
fn placed(who: u32) -> Form {
  let nth = who & NTH;
  let form = nth % pieces[part].forms.y;
  let copy = (nth / pieces[part].forms.y) % pieces[part].copies.y;
  let again = nth / (pieces[part].forms.y * pieces[part].copies.y);
  let one_way = vec3u(again % pieces[part].counts.x, (again / pieces[part].counts.x) % pieces[part].counts.y, again / (pieces[part].counts.x * pieces[part].counts.y));
  let shift = vec3f(vec3i(one_way) - vec3i(pieces[part].counts / 2));

  let first = bitcast<vec4f>(rows[samples[which].rows.y + 2 * (pieces[part].copies.x + copy)]);
  let own_turn = bitcast<vec4f>(rows[samples[which].rows.y + 2 * (pieces[part].copies.x + copy) + 1]);
  var place = first.xyz + pieces[part].step_a * shift.x + pieces[part].step_b * shift.y + pieces[part].step_c * shift.z;
  var size = first.w;

  // How it moves. Every path comes back to its start after one beat.
  let seed = stirred(pieces[part].seed + copy + 4099 * again);
  let own = select(chances(seed), vec3f(0), pieces[part].in_step > 0);
  let more = select(chances(seed + 1), vec3f(0), pieces[part].in_step > 0);
  place += pieces[part].stray * (0.72 * sin(TURN * (picture.beat + own)) + 0.28 * sin(TURN * (2 * picture.beat + more)));
  var turn = own_turn;
  let swing = pieces[part].rock.w * sin(TURN * (vec3f(1, 1, 2) * picture.beat + more.yzx));
  if (pieces[part].rock.w != 0) {
    let has_axis = dot(pieces[part].rock.xyz, pieces[part].rock.xyz) > 0;
    let about = select(swing * vec3f(0.62, 0.62, 0.48), pieces[part].rock.xyz * swing.x, has_axis);
    let angle = max(length(about), 1e-6);
    turn = both_turns(turn, turn_about(about / angle, angle));
  }
  if (pieces[part].spin.w != 0) {
    turn = both_turns(turn, turn_about(pieces[part].spin.xyz, TURN * (pieces[part].spin.w * picture.beat + own.x)));
  }
  size *= 1 + pieces[part].swell * sin(TURN * (picture.beat + own.y));

  let middle = seen(place);
  if (pieces[part].within > 0) {
    // A frame or a crowd that goes on without end thins out at the last, and has no edge.
    size *= 1 - smoothstep(0.82, 1.0, distance(place, samples[which].middle) / pieces[part].within);
  }
  if (pieces[part].way == MAKES_WAY) {
    size *= 1 - smoothstep(WAY_BEGINS, WAY_ENDS, before_the_eye(middle));
  }
  if (size <= 0) { return NO_FORM; }

  let row = samples[which].forms + 3 * (pieces[part].forms.x + form);
  var from_end = bitcast<vec4f>(rows[row]);
  var to_end = bitcast<vec4f>(rows[row + 1]);
  let last = rows[row + 2];
  let sort = last.z & 0xffu;
  let stuff = samples[which].firsts.y + (last.z >> 8);
  if (sort != GRAINS && (stuffs[stuff].clear > 0) != draws_clear) { return NO_FORM; }
  if (pieces[part].wave.w != 0 && sort == ROD) {
    let along = bitcast<vec2f>(last.xy);
    let phase = TURN * (along / pieces[part].long - pieces[part].runs * picture.beat + own.z);
    // At its root a thread holds still. Further along the wave is as wide as it gets.
    let wide = pieces[part].wave.w * smoothstep(vec2f(0), vec2f(1.2 * pieces[part].long), along);
    from_end = vec4f(from_end.xyz + pieces[part].wave.xyz * wide.x * sin(phase.x), from_end.w);
    to_end = vec4f(to_end.xyz + pieces[part].wave.xyz * wide.y * sin(phase.y), to_end.w);
  }

  let grown = size * samples[which].reach;
  var one = vec4f(seen(place + size * turned(turn, from_end.xyz)), from_end.w * grown);
  var two = vec4f(seen(place + size * turned(turn, to_end.xyz)), to_end.w * grown);
  var line = vec4f(1, 1, 0, 0);
  if (sort == ROD && picture.toward.z > 0.999) {
    let pixel = picture.pixel * max(1 - picture.perspective * vec2f(one.z, two.z), vec2f(0.04));
    var wide = vec2f(one.w, two.w) / pixel;
    if (stuffs[stuff].glow > 0) {
      let left_one = left_of_line(one);
      let left_two = left_of_line(two);
      wide *= vec2f(left_one.x * left_one.y, left_two.x * left_two.y);
      let left = (left_one + left_two) / 2;
      let mean = (wide.x + wide.y) / 2;
      line = vec4f(min(2 * mean / FAINTEST, 1.0) * left.x, clamp(2 * mean, FAINTEST, 1.0) * left.y, max(mean, 0.5) + 0.5, 1 - smoothstep(SMOOTH / 2, SMOOTH, mean));
      // Half a pixel more to either side, over which the light runs out.
      wide = mix(wide, max(wide, vec2f(0.5)) + 0.5, line.w);
    } else {
      // Any other rod is as wide as a pixel at least, and loses as many of its pixels as it is too wide by.
      line.x = min(wide.x + wide.y, 1.0);
      wide = max(wide, vec2f(0.5));
    }
    if (line.x < 0.04) { return NO_FORM; }
    one.w = wide.x * pixel.x;
    two.w = wide.y * pixel.y;
  }
  return Form(one, two, vec4u(sort, stuff, last.w, seed + form), turn, vec4f(place, size), line);
}

// A solid that nobody looks through and that no knife cuts is drawn as triangles, and left out here.
@vertex
fn put(@builtin(vertex_index) corner: u32, @builtin(instance_index) who: u32) -> Put {
  var out: Put;
  out.corner = vec4f(0, 0, 0, 1);
  take_up(who);
  let form = placed(who);
  if (form.home.w <= 0 || (form.what.x == SOLID && !draws_clear && pieces[part].way != IS_CUT)) { return out; }

  let one = form.from_end;
  let two = form.to_end;
  let sort = form.what.x;
  var least = vec2f(1e9);
  var most = vec2f(-1e9);
  if (sort == ROD) {
    reached(one, &least, &most);
    reached(two, &least, &most);
  } else if (sort == EGG) {
    reached(vec4f((one.xyz + two.xyz) / 2, max(one.w, distance(one.xyz, two.xyz) / 2)), &least, &most);
  } else {
    reached(one, &least, &most);
  }

  // What is too small to be seen is left out, and grows as it comes.
  let across = max(most.x - least.x, most.y - least.y) / picture.pixel;
  let shows = smoothstep(BEGINS, WHOLE, across);
  if (shows <= 0) { return out; }

  least = max(least - picture.pixel, -picture.half);
  most = min(most + picture.pixel, picture.half);
  if (any(least >= most)) { return out; }

  let share = vec2f(vec2u(corner & 1, corner >> 1));
  var point = mix(least, most, share);
  if (sort == ROD && nearest_of(one) > CLOSE && nearest_of(two) > CLOSE) { point = beside_rod(one, two, share); }
  out.corner = vec4f(point / picture.half, 0, 1);
  out.from_end = one;
  out.to_end = two;
  out.what = form.what;
  out.turn = form.turn;
  out.home = form.home;
  out.line = form.line;
  out.who = who;
  return out;
}

// Where a line of sight goes into a form and where it comes out, and which way the form faces where it goes in.
struct Met {
  enters: f32,
  leaves: f32,
  facing: vec3f,
}

const MISSED = Met(1, 0, vec3f(0));

fn through_ball(start: vec3f, way: vec3f, middle: vec3f, radius: f32) -> Met {
  let square = dot(way, way);
  let nearest = dot(middle - start, way) / square;
  // From the nearest point of the line to the middle. Counted from there, a small ball far away stays exact.
  let aside = middle - start - nearest * way;
  let inside = radius * radius - dot(aside, aside);
  if (inside < 0) { return MISSED; }
  let half = sqrt(inside / square);
  return Met(nearest - half, nearest + half, (-aside - half * way) / radius);
}

fn through_egg(start: vec3f, way: vec3f, one: vec3f, other: vec3f, radius: f32) -> Met {
  let long = distance(one, other);
  if (long < 1e-9) { return through_ball(start, way, one, radius); }
  let axis = (other - one) / long;
  let middle = (one + other) / 2;
  // Pressed together along its axis, it is a ball.
  let press = 2 * radius / long - 1;
  let pressed_start = start + axis * press * dot(start - middle, axis);
  let pressed_way = way + axis * press * dot(way, axis);
  var met = through_ball(pressed_start, pressed_way, middle, radius);
  met.facing = normalize(met.facing + axis * press * dot(met.facing, axis));
  return met;
}

// A rod is all that lies between two balls. Its side is a piece of a cone that touches both.
fn through_rod(start: vec3f, way: vec3f, one: vec4f, other: vec4f) -> Met {
  let first = through_ball(start, way, one.xyz, one.w);
  let last = through_ball(start, way, other.xyz, other.w);
  var met = first;
  if (first.enters > first.leaves || (last.enters < first.enters && last.enters <= last.leaves)) { met = last; }
  let long = distance(one.xyz, other.xyz);
  if (long <= abs(one.w - other.w) + 1e-9) { return met; }
  let axis = (other.xyz - one.xyz) / long;
  // How much the side leans: the sine of the angle between it and the axis.
  let lean = (one.w - other.w) / long;
  let square = 1 - lean * lean;
  // Counted from the point of the line that lies nearest to the first end.
  let shift = dot(one.xyz - start, way) / dot(way, way);
  let here = start + shift * way - one.xyz;
  let along = dot(here, axis);
  let step = dot(way, axis);
  let thick = one.w - lean * along;
  let a = square * dot(way, way) - step * step;
  let b = square * (dot(here, way) - along * step) + lean * step * thick;
  let c = square * (dot(here, here) - along * along) - thick * thick;
  let root = b * b - a * c;
  if (root < 0 || abs(a) < 1e-12) { return met; }
  let half = sqrt(root);
  let ends = vec2f(-b - half, -b + half) / a;
  let feet = along + ends * step;
  let least = one.w * lean;
  let most = long + other.w * lean;
  if (feet.x >= least && feet.x <= most) {
    let enters = shift + ends.x;
    if (met.enters > met.leaves || enters < met.enters) {
      let out = here + ends.x * way - axis * feet.x;
      // Where neither end was met, `met` tells nothing about where the line of sight leaves.
      let leaves = select(enters, max(met.leaves, enters), met.enters <= met.leaves);
      met = Met(enters, leaves, normalize(normalize(out) * sqrt(square) + axis * lean));
    }
  }
  if (feet.y >= least && feet.y <= most) { met.leaves = max(met.leaves, shift + ends.y); }
  met.leaves = max(met.leaves, max(select(-1e9, first.leaves, first.enters <= first.leaves), select(-1e9, last.leaves, last.enters <= last.leaves)));
  return met;
}

// A solid is what lies behind all of its flat sides. The line of sight is told in the axes of its piece, and counted from
// the middle of the solid.
fn through_solid(start: vec3f, way: vec3f, sides: vec2u, edge: f32) -> Met {
  var enters = -1e9;
  var leaves = 1e9;
  var front = 0u;
  for (var side = 0u; side < sides.y; side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + sides.x + side]);
    let away = flat.w - dot(start, flat.xyz);
    let toward = dot(way, flat.xyz);
    if (abs(toward) < 1e-9) {
      if (away < 0) { return MISSED; }
      continue;
    }
    let at = away / toward;
    if (toward < 0) {
      if (at > enters) {
        enters = at;
        front = side;
      }
    } else {
      leaves = min(leaves, at);
    }
  }
  if (enters > leaves) { return MISSED; }
  return Met(enters, leaves, rounded_side(start + enters * way, sides, front, edge));
}

// Which way a flat side faces. Close to an edge it turns toward the side beyond, as a worn edge does.
fn rounded_side(place: vec3f, sides: vec2u, front: u32, edge: f32) -> vec3f {
  let own = bitcast<vec4f>(rows[samples[which].rows.x + sides.x + front]).xyz;
  var facing = own;
  for (var side = 0u; side < sides.y; side += 1) {
    if (side == front) { continue; }
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + sides.x + side]);
    let same = dot(own, flat.xyz);
    let away = (flat.w - dot(place, flat.xyz)) / sqrt(max(1 - same * same, 1e-6));
    facing += flat.xyz * (1 - smoothstep(0.0, edge, away));
  }
  return normalize(facing);
}

// The line of sight through one point of the picture.
struct Sight {
  start: vec3f,
  way: vec3f,
}

fn sight_at(point: vec2f) -> Sight {
  return Sight(vec3f(point, 0), vec3f(picture.perspective * point, -1));
}

struct Hit {
  met: Met,
  // Whether a knife went through here, so that the inside shows.
  is_cut: bool,
  // The place in the axes of the piece, and the way that it faces there. Both are for its pattern.
  place: vec3f,
}

fn hit_at(form: Form, point: vec2f) -> Hit {
  let sight = sight_at(point);
  var met: Met;
  let sort = form.what.x;
  if (sort == BALL) {
    met = through_ball(sight.start, sight.way, form.from_end.xyz, form.from_end.w);
  } else if (sort == EGG) {
    met = through_egg(sight.start, sight.way, form.from_end.xyz, form.to_end.xyz, form.from_end.w);
  } else if (sort == ROD) {
    met = through_rod(sight.start, sight.way, form.from_end, form.to_end);
  } else {
    // Its sides are told in the axes of the pieces[part]. So the line of sight goes there.
    let scale = samples[which].reach * form.home.w;
    let start = turned_back(form.turn, into_sample(sight.start - form.from_end.xyz)) / scale;
    let way = turned_back(form.turn, into_sample(sight.way)) / scale;
    let sides = vec2u(form.what.z & 0xffffu, form.what.z >> 16);
    met = through_solid(start, way, sides, 0.03 * form.from_end.w / scale);
    if (met.enters <= met.leaves) { met.facing = picture_way(turned(form.turn, met.facing)); }
  }
  var hit = Hit(met, false, vec3f(0));
  if (met.enters > met.leaves) { return hit; }
  // Nothing shows that is nearer than the knife, or than the eye can see.
  let knife = -select(TOO_NEAR, KNIFE, pieces[part].way == IS_CUT);
  if (picture.toward.z > 0.999 && met.enters < knife) {
    if (met.leaves < knife || pieces[part].way != IS_CUT) {
      hit.met = MISSED;
      return hit;
    }
    hit.met.enters = knife;
    hit.met.facing = vec3f(0, 0, 1);
    hit.is_cut = true;
  }
  return hit;
}

// A way in the sample, along the ways of the picture.
fn picture_way(way: vec3f) -> vec3f {
  return along_ways(samples[which].x.xyz * way.x + samples[which].y.xyz * way.y + samples[which].z.xyz * way.z);
}

struct Nearest {
  // Which form it is. The second step works out all the rest from that.
  @location(0) who: u32,
  @builtin(frag_depth) nearness: f32,
}

// The first step: which form is nearest behind each pixel.
@fragment
fn found(put: Put) -> Nearest {
  take_up(put.who);
  let form = form_of(put);
  if (form.line.x < 1 && chance(u32(put.corner.x) + 8191 * u32(put.corner.y) + 131 * form.what.w) > form.line.x) { discard; }
  let hit = hit_at(form, point_at(put.corner.xy));
  if (hit.met.enters > hit.met.leaves) { discard; }
  // A line of sight goes one width further away for each width that it is followed.
  return Nearest(put.who, nearness(-hit.met.enters));
}

// The picture that the lamp sees. It keeps only how near everything is.
@fragment
fn shade(put: Put) -> @builtin(frag_depth) f32 {
  take_up(put.who);
  // The picture of the lamp is one of two that lie side by side.
  let corner = put.corner.xy - vec2f(f32(which) * picture.size.x, 0);
  let point = point_at(corner);
  let hit = hit_at(form_of(put), point);
  if (hit.met.enters > hit.met.leaves) { discard; }
  let sight = sight_at(point);
  let place = sight.start + hit.met.enters * sight.way;
  if (pieces[part].way == IS_CUT && before_the_eye(place) > KNIFE) { discard; }
  return nearness(place.z);
}

struct BedCorner {
  @builtin(position) corner: vec4f,
  @location(0) @interpolate(flat) who: u32,
}

// The bed is a flat side that goes on over the whole picture.
@vertex
fn laid_out(@builtin(vertex_index) corner: u32, @builtin(instance_index) who: u32) -> BedCorner {
  return BedCorner(corner_of_all(corner), who | BED);
}

// What a bed gives back of white light where it has no look of its own.
const PLAIN_BED = vec3f(0.5);

// How far along the line of sight through a point the surface lies once it has sunk so far.
fn to_surface(sight: Sight, sunk: f32) -> f32 {
  return (picture.face.w - sunk - dot(sight.start, picture.face.xyz)) / min(dot(sight.way, picture.face.xyz), -0.02);
}

// The first step, for the bed. It ends where it goes past the eye, and where the eye looks along it.
@fragment
fn bedded(laid: BedCorner) -> Nearest {
  let sight = sight_at(point_at(laid.corner.xy));
  let far = to_surface(sight, picture.sunk);
  if (dot(sight.way, picture.face.xyz) > -0.02 || 1 + picture.perspective * far < 0.1) { discard; }
  return Nearest(laid.who, nearness(-far));
}

struct Drawn {
  // The colour in white light, as its square root, and how rough it is.
  @location(0) wash: vec4f,
  // Which way it faces, and how much light it gives of its own. Less than 0 is how much of it is bare metal.
  @location(1) facing: vec4f,
}

@group(2) @binding(0) var nearest: texture_2d<u32>;

// The second step: how that form looks there.
@fragment
fn washed(@builtin(position) corner: vec4f) -> Drawn {
  let who = textureLoad(nearest, vec2i(corner.xy), 0).x;
  take_up(who);
  let form = placed(who);
  let point = point_at(corner.xy);
  if ((who & BED) != 0) { return bed_at(form, point); }
  var hit = hit_at(form, point);
  if (hit.met.enters > hit.met.leaves) {
    // Right at its rim a chip may find a form in the one step and miss it in the other. There it is seen from the side.
    hit.met = Met(-form.from_end.z, -form.from_end.z, normalize(vec3f(point, 0) - vec3f(form.from_end.xy, 0) + vec3f(0, 0, 1e-6)));
  }
  let sight = sight_at(point);
  let place = sight.start + hit.met.enters * sight.way;
  var look: Looked;
  if (has_grains && form.what.x == GRAINS) {
    let in_sample = into_sample(place - along_ways(samples[which].at)) / samples[which].reach;
    let to_eye = into_sample(vec3f(-picture.perspective * point, 1));
    look = grains_looked(in_sample - form.home.xyz, samples[which].each, picture.pixel / samples[which].reach, into_sample(hit.met.facing), to_eye);
    look.facing = picture_way(look.facing);
  } else {
    look = looked(speck_at(form, point, place, hit.met.facing));
    look.facing = picture_way(turned(form.turn, look.facing));
  }
  // Where a knife went through, it left a smoother side.
  if (hit.is_cut) { look.rough = mix(look.rough, 0.35, 0.5); }
  let lit = light_of_line(form, point, hit.met.facing);
  let own = select(look.glow, -look.metal, look.metal > 0);
  return Drawn(vec4f(sqrt(look.wash * lit), mix(1.0, look.rough, lit)), vec4f(normalize(look.facing), own));
}

// The bed looks as the face of the block does, and goes on past its edges. It keeps that look while it sinks. Round a sample
// that is no block it has the look that the sample tells. Without one it is of one colour, and only shadows show on it. While
// it lies above its place, to cover a heap, its look stays where the surface is.
fn bed_at(like: Form, point: vec2f) -> Drawn {
  if (picture.spread < 0) { return Drawn(vec4f(sqrt(PLAIN_BED), 1), vec4f(picture.face.xyz, 0)); }
  var form = like;
  if (samples[which].round > 0) {
    form = NO_FORM;
    form.what.y = samples[which].firsts.y + samples[which].round - 1;
    form.turn.w = 1;
    form.home.w = 1;
  }
  let sight = sight_at(point);
  let sunk = max(picture.sunk, 0);
  let place = sight.start + to_surface(sight, sunk) * sight.way;
  var speck = speck_at(form, point, place + sunk * picture.face.xyz, picture.face.xyz);
  speck.goes_on = true;
  let look = looked(speck);
  let own = select(look.glow, -look.metal, look.metal > 0);
  return Drawn(vec4f(sqrt(look.wash), look.rough), vec4f(normalize(picture_way(turned(form.turn, look.facing))), own));
}

// How much of a line of light one pixel gets: all of it on the axis, and none beside it.
fn light_of_line(form: Form, point: vec2f, facing: vec3f) -> f32 {
  if (form.line.w <= 0) { return form.line.y; }
  let axis = normalize(form.to_end.xyz - form.from_end.xyz + vec3f(0, 0, 1e-9));
  let eye = vec3f(-picture.perspective * point, 1);
  let across = eye - axis * dot(eye, axis);
  let straight = saturate(dot(facing, across) / max(length(across), 1e-6));
  let beside = form.line.z * sqrt(1 - straight * straight);
  return form.line.y * mix(1.0, saturate(form.line.z - beside), form.line.w);
}

// How the piece is turned that the pattern at work belongs to.
var<private> turn_of_piece: vec4f;

// The light that comes to a piece from one way, told in its own axes. What is clear looks out through its sides to this.
fn light_round(way: vec3f, rough: f32) -> vec3f {
  return from_way(picture_way(turned(turn_of_piece, way)), rough);
}

// The speck of a form that lies at a place before the eye, told in the axes of its piece and in shares of the reach.
fn speck_at(form: Form, point: vec2f, place: vec3f, facing: vec3f) -> Speck {
  turn_of_piece = form.turn;
  var stuff = stuffs[form.what.y];
  if (all(stuff.wash == samples[which].told.rgb)) { stuff.wash = samples[which].taken_on.rgb; }
  let to_eye = turned_back(form.turn, into_sample(vec3f(-picture.perspective * point, 1)));
  var speck = Speck(stuff, in_piece(form, place), turned_back(form.turn, into_sample(facing)), to_eye, normalize(to_eye), turned_back(form.turn, into_sample(picture.lamp.xyz)), picture.pixel / (samples[which].reach * form.home.w), select(samples[which].each, stuff.wide, stuff.wide > 0), form.what.w, 2 * chances(form.what.w) - 1, vec2u(0), vec3f(0), form.from_end.w / (samples[which].reach * form.home.w), false);
  if (form.what.x == SOLID) {
    speck.sides = vec2u(form.what.z & 0xffffu, form.what.z >> 16);
    speck.middle = in_piece(form, form.from_end.xyz);
  }
  return speck;
}

// A place before the eye, in the axes of the piece that a form belongs to.
fn in_piece(form: Form, place: vec3f) -> vec3f {
  let in_sample = into_sample(place - along_ways(samples[which].at)) / samples[which].reach;
  return turned_back(form.turn, in_sample - form.home.xyz) / form.home.w;
}
