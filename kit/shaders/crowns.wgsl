// Paints the pictures of the crowns of plants. It runs once for each: for the trees of towns before the first of them is
// drawn, and for all others once one of those comes near. Every plant is then a copy of one of them, so ten thousand trees
// cost little more than their pixels.
//
// A crown is a rough ball of clumps, and each clump is many leaves. `leaves.wgsl` says where each of them is. The eye sees a
// crown from the one angle that it has close to the ground. A crown looks alike from every side, so the same picture serves
// from further away too.
//
// `leaf` in `trees.wgsl` reads what is laid down here.

struct Painted {
  @builtin(position) at: vec4f,
  @location(0) @interpolate(flat) faces: vec2f,
  @location(1) @interpolate(flat) toward: f32,
  // How light it is beside the other leaves, how much of the sky it sees, and which share of the leaves falls before it.
  @location(2) @interpolate(flat) skin: vec3f,
}

// The pieces of the limbs of each crown come before its leaves.
const OF_LIMBS = BRANCHES * PIECES;

// Which crown it is stands in how many leaves come before it.
@vertex
fn paint(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> Painted {
  let crown = which / (OF_LIMBS + CLUMPS * LEAVES);
  let own = which % (OF_LIMBS + CLUMPS * LEAVES);
  let form = form_of(crown);
  let side = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1;
  if own < OF_LIMBS { return limb(strip_of(crown, own / PIECES, form), own % PIECES, side); }

  var painted: Painted;
  if !is_leaf(own - OF_LIMBS, form) { return painted; }
  let leaf = leaf_of(crown, own - OF_LIMBS, form);
  let seen = as_seen(leaf.place);
  painted.at = vec4f((seen.xy + corner_of(leaf, side)) / REACHES, 0.5 + 0.4 * seen.z / REACHES, 1);
  painted.faces = as_seen(normalize(leaf.faces)).xy;
  painted.toward = seen.z;
  painted.skin = vec3f(leaf.light, leaf.open, leaf.falls);
  return painted;
}

// How far a corner of a leaf lies from its middle, to the right and up in the picture.
fn corner_of(leaf: Leaf, side: vec2f) -> vec2f {
  let long = vec2f(cos(leaf.turned), sin(leaf.turned));
  return side.x * LEAF.x * long + side.y * LEAF.y * vec2f(-long.y, long.x);
}

@fragment
fn lay(painted: Painted) -> Laid {
  let toward = painted.toward / REACHES * 0.5 + 0.5;
  // The last number belongs to the wood, which comes after the leaves.
  return Laid(vec4f(painted.faces * 0.5 + 0.5, toward, 1), vec4f(painted.skin * vec3f(0.5, 1, 1), 0));
}

struct Laid {
  // Which way it faces to the right and up, as the eye sees it, how far it lies toward the eye, and that it is there.
  @location(0) leaves: vec4f,
  // How light it is, how much of the sky it sees, and how late it falls. Then how much of the pixel bare wood covers, once all
  // leaves are gone.
  @location(1) skins: vec4f,
}

// The picture of a crown reaches so far to every side of its middle. The ground stage has the same number.
const REACHES = 1.15;

// The same for all crowns whose leaves do not lie in clumps. `sprays.wgsl` says where those are. A leaf has a true direction
// there, so its square lies aslant, and it is cut out as it is close by.
struct Sprayed {
  @builtin(position) at: vec4f,
  @location(0) faces: vec2f,
  @location(1) toward: f32,
  @location(2) @interpolate(flat) skin: vec3f,
  // Where on its leaf it is. On a stalk that is how far under its foot, and how far across.
  @location(3) on_leaf: vec2f,
  // The outline of the leaf, or this for a stalk.
  @location(4) @interpolate(flat) outline: u32,
}

const NO_LEAF = 255u;

// The pieces of its stalks come before its leaves.
@vertex
fn paint_spray(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> Sprayed {
  let crown = which / (OF_LIMBS + CLUMPS * LEAVES);
  let own = which % (OF_LIMBS + CLUMPS * LEAVES);
  let growth = growth_in(crown);
  let of_stalks = stalks_of(growth) * PIECES;
  let side = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1;
  let long = long_of(growth.tall);
  var painted: Sprayed;
  if own < of_stalks {
    let stalk = stalk_of(crown, own / PIECES, growth);
    let strip = seen_stalk(stalk.strip);
    let place = beside_stalk(strip, stalk.is_round, own % PIECES, side);
    let ahead = normalize(heads(strip, (f32(own % PIECES) + 0.5 + 0.5 * side.x) / f32(PIECES)).xy + vec2f(0.0001, 0));
    painted.at = vec4f(place.x / REACHES, place.y / (REACHES * long), 0.5 + 0.4 * place.z / (REACHES * long), 1);
    painted.faces = 0.95 * side.y * vec2f(-ahead.y, ahead.x);
    painted.toward = place.z / long;
    painted.skin = vec3f(0, 0.8, 1);
    painted.on_leaf = vec2f(place.w, side.y);
    painted.outline = NO_LEAF;
    return painted;
  }
  let leaf = leaf_on_spray(crown, own - of_stalks, growth);
  if !leaf.is_there { return painted; }
  let points = as_seen(leaf.points);
  let faces = to_the_eye(as_seen(leaf.faces));
  let aside = cross(faces, points);
  // No leaf is thinner here than a pixel, or a blade of grass would come out as a line of dots.
  let wide = max(leaf.half.y, 0.6 * 2 * REACHES * max(long, 1) / 256);
  let place = as_seen(leaf.place) + side.x * leaf.half.x * points + side.y * wide * aside;
  painted.at = vec4f(place.x / REACHES, place.y / (REACHES * long), 0.5 + 0.4 * place.z / (REACHES * long), 1);
  painted.faces = lit_way(faces, growth).xy;
  painted.toward = place.z / long;
  painted.skin = vec3f(leaf.light, leaf.open, 1);
  painted.on_leaf = side;
  painted.outline = growth.outline;
  return painted;
}

@fragment
fn lay_spray(painted: Sprayed) -> Laid {
  if painted.outline == NO_LEAF {
    if is_past_foot(painted.on_leaf.x, painted.on_leaf.y) { discard; }
  } else if outline_of(painted.outline, painted.on_leaf).inside < 0 {
    discard;
  }
  let toward = painted.toward / REACHES * 0.5 + 0.5;
  return Laid(vec4f(painted.faces * 0.5 + 0.5, toward, 1), vec4f(painted.skin * vec3f(0.5, 1, 1), 0));
}

// A piece of a limb, which leads from the stem to the middle of one of the clumps.
fn limb(strip: Strip, piece: u32, side: vec2f) -> Painted {
  let share = (f32(piece) + 0.5 + 0.5 * side.x) / f32(PIECES);
  let place = beside(strip, share, side.y * mix(strip.wide.x, strip.wide.y, share));
  var painted: Painted;
  painted.at = vec4f(place.xy / REACHES, 0.5 + 0.4 * place.z / REACHES, 1);
  painted.faces = vec2f(0.3 * side.y, 0);
  painted.toward = place.z;
  // So dark no leaf is, and `trees.wgsl` knows bark by it. It never falls.
  painted.skin = vec3f(0, 0.35, 1);
  return painted;
}

// All the wood of a crown, for the time when it has no leaves. It has a number of each pixel to itself, so the leaves lie
// beside it in the same picture. It is painted anew into each of the smaller copies, with fewer twigs in each. A line is
// nowhere thinner than a pixel, so a bare tree is a net of fine lines from any distance, as somebody draws it.
struct Bare {
  @builtin(position) at: vec4f,
  // How far beside the middle of its line this is, and half as wide as that is, in pixels.
  @location(0) across: vec2f,
}

// So many pixels each side of the copy has.
override PIXELS: f32 = 256;

@vertex
fn wood(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> Bare {
  let crown = which / WOOD;
  let strip = strip_of(crown, which % WOOD, form_of(crown));
  let share = f32(corner >> 1) / f32(PIECES);
  let pixel = 2 * REACHES / PIXELS;
  let wide = max(mix(strip.wide.x, strip.wide.y, share) / pixel, 0.7);
  let across = (2 * f32(corner & 1) - 1) * (wide + 1);
  return Bare(vec4f(beside(strip, share, across * pixel).xy / REACHES, 0.5, 1), vec2f(across, wide));
}

@fragment
fn lay_wood(bare: Bare) -> OnSkins {
  return OnSkins(vec4f(0, 0, 0, saturate(bare.across.y + 0.5 - abs(bare.across.x))));
}

struct OnSkins {
  @location(0) skins: vec4f,
}

// A place on a strip as the eye sees it, after so much of its way and so far to its left.
fn beside(strip: Strip, share: f32, aside: f32) -> vec3f {
  let ahead = normalize(as_seen(heads(strip, share)).xy + vec2f(0.0001, 0));
  return as_seen(along(strip, share)) + vec3f(aside * vec2f(-ahead.y, ahead.x), 0);
}

@group(0) @binding(0) var larger: texture_2d_array<f32>;
@group(0) @binding(1) var smaller: texture_storage_2d_array<rgba8unorm, write>;

// Half as large: each pixel is the middle of the four that it stands for. All numbers of a leaf are counted times how much of
// a pixel leaves cover, so what is empty has no say.
@compute @workgroup_size(8, 8)
fn halve(@builtin(global_invocation_id) pixel: vec3u) {
  if any(2 * pixel.xy >= textureDimensions(larger)) { return; }
  var sum = vec4f(0);
  for (var corner = 0u; corner < 4; corner += 1) {
    sum += textureLoad(larger, 2 * pixel.xy + (vec2u(corner, corner >> 1) & vec2u(1)), pixel.z, 0);
  }
  textureStore(smaller, pixel.xy, pixel.z, sum / 4);
}

// The leaves that show from outside, for whoever draws them one by one. There is room for so many of each crown.
@group(0) @binding(1) var<storage, read_write> shown: array<vec4u>;

override SHOWN: u32;

// The crown that is painted now. They are painted one after the other.
@group(0) @binding(2) var<uniform> crown_now: u32;

// How far behind the foremost leaf another one may lie, and still be kept. One sees past the edges of a leaf close by.
const BEHIND = 0.055;

// A crown is gone through leaf by leaf, by one worker alone. So the list comes out the same on every machine.
@compute @workgroup_size(1)
fn keep() {
  let crown = crown_now;
  let growth = growth_in(crown);
  if growth.lies != LIE_IN_CLUMPS {
    keep_spray(crown, growth);
    return;
  }
  let form = form_of(crown);
  var many = 0u;
  for (var which = 0u; which < CLUMPS * LEAVES && many < SHOWN; which += 1) {
    if !is_leaf(which, form) { continue; }
    let leaf = leaf_of(crown, which, form);
    let seen = as_seen(leaf.place);
    var shows = false;
    for (var next = 0u; next < 5 && !shows; next += 1) {
      let side = vec2f(vec2u(next, next >> 1) & vec2u(1)) * 2 - 1;
      let place = (seen.xy + select(vec2f(0), 0.8 * corner_of(leaf, side), next < 4)) / REACHES;
      // Past the edge of the picture nothing is painted, and each chip would read something else there.
      if any(abs(place) >= vec2f(1)) { continue; }
      let pixel = (vec2f(place.x, -place.y) * 0.5 + 0.5) * vec2f(textureDimensions(larger));
      let front = textureLoad(larger, vec2i(pixel), crown, 0);
      shows = front.a > 0 && seen.z > (front.z * 2 - 1) * REACHES - BEHIND;
    }
    if shows {
      shown[crown * SHOWN + many] = told(leaf, seen, strewn(vec3u(crown, which, 31)).xy);
      many += 1;
    }
  }
  for (; many < SHOWN; many += 1) { shown[crown * SHOWN + many] = vec4u(0); }
}

// The leaves of any other crown are few enough to be kept, all of them.
fn keep_spray(crown: u32, growth: Growth) {
  var many = 0u;
  for (var which = 0u; which < growth.stalks * growth.leaves && many < SHOWN; which += 1) {
    let leaf = leaf_on_spray(crown, which, growth);
    if !leaf.is_there { continue; }
    shown[crown * SHOWN + many] = told_leaf(leaf, growth);
    many += 1;
  }
  for (; many < SHOWN; many += 1) { shown[crown * SHOWN + many] = vec4u(0); }
}

// A leaf in 16 bytes. The stage that draws them reads it.
fn told(leaf: Leaf, seen: vec3f, dice: vec2f) -> vec4u {
  let place = in_steps(seen);
  let faces = vec3u(round(normalize(as_seen(leaf.faces)) * 511 + 512));
  let skin = vec2u(round(saturate(vec2f(leaf.light / 2, leaf.open)) * 255));
  let own = vec3u(vec3f(dice, min(leaf.falls, 0.999)) * 256);
  return vec4u(
    place.x | (place.y << 16),
    place.z | (skin.x << 16) | (skin.y << 24),
    faces.x | (faces.y << 10) | (faces.z << 20),
    // It is never 0, and so tells a leaf from an empty place.
    1 | (u32(leaf.turned * 20) << 1) | (own.x << 8) | (own.y << 16) | (own.z << 24),
  );
}

// All the wood of every crown, for whoever draws it piece by piece. `leaves.wgsl` reads it.
@group(0) @binding(0) var<storage, read_write> grown: array<ToldStrip>;

@compute @workgroup_size(64)
fn grow(@builtin(global_invocation_id) at: vec3u) {
  let crown = crown_now;
  let which = at.x + crown * WOOD;
  if at.x >= WOOD || which >= arrayLength(&grown) { return; }
  let growth = growth_in(crown);
  if growth.lies == LIE_IN_CLUMPS {
    grown[which] = told_strip(strip_of(crown, at.x, form_of(crown)));
  } else if at.x < stalks_of(growth) {
    grown[which] = told_stalk(stalk_of(crown, at.x, growth), growth);
  }
}
