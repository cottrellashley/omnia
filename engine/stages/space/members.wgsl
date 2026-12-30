// Lays out the members of the cells that a picture shows, and says where each is seen and how bright it is. The rule is
// that of `contract/members.ts`, and a test holds the two against each other. The lights of a catalogue go in as one more
// swarm. Each of them stands in a list, and follows from no rule.

struct Swarm {
  // 0 is a ball, 1 a disc, 2 a web and 3 a catalogue.
  sort: u32,
  seed: u32,
  // How many candidates there are, and how the light falls off from the brightest: by this power.
  count: f32,
  falls: f32,
  // In a web this holds the dated progress into the web instead.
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
  // The four spare components hold optical depth and height for each of the two dust layers.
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
  // 1 for crowds that melt away, 2 for other soft glows and 0 for points and galaxies.
  soft: u32,
  // How many reaches of the core the radius of the greatest takes, seen from as far as the radius of the spread.
  reaches: f32,
  // Where the middle of the catalogue lies that the members make way for: from the eye, to the right, up and toward it.
  // Whatever gives as much light as `least` there makes way, by so large a share.
  middle: vec3f,
  least: f32,
  makes_way: f32,
  // Seconds since the catalogue epoch. In a stellar swarm, the contrast of the dust lanes instead.
  since: f32,
  dust_scale: f32,
  dust_core: f32,
}

