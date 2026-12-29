// Where the leaves and the branches of a crown are, by rule. `crowns.wgsl` paints them all into one picture, for the trees
// that are seen from further off. Close by the ground stage draws the very same leaves one by one, so nothing moves on the
// way in.
//
// All lengths here are counted in half the width of a crown, from its middle: to the right, ahead and up.

// So many clumps a crown has, and so many leaves each of them.
const CLUMPS = 112u;
const LEAVES = 240u;
// So many limbs lead from the stem into the crown, and show where the leaves are thin. Each other clump has a branch that
// leaves one of them. So many twigs grow out of each branch, and so many shoots out of each twig.
const BRANCHES = 14u;
const TWIGS = 6u;
const SHOOTS = 3u;
// All the wood of a crown, the greatest first: the limbs, the other branches, one twig in every clump, the next in every
// clump, and so on. So the first of them alone are a whole tree that has fewer twigs.
const WOOD = CLUMPS * (1 + TWIGS * (1 + SHOOTS));
// A strip bends, so it is drawn in so many straight pieces, one after the other.
const PIECES = 4u;
// Half as long and half as wide as a leaf is.
const LEAF = vec2f(0.021, 0.013);
// The next of the crowns run to a point, as firs do. After them come those that are flat above, as acacias are.
const ROUND_ONES = 10u;
const FLAT_FROM = 12u;
// A flat crown is 0.4 times as high as it is wide. So whatever lies ahead takes up more of its picture, and what lies up less.
const FLAT = vec2f(1.313, 0.525);

struct Form {
  // How far the crown reaches along each axis: to the right, ahead and up.
  wide: vec3f,
  // Its outline has a few lobes: how many, and where the first of them is.
  lobes: vec2f,
  // Whether it runs to a point, or is flat above.
  is_pointed: bool,
  is_flat: bool,
}

fn form_of(crown: u32) -> Form {
  let dice = strewn(vec3u(crown, 1, 1));
  let more = strewn(vec3u(crown, 1, 2));
  let is_flat = crown >= FLAT_FROM;
  let is_pointed = crown >= ROUND_ONES && !is_flat;
  let wide = mix(vec2f(0.82), vec2f(1.14), dice.xy);
  let high = select(0.92, 1.0, is_pointed);
  return Form(vec3f(wide, high), vec2f(2 + floor(3 * more.x), 6.2831853 * more.y), is_pointed, is_flat);
}

struct Clump {
  middle: vec3f,
  size: f32,
  light: f32,
  // How early in autumn its leaves fall, from 0 to 1.
  early: f32,
}

fn clump_of(crown: u32, clump: u32, form: Form) -> Clump {
  let dice = strewn(vec3u(crown, clump, 21));
  let more = strewn(vec3u(crown, clump, 22));
  var way = around(dice.xy);
  if form.is_pointed {
    // From the top down it gets wider.
    let down = sqrt(dice.z);
    let turn = 6.2831853 * more.x;
    let far = 0.62 * down * mix(0.55, 1.0, more.y);
    return Clump(vec3f(far * cos(turn), far * sin(turn), 1.0 - 1.75 * down), mix(0.07, 0.17, down), more.z, 0);
  }
  if form.is_flat {
    // Each limb carries a flat pad of clumps, and one sees between the pads.
    let pad = clump % BRANCHES;
    let own = strewn(vec3u(crown, pad, 23));
    let far = 0.74 * sqrt((f32(pad) + 0.5) / f32(BRANCHES)) * mix(0.88, 1.1, own.x);
    let turn = 2.3999632 * f32(pad) + form.lobes.y;
    let beside = select(0.21 * sqrt(dice.x), 0.0, clump < BRANCHES) * vec2f(cos(6.2831853 * dice.y), sin(6.2831853 * dice.y));
    let up = 0.72 - 0.75 * far * far + 0.45 * (own.y - 0.5) + 0.16 * (dice.z - 0.5);
    let flat = far * vec2f(cos(turn), sin(turn)) + beside;
    return Clump(vec3f(flat.x, FLAT.x * flat.y, FLAT.y * up), mix(0.075, 0.125, more.x), more.y, more.z);
  }
  // There is little under a crown, and much on top.
  way.z = abs(way.z) * 1.15 - 0.45;
  let lobe = 1 + 0.2 * sin(form.lobes.x * atan2(way.y, way.x) + form.lobes.y);
  let far = mix(0.4, 0.86, dice.z) * lobe;
  return Clump(way * far * form.wide, mix(0.11, 0.25, more.x) * (1.15 - 0.35 * far), more.y, more.z);
}

