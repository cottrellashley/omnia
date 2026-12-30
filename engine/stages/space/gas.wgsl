// The gas of a web: threads that run from knot to knot, with a thin veil round them. Each line of sight is followed through
// the part of the web that shows, in steps shorter than an empty place is wide. What a step meets of the nearest thread is
// worked out as a whole, however thin that is for such a step.

// All its lengths are counted in empty places.
struct Gas {
  // The three ways of the picture, along the axes of the web.
  right: vec3f,
  radius: f32,
  up: vec3f,
  // How far from the middle of a thread half of e has gone out of its light.
  thick: f32,
  toward: vec3f,
  // How far before the eye that lies which shows in its full light, and by how much less the rest shows for each step
  // before or behind it.
  away: f32,
  eye: vec3f,
  blurs: f32,
  // Where in the grid the middle of the web lies.
  shift: vec3f,
  // How much more the thick places of a thread hold than the thin ones.
  torn: f32,
  // The light of a thread, and that of a knot.
  threads: vec3f,
  // One empty place takes so many widths of the view.
  width: f32,
  knots: vec3f,
  gathering: f32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> gases: array<Gas>;
@group(0) @binding(2) var threads: texture_3d<f32>;
@group(0) @binding(3) var knots: texture_3d<f32>;
@group(0) @binding(4) var billows: texture_3d<f32>;
@group(0) @binding(5) var again: sampler;
@group(0) @binding(6) var depths: texture_depth_2d;
@group(0) @binding(7) var<uniform> parts: Parts;

struct Drawn {
  @builtin(position) place: vec4f,
  @location(0) @interpolate(flat) one: u32,
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32, @builtin(instance_index) one: u32) -> Drawn {
  return Drawn(vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, 0, 1), one);
}

// So far before and behind the middle of the picture a web is followed, in what it blurs over, and in so many steps. These
// stay where they are as a picture comes nearer to its middle, and the first and the last are cut where nothing more shows.
const SEEN = 1.8;
const STEPS = 20.0;
// A pixel of the glow is so many pixels of the picture wide.
const PIXELS = 2.0;
// A web has no edge: over the last part of the square of its radius it fades away, as `contract/webs.ts` says.
const RIM = 0.8;

@fragment
fn followed(seen: Drawn) -> @location(0) vec4f {
  let gas = gases[seen.one];
  let spot = floor(seen.place.xy) * parts.block + parts.spot;
  let at = ((spot + 0.5) / (eye.pixels / 2) * 2 - 1) * vec2f(1, -1);
  let across = at * eye.reach * eye.perspective;
  let slant = 1 / sqrt(1 + dot(across, across));
  let way = slant * (across.x * gas.right + across.y * gas.up - gas.toward);
  let middle = -dot(gas.eye, way);
  let root = middle * middle - dot(gas.eye, gas.eye) + gas.radius * gas.radius;
  if (root <= 0) { return vec4f(0, 0, 0, 1); }
  let near = max(middle - sqrt(root), 0);
  var far = middle + sqrt(root);
  // Nothing shows through a surface.
  let surface = nothing_behind(vec2u(spot), depths, eye);
  if (surface > 0) { far = min(far, (1 / eye.perspective - toward_at(surface, eye)) / (slant * gas.width)); }

  let first = (gas.away - SEEN / gas.blurs) / slant;
  let stride = 2 * SEEN / (gas.blurs * STEPS * slant);
  let pixel = PIXELS * eye.perspective / min(eye.pixels.x, eye.pixels.y);
  var light = vec3f();
  var start = max(first, near);
  var here = in_grid(gas, start, way);
  for (var step = 1.0; step <= STEPS; step += 1) {
    let end = min(first + step * stride, far);
    if (end <= start) { continue; }
    let there = in_grid(gas, end, way);
    let halfway = (start + end) / 2;
    let off = (halfway * slant - gas.away) * gas.blurs;
    let out = gas.eye + halfway * way;
    let shows = exp(-off * off) * min(1, max(0, 1 - dot(out, out) / (gas.radius * gas.radius)) / RIM);
    light += shows * met(gas, (here + there) / 2, there - here, halfway * slant * pixel);
    start = end;
    here = there;
  }
  // A pixel far from the middle covers less of the sky.
  return vec4f(light * slant * slant * slant, 1);
}

fn in_grid(gas: Gas, away: f32, way: vec3f) -> vec3f {
  let place = gas.eye + away * way;
  return place + bend_at(place) + gas.shift;
}

// The light of what a step meets that goes through `place`. No thread is drawn thinner than half a pixel, or it would come
// and go as it moves.
fn met(gas: Gas, place: vec3f, step: vec3f, pixel: f32) -> vec3f {
  let at = place / f32(AGAIN);
  let thread = textureSampleLevel(threads, again, at, 0);
  let knot = textureSampleLevel(knots, again, at, 0);
  let pattern = textureSampleLevel(billows, again, 5.6 * at, 0);
  let long = length(step);
  let way = thread.xyz / 2;
  let on = dot(way, step) / long;
  let beside = max(dot(way, way) - on * on, 0);
  let own = gas.thick * (0.6 + 0.8 * knot.z);
  let square = own * own + 0.25 * pixel * pixel;
  // How much of a thread that has a bell curve across it such a line goes through.
  let whole = 1 / sqrt(2 * square);
  let through = part_below((0.5 * long - on) * whole) + part_below((0.5 * long + on) * whole);
  let core = 1.2533 * own * own / sqrt(square) * through * exp(-beside / (2 * square));
  let veil = VEIL.x * long * exp(-dot(way, way) / (2 * VEIL.y * VEIL.y * gas.thick * gas.thick));
  let rough = exp(gas.torn * (pattern.x - MEAN));
  let warm = saturate(1.6 * knot.x + pattern.z - 0.5);
  let strands = (core + veil) * thread.w * mix(gas.threads, gas.knots, warm);
  let sheets = SHEET * long * knot.y * gas.threads;
  let lights = KNOT * long * knot.x * gas.knots;
  if (gas.gathering == 1) { return (strands + sheets) * rough + lights; }
  // The broad component gives way to sheets, then fine strands and knots. A thread covers more area when it is wide.
  let left = 1 - gas.gathering;
  let remaining = left * left;
  let spread = 1 + 3 * remaining * left;
  let veil_light = (0.011 + 0.012 * pattern.y) * long * gas.threads;
  let thin = (1 - remaining) / spread;
  let broad = (1 - remaining * remaining * left) * (1 + 5 * left);
  return (thin * strands + broad * sheets) * rough + gas.gathering * lights
    + remaining * veil_light * (0.25 + 0.75 * rough);
}

// Against the middle of a thread: how bright the veil round it is and how many times wider, a knot, and a sheet.
const VEIL = vec2f(0.08, 3);
const KNOT = 0.1;
const SHEET = 0.012;
// What the first of the patterns of the billows comes to on the whole.
const MEAN = 0.635;

// Which share of a bell curve lies between its middle and here, from -1 to 1. A step may be a hundred times as long as a
// thread is thick, and Apple's chips have no answer for so large a number.
fn part_below(at: f32) -> f32 {
  return tanh(clamp(1.2 * at, -10, 10));
}