// The members of a band go round together. All places here are along its own axes, in shares of the radius of the spread.
struct Band {
  // Where the eye stands: in whole steps of a grid, and what is left over.
  eye_steps: vec3i,
  // How far the arms are ahead of the band, in rounds.
  arms_ahead: f32,
  eye_rest: vec3f,
  lanes: f32,
  right: vec3f,
  lanes_ahead: f32,
  up: vec3f,
  winding: f32,
  toward: vec3f,
  crossing: f32,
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

// A light of a catalogue, in shares of how far away the furthest of them stood.
struct Listed {
  place: vec3f,
  // Its light, as a share of that of the brightest.
  gives: f32,
  // How far it goes in a second.
  way: vec3f,
  colour: u32,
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
@group(0) @binding(7) var<storage, read> listed: array<Listed>;

const TOGETHER = 64;
const THROWS = 16;
const TURN = 6.283185307179586;
// Places are counted in whole steps of this grid, so that the way from the eye to a near one is exact.
const GRID = 536870912.0;
const HIDDEN = Point(vec2f(), 0, 0, 0, 0, 0);
override THINNEST: f32;
override FULL: f32;
override NEAREST: f32;

// Each bit stands for one of the 64 members. The two words start at zero for each workgroup.
var<workgroup> visible: array<atomic<u32>, 2>;

@compute @workgroup_size(TOGETHER)
fn lay_out(@builtin(workgroup_id) group: vec3u, @builtin(local_invocation_index) one: u32) {
  let eighth = eighths[group.x];
  let point = seen(cells[eighth / 8], (eighth % 8) * TOGETHER + one);
  let word = one / 32;
  let bit = 1u << (one % 32);
  if (point.light > 0) { atomicOr(&visible[word], bit); }
  workgroupBarrier();
  // Count only earlier members so that each keeps its place regardless of the order of writes.
  let low = atomicLoad(&visible[0]);
  let high = atomicLoad(&visible[1]);
  if (point.light > 0) {
    let before = select(countOneBits(low & (bit - 1)), countOneBits(low) + countOneBits(high & (bit - 1)), word == 1);
    points[group.x * TOGETHER + before] = point;
  }
  if (one == TOGETHER - 1) { seen_in[group.x] = countOneBits(low) + countOneBits(high); }
}

fn seen(cell: Cell, at: u32) -> Point {
  let swarm = swarms[cell.swarm];
  let band = bands[cell.band];
  if (swarm.sort == 3) { return seen_of_listed(swarm, band, u32(cell.first) + at); }
  let throws = THROWS * (at + 1);
  let rank = cell.first + f32(at) * cell.strip + floor(thrown(cell.seed, throws + 3) * cell.strip);
  if (rank >= swarm.count) { return HIDDEN; }
  // A member that gives no light yet needs no place, even in a gathering web. Its draw depends only on the seed and index.
  let has_come = saturate((swarm.share * 1.01 - thrown(cell.seed, throws + 5)) * 100);
  if (has_come == 0) { return HIDDEN; }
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
  let way = way_to(place, band);
  let away = -dot(way, band.toward);
  if (away <= 0) { return HIDDEN; }
  let on = shown_at(way, away, band);
  if (any(abs(on) > vec2f(1.1))) { return HIDDEN; }

  // A swarm without a focus has none that is held back.
  let nearest = NEAREST * swarm.focus;
  var light = gives / max(nearest * nearest, dot(way, way));
  var in_arms = 1.0;
  if (swarm.arms > 0) { in_arms = arms(swarm, place, band.arms_ahead); }
  light *= in_arms;
  if (swarm.makes_way > 0) { light *= 1 - swarm.makes_way * is_listed(swarm, band, way, gives * in_arms); }
  let off = (away - swarm.focus) * swarm.blurs;
  light *= exp(-off * off);
  // Each comes at a share of its own, and grows bright over the next hundredth of all. That goes slowly at first, because
  // a tenth of a bright star looks nearly as bright as all of it.
  light *= has_come * has_come * has_come * has_come;
  // What is fainter than this belongs to the glow, and nothing comes at once.
  light *= smoothstep(1, FULL, light / swarm.faintest);
  if (light <= 0) { return HIDDEN; }
  var shade = thrown(cell.seed, throws + 4);
  if (swarm.sort == 2) {
    let shines = shines_in_web(thrown(cell.seed, throws + 6));
    light *= shines.x * min(1, (1 - dot(place, place)) / RIM) * mix(LIT_LEAST, LIT_MOST, full);
    shade = mix(shines.y, shines.z, shade);
  }
  let colour = colour_at(swarm, shade);
  var point = Point(on, depth_at(away * swarm.radius), 0, 0, 0, 0);
  if (swarm.wide > 0) {
    let narrower = pow(below, swarm.narrows);
    point.radius = swarm.wide * narrower / (eye.perspective * away);
    // A crowd that has come near is no longer a point of light. What it stands for is seen in its place.
    if (swarm.soft == 1) { light *= 1 / (1 + pow(point.radius / MELTS, 4)); }
    let reaches = swarm.reaches * narrower / away;
    // Light that is shared out over so much that nobody would see it is left out.
    light *= smoothstep(THINNEST, 2 * THINNEST, light / (1 + reaches * reaches / 4));
    if (light <= 0) { return HIDDEN; }
  }
  var reaches_eye = colour * light * swarm.strength;
  // Count membership from intrinsic light first. Absorbed light cannot return as unresolved glow.
  if (swarm.dust_scale > 0) {
    reaches_eye *= through_dust(swarm, band, place * swarm.dust_scale, way * swarm.dust_scale);
  }
  point.light = light_packed(reaches_eye);
  if (swarm.soft != 0) { point.own = SOFT; } else if (swarm.wide > 0) {
    let up = axis(thrown(cell.seed, throws + 8), thrown(cell.seed, throws + 9));
    let seen_up = vec3f(dot(up, band.right), dot(up, band.up), dot(up, band.toward));
    point.lean = both_packed(vec2f(atan2(seen_up.y, seen_up.x + 1e-9) / TURN + 0.5, abs(seen_up.z)));
    // One of its bits says whether it is seen from above, as `discs.ts` tells.
    point.own = insertBits(seed_in(cell.seed, throws + 10), u32(seen_up.z > 0), 20, 1);
  }
  return point;
}

// The fraction of a column between the star and the eye, evaluated separately in each layer.
// Use the median of the column for its radial density, arm and distance to the eye. Both heights
// are clamped to the support of the same vertical law as across_plane in glow.wgsl.
fn dust_column(swarm: Swarm, band: Band, star: vec3f, back: vec3f, distance_to_eye: f32,
               segment: vec2f, layer: vec2f, armed: bool) -> f32 {
  let height = layer.y;
  let z = (star.z + segment * back.z) / height;
  if (min(z.x, z.y) >= 10 || max(z.x, z.y) <= -10) { return 0; }
  let within = clamp(z, vec2f(-10), vec2f(10));
  let fractions = within / sqrt(1 + within * within);
  let half = 0.5 * (fractions.x + fractions.y);
  var along = 0.5 * (segment.x + segment.y);
  var column = (segment.y - segment.x) / height * pow(max(1 - half * half, 0), 1.5);
  if (abs(z.y - z.x) > 0.02) {
    along = clamp((height * half / sqrt(1 - half * half) - star.z) / back.z, segment.x, segment.y);
    column = (fractions.y - fractions.x) / back.z;
  }
  let place = star.xy + along * back.xy;
  let r2 = dot(place, place);
  let c2 = swarm.dust_core * swarm.dust_core;
  var density = 1.0;
  if (c2 > 0) {
    let radial = (1 + c2) / (r2 + c2);
    density = max(radial * radial - 1, 0);
  }
  if (armed) {
    let steps = log(max(length(place), 1e-6) / band.crossing);
    let round = atan2(place.y, place.x + 1e-9) / TURN - band.lanes_ahead + band.winding * steps;
    density *= arm_light(band.lanes, swarm.since, round, steps);
  }
  let away = (distance_to_eye - along) / (2.5 * height);
  return density * column * layer.x * (1 - exp(-away * away)) / (2 * 0.99503719);
}

// Clip the finite ray to the radial support. A star in front of a lane keeps all its light.
fn through_dust(swarm: Swarm, band: Band, star: vec3f, way: vec3f) -> vec3f {
  let distance = length(way);
  if (distance <= 0) { return vec3f(1); }
  let back = -way / distance;
  let across = dot(back.xy, back.xy);
  var segment = vec2f(0, distance);
  if (across > 1e-12) {
    let middle = -dot(star.xy, back.xy) / across;
    let nearest = star.xy + middle * back.xy;
    let span = sqrt(max(1 - dot(nearest, nearest), 0) / across);
    segment = clamp(middle + vec2f(-span, span), vec2f(0), vec2f(distance));
  } else if (dot(star.xy, star.xy) >= 1) { return vec3f(1); }
  if (segment.y <= segment.x) { return vec3f(1); }
  let broad = vec2f(swarm.colours[0].w, swarm.colours[1].w);
  var depth = dust_column(swarm, band, star, back, distance, segment, broad, false);
  if (band.lanes > 0) {
    let lanes = vec2f(swarm.colours[2].w, swarm.colours[3].w);
    depth += dust_column(swarm, band, star, back, distance, segment, lanes, true);
  }
  return exp(-depth * vec3f(0.76, 1, 1.26));
}

// The way from the eye to a place, along the axes of the band. Whole numbers are taken from each other without a loss, and
// no compiler may put this in another order.
fn way_to(place: vec3f, band: Band) -> vec3f {
  return vec3f(vec3i(place * GRID) - band.eye_steps) / GRID - band.eye_rest;
}

// Where in the picture that is, from its middle to its edges.
fn shown_at(way: vec3f, away: f32, band: Band) -> vec2f {
  return vec2f(dot(way, band.right), dot(way, band.up)) / (eye.perspective * away) / eye.reach;
}

// How deep the picture holds what is so many widths away.
fn depth_at(widths: f32) -> f32 {
  let deep = (eye.deep.x + eye.deep.y * (1 / eye.perspective - widths)) / (eye.perspective * widths);
  return max(deep, FURTHEST);
}

// Whether a catalogue has what a member stands for: 1 where the member looks brighter from the middle of that than the
// faintest that is listed, and 0 where it looks fainter. In between it goes over, so that none of them goes at once.
fn is_listed(swarm: Swarm, band: Band, way: vec3f, gives: f32) -> f32 {
  let from_middle = vec3f(dot(way, band.right), dot(way, band.up), dot(way, band.toward)) - swarm.middle;
  return smoothstep(0.7, 1.4, gives / (swarm.least * dot(from_middle, from_middle)));
}

// A light of a catalogue. It goes straight on from where it was found.
fn seen_of_listed(swarm: Swarm, band: Band, one: u32) -> Point {
  if (one >= u32(swarm.count)) { return HIDDEN; }
  let own = listed[one];
  let way = way_to(own.place + own.way * swarm.since, band);
  let away = -dot(way, band.toward);
  if (away <= 0) { return HIDDEN; }
  let on = shown_at(way, away, band);
  if (any(abs(on) > vec2f(1.1))) { return HIDDEN; }
  var light = swarm.brightest * own.gives / dot(way, way);
  light *= smoothstep(1, FULL, light / swarm.faintest);
  if (light <= 0) { return HIDDEN; }
  let colour = light_unpacked(own.colour);
  return Point(on, depth_at(away * swarm.radius), light_packed(colour * light * swarm.strength), 0, 0, 0);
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
  let round = atan2(place.y, place.x + 1e-9) / TURN - ahead + swarm.winding * steps;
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

// From 0 to 1: how much has come together where something in a web has come to lie.
var<private> full = 0.0;

// Half of the light of a crowd is left where its radius is so large a share of the width of the picture.
const MELTS = 1 / 130.0;
const FURTHEST_GONE = 0.65;
const RIM = 0.8;
const LIT_LEAST = 0.15;
const LIT_MOST = 0.65;
const IN_SHEETS = 0.3;
const IN_THREADS = 0.42;
const IN_KNOTS = 0.2;

// Where something comes to lie in a web, as `contract/webs.ts` says.
fn gathered(swarm: Swarm, start: vec3f, where_to: f32, behind: f32) -> vec3f {
  let shift = f32(AGAIN) * vec3f(thrown(swarm.seed, 0), thrown(swarm.seed, 1), thrown(swarm.seed, 2));
  return start + swarm.voids * (1 - 0.55 * behind * behind) * way_into(start / swarm.voids, shift, where_to, swarm.core);
}

fn way_into(place: vec3f, shift: vec3f, where_to: f32, progress: f32) -> vec3f {
  let bend = bend_at(place);
  let at = place + bend + shift;
  // The five nearest empty places, from the nearest on.
  var near = array<Empty, 5>();
  for (var one = 0; one < 5; one += 1) { near[one].square = 1e9; }
  let cube = vec3i(floor(at));
  for (var x = -1; x <= 1; x += 1) {
    for (var y = -1; y <= 1; y += 1) {
      for (var z = -1; z <= 1; z += 1) {
        var one = empty_in(cube + vec3i(x, y, z), at);
        for (var among = 0; among < 5; among += 1) {
          if (one.square < near[among].square) {
            let further = near[among];
            near[among] = one;
            one = further;
          }
        }
      }
    }
  }
  full = full_of(near[0].left);
  if (where_to >= IN_SHEETS + IN_THREADS + IN_KNOTS) { return vec3f(); }
  let a = near[1].way - near[0].way;
  let b = near[2].way - near[0].way;
  let c = near[3].way - near[0].way;
  let far = (vec3f(near[1].square, near[2].square, near[3].square) - near[0].square) / 2;
  let flat_to = cross(a, b);
  // Into the first of these that it can: a sheet is 0, a thread 1 and a knot 2.
  let wanted = select(select(2u, 1u, where_to < IN_SHEETS + IN_THREADS), 0u, where_to < IN_SHEETS);
  for (var turn = 0u; turn < 3; turn += 1) {
    let into = select((wanted + turn) % 3, 2 - turn, wanted == 2);
    var way: vec3f;
    switch into {
      case 0: { way = a * (far.x / dot(a, a)); }
      case 1: { way = (far.x * cross(b, flat_to) + far.y * cross(flat_to, a)) / dot(flat_to, flat_to); }
      default: { way = (far.x * cross(b, c) + far.y * cross(c, a) + far.z * flat_to) / dot(flat_to, c); }
    }
    // Where one more of them is as near before its end, it would go on past the place where they meet.
    let first = near[0].square - 2 * dot(way, near[0].way);
    var goes_past = false;
    for (var other = into + 2; other < 5; other += 1) {
      goes_past = goes_past || near[other].square - 2 * dot(way, near[other].way) < first;
    }
    if (goes_past) { continue; }
    var straight = way;
    for (var step = 0; step < 3; step += 1) { straight = way + bend - bend_at(place + straight); }
    if (dot(straight, straight) > FURTHEST_GONE * FURTHEST_GONE) { continue; }
    var sum = 0.0;
    for (var one = 0u; one < into + 2; one += 1) { sum += near[one].left; }
    full = full_of(sum / f32(into + 2));
    if (progress == 1) { return straight; }
    // Project the accepted displacement as in falling(). Never seek a different destination on the way there.
    let sheet = a * (dot(straight, a) / max(dot(a, a), 1e-12));
    let thread = flat_to * (dot(straight, flat_to) / max(dot(flat_to, flat_to), 1e-12));
    let left = 1 - progress;
    let square = left * left;
    return (1 - square) * straight + ((square - square * square * left) * sheet + (square - left) * thread);
  }
  return vec3f();
}

// Which share of its light something in a web gives, and between which two of the colours it lies.
fn shines_in_web(where_to: f32) -> vec3f {
  if (where_to < IN_SHEETS) { return vec3f(0.1, 0.7, 1); }
  if (where_to < IN_SHEETS + IN_THREADS) { return vec3f(0.6, 0.5, 1); }
  if (where_to < IN_SHEETS + IN_THREADS + IN_KNOTS) { return vec3f(1, 0, 0.3); }
  return vec3f(0.05, 0.8, 1);
}