struct Leaf {
  place: vec3f,
  // Which way it looks. Its length is not 1.
  faces: vec3f,
  // Which way it is long, as an angle in the picture.
  turned: f32,
  // How light it is beside the other leaves, and how much of the sky it sees.
  light: f32,
  open: f32,
  // Which share of the leaves of its crown falls before it does. Those of one clump fall at about the same time.
  falls: f32,
}

// One of the leaves of a crown. The first LEAVES of them are in the first clump, and so on.
fn leaf_of(crown: u32, which: u32, form: Form) -> Leaf {
  let grown = clump_of(crown, which / LEAVES, form);
  let own = which + BRANCHES;
  let dice = strewn(vec3u(crown, own, 11));
  let more = strewn(vec3u(crown, own, 12));
  let last = strewn(vec3u(crown, own, 13));
  let out_of_clump = around(dice.xy);
  // Most leaves of a clump lie on its outer side.
  let own_place = out_of_clump * sqrt(mix(0.25, 1.12, dice.z));
  let place = grown.middle + own_place * grown.size * vec3f(1.15, 1.15, select(0.75, 0.42, form.is_flat));
  let from_middle = place / form.wide;
  // Over a flat crown there is nothing but the sky.
  let deep = select(length(from_middle), 1.0, form.is_flat);
  // A leaf looks out of its clump and out of the crown, a little up, and each a little its own way.
  let up = vec3f(0, 0, select(0.12, 0.5, form.is_flat));
  let faces = 0.42 * out_of_clump + 0.38 * place / max(length(place), 0.001) + 0.4 * (2 * more - 1) + up;
  let open = clamp((deep - 0.3) / 0.62, 0, 1) * clamp(0.62 + 0.38 * own_place.z, 0.2, 1);
  let light = mix(0.74, 1.22, grown.light) * mix(0.66, 1.34, last.y);
  return Leaf(place, faces, last.x * 6.2831853, light, open, mix(1 - grown.early, last.z, 0.45));
}

// A piece of the wood of a crown: a strip that bends, and gets thinner.
struct Strip {
  starts: vec3f,
  // It heads for this place first, and comes to its end from there.
  bends: vec3f,
  ends: vec3f,
  // Half as wide as it is where it starts and where it ends.
  wide: vec2f,
}

// Where a strip is after so much of its way, from 0 to 1.
fn along(strip: Strip, share: f32) -> vec3f {
  return mix(mix(strip.starts, strip.bends, share), mix(strip.bends, strip.ends, share), share);
}

// Which way it goes there. The length of that is not 1.
fn heads(strip: Strip, share: f32) -> vec3f {
  return mix(strip.bends - strip.starts, strip.ends - strip.bends, share);
}

fn strip_of(crown: u32, which: u32, form: Form) -> Strip {
  if which < CLUMPS { return branch_to(crown, which, form); }
  let twig = which - CLUMPS;
  if twig < CLUMPS * TWIGS { return twig_of(crown, twig, form); }
  return shoot_of(crown, twig - CLUMPS * TWIGS, form);
}

// The branch that ends in the middle of a clump.
fn branch_to(crown: u32, clump: u32, form: Form) -> Strip {
  let ends = clump_of(crown, clump, form).middle;
  if clump < BRANCHES { return limb_to(ends, form); }
  // It leaves the limb that comes nearest, a little before the place where that is so.
  var parent = limb_to(ends, form);
  var leaves_at = 0.0;
  var nearest = 1000.0;
  for (var limb = 0u; limb < BRANCHES; limb += 1) {
    let other = limb_to(clump_of(crown, limb, form).middle, form);
    let way = other.ends - other.starts;
    let share = saturate(dot(ends - other.starts, way) / dot(way, way));
    let far = distance(ends, along(other, share));
    if far < nearest {
      nearest = far;
      leaves_at = clamp(share - 0.6 * far, 0.12, 0.95);
      parent = other;
    }
  }
  let starts = along(parent, leaves_at);
  return Strip(starts, turns(starts, heads(parent, leaves_at), ends), ends, vec2f(0.0105, 0.0038));
}

// A limb leaves the stem the higher, the higher it leads. It goes up first, and then out.
fn limb_to(ends: vec3f, form: Form) -> Strip {
  if form.is_flat {
    // All limbs of a flat crown spread from one place far under it.
    let foot = vec3f(0, 0, -0.9 * FLAT.y);
    return Strip(foot, mix(foot, ends, vec3f(0.42, 0.42, 0.7)), ends, vec2f(0.024, 0.009));
  }
  let starts = vec3f(0, 0, mix(-0.95, -0.3, saturate(0.75 * ends.z + 0.4)));
  let bends = mix(starts, ends, vec3f(0.36, 0.36, 0.58));
  return Strip(starts, bends, ends, vec2f(0.027, 0.0085));
}

