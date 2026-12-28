// Lays out the members of the cells that a picture shows, and says where each is seen and how bright it is. The rule is
// that of `contract/members.ts`, and a test holds the two against each other.

struct Swarm {
  // 0 is a ball, 1 a disc and 2 a web.
  sort: u32,
  seed: u32,
  // How many candidates there are, and how the light falls off from the brightest: by this power.
  count: f32,
  falls: f32,
  core: f32,
  hole: f32,
  high: f32,
  voids: f32,
  // The light of the brightest, seen from as far as the radius of the spread.
  brightest: f32,
  // The share of all members that is there.
  share: f32,
  // Of the arms: how many, how much further round they are for each step outward, and how much is missing between them.
  arms: f32,
  winding: f32,
  gap: f32,
  // The distance at which an arm crosses longitude 0.
  crossing: f32,
  strength: f32,
  // The radius of the greatest, or 0 where none has a size. It falls off like the light, by a power of its own.
  wide: f32,
  // From the coolest to the hottest, in even steps of 1 / kelvin.
  colours: array<vec4f, 4>,
  narrows: f32,
  // The least light that a member needs to be seen.
  faintest: f32,
  // How far from the eye those lie that show in their full light, and by how much less the others show for each step
  // further off or nearer. That is 0 where all of them show.
  focus: f32,
  blurs: f32,
  // The radius of the spread, in widths of the view.
  radius: f32,
  // How many are about as great as the greatest.
  greatest: f32,
  // 1 where each is drawn as a soft glow, 2 where that is a wisp of gas, and 0 where those that have a size are galaxies.
  soft: u32,
  // How many reaches of the core the radius of the greatest takes, seen from as far as the radius of the spread.
  reaches: f32,
}

// The members of a band go round together. All places here are along its own axes, in shares of the radius of the spread.
struct Band {
  // Where the eye stands: in whole steps of a grid, and what is left over.
  eye_steps: vec3i,
  // How far the arms are ahead of the band, in rounds.
  arms_ahead: f32,
  eye_rest: vec3f,
  right: vec3f,
  up: vec3f,
  toward: vec3f,
}

