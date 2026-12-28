// The forms of a specimen. Each is drawn as a flat piece of the picture that is large enough to hold it, and for each
// pixel of that the line of sight is followed through the form itself. So a ball is round at any size.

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
@group(1) @binding(0) var<uniform> sample: Sample;
@group(1) @binding(1) var<storage, read> rows: array<vec4u>;
@group(1) @binding(2) var<uniform> stuffs: array<Stuff, 64>;
// The stuff of each sort of grain.
@group(1) @binding(3) var<uniform> sorts: array<vec4u, 4>;
@group(2) @binding(0) var<uniform> piece: Piece;
// Whether this pass draws what is clear, or what is not. A piece can have forms of both sorts.
override draws_clear = false;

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

struct Put {
  @builtin(position) corner: vec4f,
  @location(0) point: vec2f,
  // The form as the picture sees it: its two ends, each with its radius.
  @location(1) @interpolate(flat) from_end: vec4f,
  @location(2) @interpolate(flat) to_end: vec4f,
  // Its sort, its stuff, its sides, and a number of its own.
  @location(3) @interpolate(flat) what: vec4u,
  // The copy that it is part of: how it is turned, where it lies in the sample, and how large it is.
  @location(4) @interpolate(flat) turn: vec4f,
  @location(5) @interpolate(flat) home: vec4f,
  // For a fine line: how much of it stands, how bright that is, its radius in pixels, and how smooth its sides are.
  @location(6) @interpolate(flat) line: vec4f,
}

// How much of a line the lens leaves at one of its ends: before the middle, and behind it.
fn left_of_line(end: vec4f) -> vec2f {
  let line = 1 - smoothstep(LINE, 2 * LINE, end.w / max(1 - picture.perspective * end.z, 0.1));
  return 1 - line * vec2f(smoothstep(LINE_BEGINS, LINE_ENDS, end.z), 0.65 * smoothstep(0.8, 3.5, -end.z));
}

// Where a point of the sample lies, along the three ways in which the picture is seen.
fn seen(place: vec3f) -> vec3f {
  let to_eye = sample.x.xyz * place.x + sample.y.xyz * place.y + sample.z.xyz * place.z;
  return along_ways(to_eye * sample.reach + sample.at);
}

fn along_ways(place: vec3f) -> vec3f {
  return vec3f(dot(picture.right.xyz, place), dot(picture.up.xyz, place), dot(picture.toward.xyz, place));
}