// Each twig ends where one of the leaves is.
fn twig_of(crown: u32, which: u32, form: Form) -> Strip {
  let clump = which % CLUMPS;
  let branch = branch_to(crown, clump, form);
  let ends = leaf_of(crown, clump * LEAVES + (which / CLUMPS) * (LEAVES / TWIGS), form).place;
  let leaves_at = mix(0.45, 1.0, strewn(vec3u(crown, which, 41)).x);
  let starts = along(branch, leaves_at);
  return Strip(starts, turns(starts, heads(branch, leaves_at), ends), ends, vec2f(0.0036, 0.0016));
}

// A shoot leaves its twig to one side.
fn shoot_of(crown: u32, which: u32, form: Form) -> Strip {
  let twig = twig_of(crown, which % (CLUMPS * TWIGS), form);
  let dice = strewn(vec3u(crown, which, 42));
  let leaves_at = (f32(which / (CLUMPS * TWIGS)) + 0.4 + 0.6 * dice.z) / f32(SHOOTS);
  let starts = along(twig, leaves_at);
  let ahead = heads(twig, leaves_at);
  let long = 0.42 * length(twig.ends - twig.starts) * (1.15 - 0.5 * leaves_at);
  let ends = starts + long * normalize(normalize(ahead) + 0.85 * around(dice.xy));
  return Strip(starts, turns(starts, ahead, ends), ends, vec2f(0.0018, 0.0009));
}

// Where a strip heads first that leaves another one: half along that, and half toward its own end.
fn turns(starts: vec3f, ahead: vec3f, ends: vec3f) -> vec3f {
  let way = ends - starts;
  return starts + 0.25 * way + 0.25 * length(way) * normalize(ahead);
}

// A strip as the eye sees it, in 24 bytes: its three places, and then how wide it is.
struct ToldStrip {
  places: array<u32, 5>,
  wide: u32,
}

fn told_strip(strip: Strip) -> ToldStrip {
  let starts = in_steps(as_seen(strip.starts));
  let bends = in_steps(as_seen(strip.bends));
  let ends = in_steps(as_seen(strip.ends));
  return ToldStrip(
    array<u32, 5>(
      starts.x | (starts.y << 16),
      starts.z | (bends.x << 16),
      bends.y | (bends.z << 16),
      ends.x | (ends.y << 16),
      ends.z,
    ),
    pack2x16float(strip.wide),
  );
}

fn strip_told(told: ToldStrip) -> Strip {
  let places = told.places;
  return Strip(
    from_steps(vec3u(places[0], places[0] >> 16, places[1])),
    from_steps(vec3u(places[1] >> 16, places[2], places[2] >> 16)),
    from_steps(vec3u(places[3], places[3] >> 16, places[4])),
    unpack2x16float(told.wide),
  );
}

// A place in steps of 16 bits for each of its numbers, from -2 to 2.
fn in_steps(place: vec3f) -> vec3u {
  return vec3u(vec3i(round(clamp(place, vec3f(-1.99), vec3f(1.99)) * 16384))) & vec3u(0xffff);
}

fn from_steps(steps: vec3u) -> vec3f {
  return vec3f(vec3i(steps << vec3u(16)) >> vec3u(16)) / 16384;
}

// From right, ahead and up to right, up in the picture, and toward the eye, which looks down at 45 degrees.
fn as_seen(way: vec3f) -> vec3f {
  return vec3f(way.x, 0.70710678 * (way.y + way.z), 0.70710678 * (way.z - way.y));
}

// A way in space by chance, no way more often than another.
fn around(dice: vec2f) -> vec3f {
  let up = 2 * dice.x - 1;
  let turn = 6.2831853 * dice.y;
  let flat = sqrt(1 - up * up);
  return vec3f(flat * cos(turn), flat * sin(turn), up);
}

// Three shares from 0 to 1 for each point of a grid, which have nothing to do with those of its neighbours.
fn strewn(cell: vec3u) -> vec3f {
  var mixed = cell * 1664525u + 1013904223u;
  mixed.x += mixed.y * mixed.z;
  mixed.y += mixed.z * mixed.x;
  mixed.z += mixed.x * mixed.y;
  mixed ^= mixed >> vec3u(16);
  mixed.x += mixed.y * mixed.z;
  mixed.y += mixed.z * mixed.x;
  mixed.z += mixed.x * mixed.y;
  return vec3f(mixed >> vec3u(8)) / 16777216;
}