struct Cell {
  low: vec3f,
  seed: u32,
  size: vec3f,
  band: u32,
  // The rank at which its level starts, and how many ranks each of its members has to itself.
  first: f32,
  strip: f32,
  swarm: u32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> swarms: array<Swarm>;
@group(0) @binding(2) var<storage, read> bands: array<Band>;
@group(0) @binding(3) var<storage, read> cells: array<Cell>;
// Which 64 members of which cell are laid out: the cell, times 8, and which eighth of it.
@group(0) @binding(4) var<storage, read> eighths: array<u32>;
// Those of each eighth that are seen stand first among its 64, in their order.
@group(0) @binding(5) var<storage, read_write> points: array<Point>;
@group(0) @binding(6) var<storage, read_write> seen_in: array<u32>;

const TOGETHER = 64;
const THROWS = 16;
const TURN = 6.283185307179586;
// Places are counted in whole steps of this grid, so that the way from the eye to a near one is exact.
const GRID = 536870912.0;
const HIDDEN = Point(vec2f(), 0, 0, 0, 0, 0);
override THINNEST: f32;
override FULL_OF_STAR: f32;
override FULL_IN_WEB: f32;
override NEAREST: f32;

var<workgroup> laid_out: array<Point, TOGETHER>;

@compute @workgroup_size(TOGETHER)
fn lay_out(@builtin(workgroup_id) group: vec3u, @builtin(local_invocation_index) one: u32) {
  let eighth = eighths[group.x];
  laid_out[one] = seen(cells[eighth / 8], (eighth % 8) * TOGETHER + one);
  workgroupBarrier();
  let is_seen = laid_out[one].light > 0;
  var before = 0u;
  for (var other = 0u; other < one; other += 1) { before += u32(laid_out[other].light > 0); }
  if (is_seen) { points[group.x * TOGETHER + before] = laid_out[one]; }
  if (one == TOGETHER - 1) { seen_in[group.x] = before + u32(is_seen); }
}

fn seen(cell: Cell, at: u32) -> Point {
  let swarm = swarms[cell.swarm];
  let band = bands[cell.band];
  let throws = THROWS * (at + 1);
  let rank = cell.first + f32(at) * cell.strip + floor(thrown(cell.seed, throws + 3) * cell.strip);
  if (rank >= swarm.count) { return HIDDEN; }
  // How many times the greatest come before it.
  let below = 1 + rank / swarm.greatest;
  let gives = swarm.brightest * pow(below, swarm.falls);

  let numbers = cell.low + cell.size * vec3f(
    thrown(cell.seed, throws), thrown(cell.seed, throws + 1), thrown(cell.seed, throws + 2));
  var place = place_in(swarm, numbers);
  if (swarm.sort == 2) {
    // To find out where it is gathered takes long, and most of them could not be seen wherever that is.
    if (is_out_of_reach(swarm, band, place, gives)) { return HIDDEN; }
    place = gathered(swarm, place, thrown(cell.seed, throws + 6), thrown(cell.seed, throws + 7));
    if (dot(place, place) > 1) { return HIDDEN; }
  }
  // Whole numbers are taken from each other without a loss, and no compiler may put this in another order.
  let way = vec3f(vec3i(place * GRID) - band.eye_steps) / GRID - band.eye_rest;
  let away = -dot(way, band.toward);
  if (away <= 0) { return HIDDEN; }
  let on = vec2f(dot(way, band.right), dot(way, band.up)) / (eye.perspective * away) / eye.reach;
  if (any(abs(on) > vec2f(1.1))) { return HIDDEN; }

  // A swarm without a focus has none that is held back.
  let nearest = NEAREST * swarm.focus;
  var light = gives / max(nearest * nearest, dot(way, way));
  if (swarm.arms > 0) { light *= arms(swarm, place, band.arms_ahead); }
  let off = (away - swarm.focus) * swarm.blurs;
  light *= exp(-off * off);
  // Each comes at a share of its own, and grows bright over the next hundredth of all.
  light *= saturate((swarm.share * 1.01 - thrown(cell.seed, throws + 5)) * 100);
  // What is fainter than this belongs to the glow. A web has none, and nearly all in it are as bright as each other.
  light *= smoothstep(1, select(FULL_OF_STAR, FULL_IN_WEB, swarm.sort == 2), light / swarm.faintest);
  if (light <= 0) { return HIDDEN; }
  var shade = thrown(cell.seed, throws + 4);
  if (swarm.sort == 2) {
    let shines = shines_in_web(thrown(cell.seed, throws + 6));
    light *= shines.x * min(1, (1 - dot(place, place)) / RIM) * (LEAST_FULL + (1 - LEAST_FULL) * full * full);
    shade = mix(shines.y, shines.z, shade);
  }
  let colour = colour_at(swarm, shade);
  let widths = away * swarm.radius;
  let deep = (eye.deep.x + eye.deep.y * (1 / eye.perspective - widths)) / (eye.perspective * widths);
  var point = Point(on, max(deep, FURTHEST), 0, 0, 0, 0);
  if (swarm.wide > 0) {
    let narrower = pow(below, swarm.narrows);
    point.radius = swarm.wide * narrower / (eye.perspective * away);
    let reaches = swarm.reaches * narrower / away;
    // Light that is shared out over so much that nobody would see it is left out.
    light *= smoothstep(THINNEST, 2 * THINNEST, light / (1 + reaches * reaches / 4));
    if (light <= 0) { return HIDDEN; }
  }
  point.light = light_packed(colour * light * swarm.strength);
  if (swarm.soft > 0) {
    point.own = SOFT;
    // A wisp in a thread lies along that. Seen from its end, it is round.
    let seen_along = f32(swarm.soft - 1) * vec2f(dot(along, band.right), dot(along, band.up));
    let longer = 1 + (LONGER - 1) * min(1, length(seen_along));
    let turn = select(0, atan2(seen_along.y, seen_along.x) / TURN + 0.5, longer > 1);
    point.lean = both_packed(vec2f(turn, longer / LONGER));
  } else if (swarm.wide > 0) {
    let up = axis(thrown(cell.seed, throws + 8), thrown(cell.seed, throws + 9));
    let seen_up = vec3f(dot(up, band.right), dot(up, band.up), dot(up, band.toward));
    point.lean = both_packed(vec2f(atan2(seen_up.y, seen_up.x) / TURN + 0.5, abs(seen_up.z)));
    point.own = seed_in(cell.seed, throws + 10);
  }
  return point;
}

// Two numbers from 0 to 1 in 16 bits each, the first in the lower ones.
fn both_packed(both: vec2f) -> u32 {
  let whole = vec2u(clamp(both, vec2f(0), vec2f(1)) * 65535 + 0.5);
  return whole.x | (whole.y << 16);
}

// Whether something in a web cannot be seen by whoever stands at the eye, wherever it is gathered from this place.
fn is_out_of_reach(swarm: Swarm, band: Band, start: vec3f, gives: f32) -> bool {
  let strays = FURTHEST_GONE * swarm.voids;
  let way = start - vec3f(band.eye_steps) / GRID - band.eye_rest;
  let away = -dot(way, band.toward);
  let slant = eye.perspective * 1.1 * eye.reach;
  let aside = abs(vec2f(dot(way, band.right), dot(way, band.up))) - slant * away;
  if (any(aside > strays * sqrt(1 + slant * slant)) || away < -strays) { return true; }
  let nearest = max(length(way) - strays, NEAREST * swarm.focus);
  let off = max(abs(away - swarm.focus) - strays, 0) * swarm.blurs;
  return gives * exp(-off * off) < swarm.faintest * nearest * nearest;
}

// A direction, every one as likely as any other.
fn axis(high: f32, round: f32) -> vec3f {
  let up = 2 * high - 1;
  return vec3f(sqrt(1 - up * up) * round_by(round), up);
}

fn colour_at(swarm: Swarm, share: f32) -> vec3f {
  let step = share * 3;
  let below = min(u32(step), 2);
  return mix(swarm.colours[below].rgb, swarm.colours[below + 1].rgb, step - f32(below));
}

// How bright the light of the arms makes a place in a disc.
fn arms(swarm: Swarm, place: vec3f, ahead: f32) -> f32 {
  let steps = log(max(length(place.xy), 1e-6) / swarm.crossing);
  let round = atan2(place.y, place.x) / TURN - ahead + swarm.winding * steps;
  return arm_light(swarm.arms, swarm.gap, round, steps);
}

// The place that three numbers from 0 to 1 lead to, as `contract/laws.ts` says.
fn place_in(swarm: Swarm, numbers: vec3f) -> vec3f {
  let across = 2 * numbers.z - 1;
  switch swarm.sort {
    case 0: {
      var out = pow(numbers.x, 1 / 3.0);
      if (swarm.core > 0) {
        let v = sqrt(numbers.x / (1 + sqrt(1 - numbers.x)));
        out = swarm.core * v / (1 + swarm.core - v);
      }
      return vec3f(out * sqrt(1 - across * across) * round_by(numbers.y), out * across);
    }
    case 1: {
      let inner = swarm.hole * swarm.hole;
      var square = inner + numbers.x * (1 - inner);
      if (swarm.core > 0) {
        let fall = swarm.core * swarm.core;
        let first = inner * ((1 + fall) * (1 + fall) / (inner + fall) - fall);
        let share = first + numbers.x * (1 - first);
        let both = 1 + 2 * fall - share;
        square = 2 * share * fall / (both + sqrt(max(0, both * both - 4 * fall * fall * share)));
      }
      let up = across * HALFWAY_UP;
      return vec3f(sqrt(square) * round_by(numbers.y), swarm.high * up / sqrt(1 - up * up));
    }
    default: { return 2 * numbers - 1; }
  }
}

const HALFWAY_UP = 0.9950371902099893;

// A way that is turned by a share of a whole round. A chip gives the sine and the cosine of its own to only four digits, and
// each kind of chip others. So they are worked out here to seven, and every chip puts each star in the same place.
fn round_by(share: f32) -> vec2f {
  let quarter = round(4 * share);
  let off = (4 * share - quarter) * TURN / 4;
  let square = off * off;
  let along = 1 + square * (-1 / 2.0 + square * (1 / 24.0 + square * (-1 / 720.0 + square / 40320)));
  let aside = off * (1 + square * (-1 / 6.0 + square * (1 / 120.0 + square * (-1 / 5040.0 + square / 362880))));
  switch u32(quarter) % 4 {
    case 0: { return vec2f(along, aside); }
    case 1: { return vec2f(-aside, along); }
    case 2: { return vec2f(-along, -aside); }
    default: { return vec2f(aside, -along); }
  }
}

// Which way the thread goes that something in a web has come into. It is no way at all for whatever lies elsewhere.
var<private> along = vec3f();
// From 0 to 1: how much has come together where something in a web has come to lie.
var<private> full = 0.0;

const LARGER = 0.7;
const BENT = 0.22;
const FURTHEST_GONE = 0.65;
const RIM = 0.4;
const LEAST_FULL = 0.08;
const IN_SHEETS = 0.3;
const IN_THREADS = 0.42;
const IN_KNOTS = 0.2;

// Where something comes to lie in a web, as `contract/webs.ts` says.
fn gathered(swarm: Swarm, start: vec3f, where_to: f32, behind: f32) -> vec3f {
  return start + swarm.voids * (1 - 0.55 * behind * behind) * way_into(swarm.seed, bent(start / swarm.voids), where_to);
}

fn bent(place: vec3f) -> vec3f {
  let one = place.yzx;
  let other = place.zxy;
  return place + BENT * (sin(1.1 * one + 0.7 * other) + 0.6 * sin(2.3 * other - 1.7 * one));
}

fn way_into(seed: u32, place: vec3f, where_to: f32) -> vec3f {
  // The ways to the middles of the four nearest empty places, with the square of each, and how much each has let together.
  var near = array<vec4f, 4>(vec4f(1e9), vec4f(1e9), vec4f(1e9), vec4f(1e9));
  var left = vec4f();
  let cube = floor(place);
  for (var x = -1; x <= 1; x += 1) {
    for (var y = -1; y <= 1; y += 1) {
      for (var z = -1; z <= 1; z += 1) {
        let at = vec3i(cube) + vec3i(x, y, z);
        let own = seed_in(seed_in(seed_in(seed, bitcast<u32>(at.x)), bitcast<u32>(at.y)), bitcast<u32>(at.z));
        let way = vec3f(at) - place + vec3f(thrown(own, 0), thrown(own, 1), thrown(own, 2));
        var one = vec4f(way, dot(way, way) - LARGER * thrown(own, 3));
        var let_go = thrown(own, 4);
        for (var place_among = 0; place_among < 4; place_among += 1) {
          if (one.w < near[place_among].w) {
            let further = near[place_among];
            near[place_among] = one;
            one = further;
            let other = left[place_among];
            left[place_among] = let_go;
            let_go = other;
          }
        }
      }
    }
  }
  full = full_of(left.x);
  if (where_to >= IN_SHEETS + IN_THREADS + IN_KNOTS) { return vec3f(); }
  let a = near[1].xyz - near[0].xyz;
  let b = near[2].xyz - near[0].xyz;
  let c = near[3].xyz - near[0].xyz;
  let far = (vec3f(near[1].w, near[2].w, near[3].w) - near[0].w) / 2;
  let flat_to = cross(a, b);
  if (where_to >= IN_SHEETS + IN_THREADS) {
    let knot = (far.x * cross(b, c) + far.y * cross(c, a) + far.z * flat_to) / dot(flat_to, c);
    if (is_near(knot)) {
      full = full_of((left.x + left.y + left.z + left.w) / 4);
      return knot;
    }
  }
  if (where_to >= IN_SHEETS) {
    let thread = (far.x * cross(b, flat_to) + far.y * cross(flat_to, a)) / dot(flat_to, flat_to);
    if (is_near(thread)) {
      full = full_of((left.x + left.y + left.z) / 3);
      along = normalize(flat_to);
      return thread;
    }
    if (where_to >= IN_SHEETS + IN_THREADS) { return vec3f(); }
  }
  let sheet = a * (far.x / dot(a, a));
  if (!is_near(sheet)) { return vec3f(); }
  full = full_of((left.x + left.y) / 2);
  return sheet;
}

fn full_of(mean: f32) -> f32 {
  return saturate((mean - 0.2) / 0.6);
}

fn is_near(way: vec3f) -> bool {
  return dot(way, way) <= FURTHEST_GONE * FURTHEST_GONE;
}

// Which share of its light something in a web gives, and between which two of the colours it lies.
fn shines_in_web(where_to: f32) -> vec3f {
  if (where_to < IN_SHEETS) { return vec3f(0.1, 0.7, 1); }
  if (where_to < IN_SHEETS + IN_THREADS) { return vec3f(0.6, 0.5, 1); }
  if (where_to < IN_SHEETS + IN_THREADS + IN_KNOTS) { return vec3f(1, 0, 0.3); }
  return vec3f(0.05, 0.8, 1);
}

// As `contract/seeds.ts` says.
fn seed_in(seed: u32, part: u32) -> u32 {
  var bits = seed + (part + 1) * 0x9e3779b9u;
  bits = (bits ^ (bits >> 16)) * 0x21f0aaadu;
  bits = (bits ^ (bits >> 15)) * 0x735a2d97u;
  return bits ^ (bits >> 15);
}

fn thrown(seed: u32, at: u32) -> f32 {
  return f32(seed_in(seed, at) >> 8) / 16777216.0;
}
