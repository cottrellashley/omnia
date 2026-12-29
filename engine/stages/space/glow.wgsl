// The light of all that is too faint to be seen by itself, and the dust and gas between. Each line of sight is followed
// away from the eye. What it meets gives light, and takes some of the light from behind. That dust takes more blue light
// than red, and by how much, is taken from OpenSpace (modules/galaxy/shaders/galaxyraycast.glsl).

// Something round which matter is strewn. All its lengths are shares of the greatest radius of any of that matter.
struct Thing {
  // The part of the picture that it may be seen in, where the picture goes from -1 to 1.
  least: vec2f,
  most: vec2f,
  // Where the eye stands, along its axes.
  eye: vec3f,
  // Its matters, up to but not with the last.
  first: u32,
  right: vec3f,
  last: u32,
  up: vec3f,
  // How high the lowest of its discs is, and the highest. Both are 0 where it has none.
  thin: f32,
  toward: vec3f,
  tall: f32,
  // How narrow the middle of its balls is, or 0 where it has none.
  narrow: f32,
  // How its billows are wound, in rounds for each step outward, how far they have gone round, and where they start.
  winding: f32,
  ahead: f32,
  start: f32,
  // The greatest radius of its matters, in widths of the view.
  radius: f32,
  // What the billows of its gas in arms are measured by, which is how far out such an arm crosses longitude 0. Then what those
  // of all its other gas are measured by, which is the radius of that. Each is 0 where there is no such gas.
  crossing: f32,
  even: f32,
}