// The other way round, for a way and not for a place: from the picture into the sample.
fn into_sample(way: vec3f) -> vec3f {
  let to_eye = picture.right.xyz * way.x + picture.up.xyz * way.y + picture.toward.xyz * way.z;
  return vec3f(dot(sample.x.xyz, to_eye), dot(sample.y.xyz, to_eye), dot(sample.z.xyz, to_eye));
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

@vertex
fn put(@builtin(vertex_index) corner: u32, @builtin(instance_index) nth: u32) -> Put {
  var out: Put;
  out.corner = vec4f(0, 0, 0, 1);
  let form = nth % piece.forms.y;
  let copy = (nth / piece.forms.y) % piece.copies.y;
  let again = nth / (piece.forms.y * piece.copies.y);
  let one_way = vec3u(again % piece.counts.x, (again / piece.counts.x) % piece.counts.y, again / (piece.counts.x * piece.counts.y));
  let shift = vec3f(vec3i(one_way) - vec3i(piece.counts / 2));

  let first = bitcast<vec4f>(rows[sample.rows.y + 2 * (piece.copies.x + copy)]);
  let own_turn = bitcast<vec4f>(rows[sample.rows.y + 2 * (piece.copies.x + copy) + 1]);
  var place = first.xyz + piece.step_a * shift.x + piece.step_b * shift.y + piece.step_c * shift.z;
  var size = first.w;

  // How it moves. Every path comes back to its start after one beat.
  let seed = stirred(piece.seed + copy + 4099 * again);
  let own = select(chances(seed), vec3f(0), piece.in_step > 0);
  let more = select(chances(seed + 1), vec3f(0), piece.in_step > 0);
  place += piece.stray * (0.72 * sin(TURN * (picture.beat + own)) + 0.28 * sin(TURN * (2 * picture.beat + more)));
  var turn = own_turn;
  let swing = piece.rock.w * sin(TURN * (vec3f(1, 1, 2) * picture.beat + more.yzx));
  if (piece.rock.w != 0) {
    let has_axis = dot(piece.rock.xyz, piece.rock.xyz) > 0;
    let about = select(swing * vec3f(0.62, 0.62, 0.48), piece.rock.xyz * swing.x, has_axis);
    let angle = max(length(about), 1e-6);
    turn = both_turns(turn, turn_about(about / angle, angle));
  }
  if (piece.spin.w != 0) {
    turn = both_turns(turn, turn_about(piece.spin.xyz, TURN * (piece.spin.w * picture.beat + own.x)));
  }
  size *= 1 + piece.swell * sin(TURN * (picture.beat + own.y));

  let middle = seen(place);
  if (piece.within > 0) {
    // A frame or a crowd that goes on without end thins out at the last, and has no edge.
    size *= 1 - smoothstep(0.82, 1.0, distance(place, sample.middle.xyz) / piece.within);
  }
  if (piece.way == MAKES_WAY) {
    size *= 1 - smoothstep(WAY_BEGINS, WAY_ENDS, before_the_eye(middle));
  }
  if (size <= 0) { return out; }

  let row = 3 * (piece.forms.x + form);
  var from_end = bitcast<vec4f>(rows[row]);
  var to_end = bitcast<vec4f>(rows[row + 1]);
  let last = rows[row + 2];
  let sort = last.z & 0xffu;
  if (sort != GRAINS && (stuffs[last.z >> 8].clear > 0) != draws_clear) { return out; }
  if (piece.wave.w != 0 && sort == ROD) {
    let along = bitcast<vec2f>(last.xy);
    let phase = TURN * (along / piece.long - piece.runs * picture.beat + own.z);
    // At its root a thread holds still. Further along the wave is as wide as it gets.
    let wide = piece.wave.w * smoothstep(vec2f(0), vec2f(1.2 * piece.long), along);
    from_end = vec4f(from_end.xyz + piece.wave.xyz * wide.x * sin(phase.x), from_end.w);
    to_end = vec4f(to_end.xyz + piece.wave.xyz * wide.y * sin(phase.y), to_end.w);
  }

  let grown = size * sample.reach;
  var one = vec4f(seen(place + size * turned(turn, from_end.xyz)), from_end.w * grown);
  var two = vec4f(seen(place + size * turned(turn, to_end.xyz)), to_end.w * grown);
  var line = vec4f(1, 1, 0, 0);
  if (sort == ROD && picture.toward.z > 0.999) {
    let pixel = picture.pixel * max(1 - picture.perspective * vec2f(one.z, two.z), vec2f(0.04));
    var wide = vec2f(one.w, two.w) / pixel;
    if (stuffs[last.z >> 8].glow > 0) {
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
    if (line.x < 0.04) { return out; }
    one.w = wide.x * pixel.x;
    two.w = wide.y * pixel.y;
  }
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
  if (sample.side > 0 && picture.perspective >= 0 && picture.toward.z > 0.999) {
    least = max(least, sample.window - sample.opened);
    most = min(most, sample.window + sample.opened);
  }
  if (any(least >= most)) { return out; }

  let point = mix(least, most, vec2f(vec2u(corner & 1, corner >> 1)));
  out.corner = vec4f(point / picture.half, 0, 1);
  out.point = point;
  out.from_end = one;
  out.to_end = two;
  out.what = vec4u(sort, last.z >> 8, last.w, seed + form);
  out.turn = turn;
  out.home = vec4f(place, size);
  out.line = line;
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
    let flat = bitcast<vec4f>(rows[sample.rows.x + sides.x + side]);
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
  let own = bitcast<vec4f>(rows[sample.rows.x + sides.x + front]).xyz;
  var facing = own;
  for (var side = 0u; side < sides.y; side += 1) {
    if (side == front) { continue; }
    let flat = bitcast<vec4f>(rows[sample.rows.x + sides.x + side]);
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

fn hit_at(form: Put) -> Hit {
  let sight = sight_at(form.point);
  var met: Met;
  let sort = form.what.x;
  if (sort == BALL) {
    met = through_ball(sight.start, sight.way, form.from_end.xyz, form.from_end.w);
  } else if (sort == EGG) {
    met = through_egg(sight.start, sight.way, form.from_end.xyz, form.to_end.xyz, form.from_end.w);
  } else if (sort == ROD) {
    met = through_rod(sight.start, sight.way, form.from_end, form.to_end);
  } else {
    // Its sides are told in the axes of the piece. So the line of sight goes there.
    let scale = sample.reach * form.home.w;
    let start = turned_back(form.turn, into_sample(sight.start - form.from_end.xyz)) / scale;
    let way = turned_back(form.turn, into_sample(sight.way)) / scale;
    let sides = vec2u(form.what.z & 0xffffu, form.what.z >> 16);
    met = through_solid(start, way, sides, 0.03 * form.from_end.w / scale);
    if (met.enters <= met.leaves) { met.facing = picture_way(turned(form.turn, met.facing)); }
  }
  var hit = Hit(met, false, vec3f(0));
  if (met.enters > met.leaves) { return hit; }
  // Nothing shows that is nearer than the knife, or than the eye can see.
  let knife = -select(TOO_NEAR, KNIFE, piece.way == IS_CUT);
  if (picture.toward.z > 0.999 && met.enters < knife) {
    if (met.leaves < knife || piece.way != IS_CUT) {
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
  return along_ways(sample.x.xyz * way.x + sample.y.xyz * way.y + sample.z.xyz * way.z);
}

struct Drawn {
  // The colour in white light, as its square root, and how rough it is.
  @location(0) wash: vec4f,
  // Which way it faces, and how much light it gives of its own.
  @location(1) facing: vec4f,
  @builtin(frag_depth) nearness: f32,
}

// How much of a line of light one pixel gets: all of it on the axis, and none beside it.
fn light_of_line(form: Put, facing: vec3f) -> f32 {
  if (form.line.w <= 0) { return form.line.y; }
  let axis = normalize(form.to_end.xyz - form.from_end.xyz + vec3f(0, 0, 1e-9));
  let eye = vec3f(-picture.perspective * form.point, 1);
  let across = eye - axis * dot(eye, axis);
  let straight = saturate(dot(facing, across) / max(length(across), 1e-6));
  let beside = form.line.z * sqrt(1 - straight * straight);
  return form.line.y * mix(1.0, saturate(form.line.z - beside), form.line.w);
}

@fragment
fn solid(form: Put) -> Drawn {
  if (form.line.x < 1 && chance(u32(form.corner.x) + 8191 * u32(form.corner.y) + 131 * form.what.w) > form.line.x) { discard; }
  if (sample.side != 0 && !shows_at(sample, form.point)) { discard; }
  let hit = hit_at(form);
  if (hit.met.enters > hit.met.leaves) { discard; }
  let sight = sight_at(form.point);
  let place = sight.start + hit.met.enters * sight.way;
  var look: Looked;
  if (form.what.x == GRAINS) {
    let in_sample = into_sample(place - along_ways(sample.at)) / sample.reach;
    let to_eye = into_sample(vec3f(-picture.perspective * form.point, 1));
    look = grains_looked(in_sample - form.home.xyz, sample.each, picture.pixel / sample.reach, into_sample(hit.met.facing), to_eye);
    look.facing = picture_way(look.facing);
  } else {
    look = looked(speck_at(form, place, hit.met.facing));
    look.facing = picture_way(turned(form.turn, look.facing));
  }
  // Where a knife went through, it left a smoother side.
  if (hit.is_cut) { look.rough = mix(look.rough, 0.35, 0.5); }
  let lit = light_of_line(form, hit.met.facing);
  return Drawn(vec4f(sqrt(look.wash * lit), mix(1.0, look.rough, lit)), vec4f(normalize(look.facing), look.glow), nearness(place.z));
}

// The speck of a form that lies at a place before the eye, told in the axes of its piece and in shares of the reach.
fn speck_at(form: Put, place: vec3f, facing: vec3f) -> Speck {
  let stuff = stuffs[form.what.y];
  let to_eye = turned_back(form.turn, into_sample(vec3f(-picture.perspective * form.point, 1)));
  var speck = Speck(stuff, in_piece(form, place), turned_back(form.turn, into_sample(facing)), to_eye, normalize(to_eye), picture.pixel / (sample.reach * form.home.w), select(sample.each, stuff.wide, stuff.wide > 0), form.what.w, 2 * chances(form.what.w) - 1, vec2u(0), vec3f(0), form.from_end.w / (sample.reach * form.home.w));
  if (form.what.x == SOLID) {
    speck.sides = vec2u(form.what.z & 0xffffu, form.what.z >> 16);
    speck.middle = in_piece(form, form.from_end.xyz);
  }
  return speck;
}

// A place before the eye, in the axes of the piece that a form belongs to.
fn in_piece(form: Put, place: vec3f) -> vec3f {
  let in_sample = into_sample(place - along_ways(sample.at)) / sample.reach;
  return turned_back(form.turn, in_sample - form.home.xyz) / form.home.w;
}

// The picture that the lamp sees. It keeps only how near everything is.
@fragment
fn shade(form: Put) -> @builtin(frag_depth) f32 {
  let hit = hit_at(form);
  if (hit.met.enters > hit.met.leaves) { discard; }
  let sight = sight_at(form.point);
  let place = sight.start + hit.met.enters * sight.way;
  if (piece.way == IS_CUT && before_the_eye(place) > KNIFE) { discard; }
  return nearness(place.z);
}