struct Matter {
  // Its colour, times all the light that reaches a pixel from as far as its radius.
  glow: vec3f,
  // How much light is lost, for so much of it on the way.
  thick: f32,
  // Which of the four patterns of the billows it has.
  pattern: vec4f,
  // 0 is a ball and 1 a disc.
  sort: u32,
  // Its radius, in that of the thing.
  radius: f32,
  // Its law, as `contract/laws.ts` says, and what makes all of it one.
  core: f32,
  hole: f32,
  high: f32,
  all: f32,
  // How much more its thick places hold than its thin ones.
  torn: f32,
  arms: f32,
  winding: f32,
  gap: f32,
  // The distance at which an arm crosses longitude 0, as a logarithm, and how far round the arms have gone.
  crossing: f32,
  ahead: f32,
  // How many times brighter its brightest member is at the distance of its radius than the faintest that is seen by itself,
  // or 0 where it has none.
  brightest: f32,
  // Which share of its light is too faint for that: a power, and the logarithm of where it ends.
  fades: f32,
  ends: f32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> things: array<Thing>;
@group(0) @binding(2) var<storage, read> matters: array<Matter>;
@group(0) @binding(3) var billows: texture_3d<f32>;
@group(0) @binding(4) var again: sampler;
@group(0) @binding(5) var depths: texture_depth_2d;
@group(0) @binding(6) var<uniform> parts: Parts;

struct Drawn {
  @builtin(position) place: vec4f,
  @location(0) @interpolate(flat) one: u32,
}

@vertex
fn corner(@builtin(vertex_index) corner: u32, @builtin(instance_index) one: u32) -> Drawn {
  // Where a pixel stands for a whole block, the edge lies one block further out, so that none is left out there.
  let more = (parts.block - 1) * 8 / eye.pixels;
  let at = mix(things[one].least - more, things[one].most + more, vec2f(f32(corner & 1), f32(corner >> 1)));
  // From the pixels of the whole glow to those that are worked out.
  let pixel = (at * vec2f(1, -1) + 1) / 2 * (eye.pixels / 2) / parts.block;
  return Drawn(vec4f((pixel / parts.size * 2 - 1) * vec2f(1, -1), 0, 1), one);
}

const TURN = 6.283185307179586;
// A disc ends so many times its height above its plane, and `contract/laws.ts` says why.
const HIGHEST = 10.0;
const HALFWAY_UP = 0.9950371902099893;
// How much more of the light of each colour is lost.
const LOST = vec3f(0.76, 1, 1.26);
const STEPS = 64;

@fragment
fn followed(seen: Drawn) -> @location(0) vec4f {
  let thing = things[seen.one];
  let spot = floor(seen.place.xy) * parts.block + parts.spot;
  let at = ((spot + 0.5) / (eye.pixels / 2) * 2 - 1) * vec2f(1, -1);
  let across = at * eye.reach * eye.perspective;
  let slant = 1 / sqrt(1 + dot(across, across));
  let way = slant * (across.x * thing.right + across.y * thing.up - thing.toward);
  var ends = met_by(thing, way);
  // Nothing shows through a surface.
  let surface = nothing_behind(vec2u(spot), depths, eye);
  if (surface > 0) {
    ends.y = min(ends.y, (1 / eye.perspective - toward_at(surface, eye)) / (slant * thing.radius));
  }
  var light = vec3f();
  var lost = 0.0;
  var near = ends.x;
  for (var step = 0; step < STEPS; step += 1) {
    if (near >= ends.y) { break; }
    let far = min(near + stride(thing, thing.eye + near * way, way, near), ends.y);
    let met = meets(thing, way, near, far);
    // Within a step, what gives light and what takes it are mixed.
    let taken = met.w * LOST;
    let through = select((1 - exp(-taken)) / max(taken, vec3f(1e-6)), vec3f(1), taken < vec3f(1e-4));
    light += exp(-lost * LOST) * through * met.rgb;
    lost += met.w;
    near = far;
  }
  // A pixel far from the middle covers less of the sky.
  return vec4f(light * slant * slant * slant, exp(-lost));
}

// Between which distances from the eye a line of sight can meet anything.
fn met_by(thing: Thing, way: vec3f) -> vec2f {
  let middle = -dot(thing.eye, way);
  let root = middle * middle - dot(thing.eye, thing.eye) + 1;
  if (root <= 0) { return vec2f(0); }
  var ends = vec2f(max(middle - sqrt(root), 0), middle + sqrt(root));
  if (thing.narrow == 0) {
    let steep = select(way.z, 1e-9, abs(way.z) < 1e-9);
    let flat = (vec2f(-1, 1) * HIGHEST * thing.tall - thing.eye.z) / steep;
    ends = vec2f(max(ends.x, min(flat.x, flat.y)), min(ends.y, max(flat.x, flat.y)));
  }
  return ends;
}

// How long the next step is. It is short near the eye, where what lies there looks large, across the plane of a disc, and
// round the middle of a ball.
fn stride(thing: Thing, place: vec3f, way: vec3f, away: f32) -> f32 {
  var long = 0.14 * (away + 0.03);
  if (thing.thin > 0) {
    let height = abs(place.z);
    long = min(long, 0.06 * (1 + 0.5 * height / thing.tall));
    long = min(long, 0.75 * sqrt(height * height + thing.thin * thing.thin) / max(abs(way.z), 1e-6));
  }
  if (thing.narrow > 0) { long = min(long, 0.5 * sqrt(dot(place, place) + thing.narrow * thing.narrow)); }
  // Each step meets the billows once, and none of the greatest should fall between two.
  if (thing.thin == 0) { long = min(long, 0.05); }
  return long;
}

// The light and the loss of all that lies along a piece of a line of sight.
fn meets(thing: Thing, way: vec3f, near: f32, far: f32) -> vec4f {
  let middle = (near + far) / 2;
  let away = select(middle, most_lies(thing, way, near, far), thing.thin > 0);
  let place = thing.eye + away * way;
  let out = 0.5 * log(max(dot(place.xy, place.xy), 1e-10));
  // Some chips know no angle for the very middle.
  let round = atan2(place.y, place.x + 1e-9) / TURN;
  var long = (far - near);
  if (thing.thin > 0) { long = min(long, 2 * thing.thin / max(abs(way.z), 1e-6)); }
  var wound = Pattern();
  if (thing.crossing > 0) { wound = along_arms(thing, place, out, round, away, long); }
  var even = Pattern();
  if (thing.even > 0) {
    let tiles = EVEN / thing.even;
    even = billowing(place * tiles + thing.start, 1 / tiles, away, long);
  }
  var sheared = Pattern();
  if (thing.even > 0 && thing.thin > 0) { sheared = round_the_middle(thing, place, out, round, away, long); }
  var sum = vec4f();
  for (var one = thing.first; one < thing.last; one += 1) {
    let matter = matters[one];
    var much: f32;
    if (matter.sort == 1) {
      let heights = (thing.eye.z + vec2f(near, far) * way.z) / matter.radius;
      much = across_plane(matter, heights) * (far - near) / matter.radius;
      much *= cover(matter, dot(place.xy, place.xy) / (matter.radius * matter.radius));
      if (matter.arms > 0) {
        let steps = out - matter.crossing;
        much *= arm_light(matter.arms, matter.gap, round - matter.ahead + matter.winding * steps, steps);
      }
    } else {
      let within = thing.eye + middle * way;
      much = fullness(matter, dot(within, within) / (matter.radius * matter.radius)) * (far - near) / matter.radius;
    }
    if (much <= 0) { continue; }
    if (matter.brightest > 0) {
      much *= too_faint(matter, away / matter.radius);
    } else if (matter.sort == 1) {
      much *= clear_of_eye(away / (matter.high * matter.radius));
    }
    // The more it is torn, the more its thick places outweigh the thin ones. The last term keeps the sum of all as it is.
    if (matter.torn > 0) {
      var by = even;
      if (matter.sort == 1 && matter.high < STIRRED) { by = sheared; }
      if (matter.arms > 0) { by = wound; }
      much *= exp(matter.torn * dot(matter.pattern, by.each) - 0.5 * matter.torn * matter.torn * by.stray);
    }
    sum += much * vec4f(matter.glow, matter.thick);
  }
  return sum;
}

// How far away most of what a piece meets in a disc lies: the mean over all of it there.
fn most_lies(thing: Thing, way: vec3f, near: f32, far: f32) -> f32 {
  let heights = thing.eye.z + vec2f(near, far) * way.z;
  let rise = heights.y - heights.x;
  if (abs(rise) < 0.02 * thing.thin) { return (near + far) / 2; }
  let roots = sqrt(heights * heights + thing.thin * thing.thin);
  let share = heights / roots;
  let mean = thing.thin * thing.thin * (1 / roots.x - 1 / roots.y) / (share.y - share.x);
  return near + clamp((mean - heights.x) / rise, 0, 1) * (far - near);
}

// How close together the matter of a disc lies between two heights, against all of it.
fn across_plane(matter: Matter, heights: vec2f) -> f32 {
  let square = matter.high * matter.high;
  let rise = heights.y - heights.x;
  if (abs(rise) < 0.02 * matter.high) {
    let height = (heights.x + heights.y) / 2;
    let both = height * height + square;
    return square / (2 * HALFWAY_UP * both * sqrt(both));
  }
  // What lies between the two is worked out exactly, however thin the disc is for such a step.
  let below = clamp(heights / sqrt(heights * heights + square), vec2f(-HALFWAY_UP), vec2f(HALFWAY_UP));
  return (below.y - below.x) / (2 * HALFWAY_UP * rise);
}

fn cover(matter: Matter, square: f32) -> f32 {
  if (square < matter.hole * matter.hole || square > 1) { return 0; }
  // A disc gets lower toward its hole, but its height is told once for all of it. Where it is higher than its hole is wide,
  // that would be a deep well with upright walls. So such a disc thins out toward its hole.
  let wide = 1.5 * matter.high;
  var begins = 1.0;
  if (matter.hole > 0 && matter.hole < wide) { begins = smoothstep(matter.hole, wide, sqrt(square)); }
  if (matter.core == 0) { return begins * matter.all; }
  let fall = matter.core * matter.core;
  let near = (1 + fall) / (square + fall);
  return begins * matter.all * (near * near - 1);
}

fn fullness(matter: Matter, square: f32) -> f32 {
  if (square > 1) { return 0; }
  if (matter.core == 0) { return matter.all; }
  // Its very middle is a little softer than the rule, which would have no end there. One that thins out evenly has a core
  // many times as wide as itself, and is softened by no more than one whose core is as wide as it is.
  let soft = 0.05 * min(matter.core, 1);
  let out = min(sqrt(square + soft * soft), 1);
  let whole = out + matter.core;
  let share = out * (1 + matter.core) / whole;
  return matter.all * (1 - share * share) / (out * whole * whole * whole);
}

// The share that shows of the gas and dust of a disc, `away` heights of the disc from the eye. What lies all round an eye
// within a disc would be a fog over the whole sky, and it would light up and go out whenever an arm came by.
fn clear_of_eye(away: f32) -> f32 {
  return 1 - exp(-away * away / (CLEAR * CLEAR));
}
const CLEAR = 2.5;

fn too_faint(matter: Matter, away: f32) -> f32 {
  let needed = max(1.45 * away * away / matter.brightest, 1e-30);
  // Logarithms hold what the power itself would have no room for.
  let starts = clamp(matter.fades * log2(needed), min(matter.ends, 0), max(matter.ends, 0));
  let last = exp2(matter.ends);
  return (last - exp2(starts)) / (last - 1);
}

struct Pattern {
  // How much each of the four patterns of the billows holds more than on the whole there.
  each: vec4f,
  // How far they stray from that, squared.
  stray: f32,
}

// The billows along the arms are drawn out along them to twice their width. They go round in whole tiles, and are the larger
// the further out they are.
fn along_arms(thing: Thing, place: vec3f, out: f32, round: f32, away: f32, long: f32) -> Pattern {
  let on = round - thing.ahead;
  let steps = out - log(thing.crossing);
  let across = ACROSS * (on + thing.winding * steps);
  let along = ALONG * (on - steps / (TURN * TURN * thing.winding));
  let flat = FLAT / exp(out);
  return billowing(vec3f(across, along, flat * place.z) + thing.start, 1 / flat, away, long);
}

// The billows of a thin disc without arms. What lies further in goes round faster, so every rag is drawn out into a long streak that
// trails a little. They go round in whole tiles, and are the larger the further out they are, so none is seen twice.
fn round_the_middle(thing: Thing, place: vec3f, out: f32, round: f32, away: f32, long: f32) -> Pattern {
  let across = STREAKS * out + round;
  let flat = FLAT / exp(out);
  return billowing(vec3f(across, 2 * round, flat * place.z + 0.31 * out) + thing.start, 1 / flat, away, long);
}
// A disc that is thicker than this for its radius is stirred up, and its gas lies in clumps.
const STIRRED = 0.05;
// So many streaks lie behind each other on the way out to a distance e times as great.
const STREAKS = 1.5;

// The billows at a place in their cube, which is laid out so large there. `long` is how far a line of sight goes through the
// matter.
fn billowing(at: vec3f, tile: f32, away: f32, long: f32) -> Pattern {
  // How many pixels of the cube one pixel of the picture covers, and how many billows lie behind each other.
  let covered = log2(max(away * PIXELS * eye.perspective / min(eye.pixels.x, eye.pixels.y) / tile * SIDE, 1e-6)) + SHARPER;
  let deep = long / tile * 8;
  var pattern = Pattern(vec4f(), 0);
  var scale = 1.0;
  for (var one = 0; one < 3; one += 1) {
    let level = covered + log2(scale);
    if (level > LAST) { break; }
    let weight = WEIGHTS[one] / sqrt(1 + deep * scale) * smoothstep(LAST, LAST - 1.5, level);
    pattern.each += weight * (textureSampleLevel(billows, again, at * scale + 0.37 * f32(one), max(level, 0)) - MEANS);
    pattern.stray += weight * weight * strays(level);
    scale *= FINER;
  }
  return pattern;
}

// A pixel of the glow is so many pixels of the picture wide.
const PIXELS = 2.0;
// So many times the cube of billows is laid along the radius of gas without arms. That is a ball or a thick disc. A line of
// sight goes through all of it, and small billows behind each other would come to an even fuzz. So these are great.
const EVEN = 0.8;
const ACROSS = 2.0;
const ALONG = 3.0;
const FLAT = 1.2;
// The cube has so many pixels each way, and has been halved so many times.
override SIDE: f32;
override LAST: f32;
// The billows are read three times, and each time so many times finer.
const FINER = 5.0;
// A little finer than what one pixel can show whole, which looks crisper.
const SHARPER = -0.7;
const WEIGHTS = array<f32, 3>(0.42, 0.5, 0.34);
// What the four patterns come to on the whole, and how far they stray from that, squared. In a halved cube they stray less.
const MEANS = vec4f(0.635, 0.626, 0.5, 0.5);

fn strays(level: f32) -> f32 {
  return 0.0165 / (1 + exp2(1.5 * (level - LAST + 2.15)));
}
