// The leaves and the branches of the trees that are close, each by itself. They lie where the picture of the crown has
// them, so a crown only gets sharper on the way in.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> close_ones: array<CloseTree>;
// The leaves of each crown that show from outside. `crowns.wgsl` has laid them down.
@group(0) @binding(2) var<storage, read> shown: array<vec4u>;

// The kit names these for the light of the lamps. How much of it falls on a tree has been read before, so nothing is bound
// to them.
@group(0) @binding(3) var cover_lamps: texture_2d<f32>;
@group(0) @binding(4) var cover_between: sampler;
@group(0) @binding(5) var cover_colours: texture_2d<f32>;
@group(0) @binding(6) var cover_rest: texture_2d<f32>;

// There is room for so many leaves of each crown.
override SHOWN: u32;

struct Seen {
  @builtin(position) at: vec4f,
  // From the stalk to the tip, and across, each from -1 to 1.
  @location(0) on_leaf: vec2f,
  @location(1) @interpolate(flat) faces: vec3f,
  @location(2) @interpolate(flat) aside: vec3f,
  @location(3) @interpolate(flat) colour: vec3f,
  // How much of the sky it sees, how far its own shape has come out, and how many pixels it is long.
  @location(4) @interpolate(flat) own: vec3f,
  // The thing that the tree stands on, and which sort of leaf it is.
  @location(5) @interpolate(flat) which: vec2u,
  // How much of the light of the lamps reaches it.
  @location(6) @interpolate(flat) lamps: f32,
}

@vertex
fn leaf(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> Seen {
  let tree = close_ones[which];
  let told = shown[(tree.which & 0xff) * SHOWN + corner / 6];
  var seen: Seen;
  // The leaves come one after the other.
  if told.w == 0 || f32((told.w >> 8) & 0xff) >= 256 * tree.out { return seen; }
  let mirrored = select(1.0, -1.0, (tree.which >> 8) == 1);
  let place = vec3f(vec3i(i32(told.x << 16), i32(told.x), i32(told.y << 16)) >> vec3u(16)) / 16384;
  let faces = (vec3f((vec3u(told.z) >> vec3u(0, 10, 20)) & vec3u(1023)) - 512) / 511;
  let turned = f32((told.w >> 1) & 0x7f) / 20;
  let pixels = 2 * LEAF.x * tree.half / pixel_at(tree.middle.z, eye);

  // From afar a leaf is a flat dab that looks at the eye, as it was painted. Closer by it has its shape, and leans its own
  // way.
  let shaped = smoothstep(7.0, 16.0, pixels);
  let toward = normalize(mix(vec3f(0, 0, 1), vec3f(mirrored * faces.x, faces.y, max(faces.z, 0.15)), 0.8 * shaped));
  let in_plane = vec3f(mirrored * cos(turned), sin(turned), 0);
  let along = normalize(in_plane - toward * dot(toward, in_plane));
  let aside = cross(toward, along);
  let sort = sort_of_leaf(tree.chance);
  let size = mix(LEAF, LEAF.x * wide_of(sort), shaped);

  let corners = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1));
  let side = corners[corner % 6];
  let from_middle = vec3f(mirrored * place.x, place.yz) + side.x * size.x * along + side.y * size.y * aside;
  seen.at = in_picture(tree.middle + tree.half * vec3f(1, tree.long, 1) * from_middle, eye);
  seen.on_leaf = side;
  seen.faces = toward;
  seen.aside = aside;
  let light = f32((told.y >> 16) & 0xff) / 255 * 2;
  let warm = shaped * 0.3 * (f32((told.w >> 16) & 0xff) / 255 - 0.4);
  seen.colour = tree.colour * light * vec3f(1 + warm, 1 + 0.4 * warm, 1);
  seen.own = vec3f(f32(told.y >> 24) / 255, shaped, pixels);
  seen.which = vec2u(tree.thing, sort);
  seen.lamps = tree.lamps * from_below(place.y);
  return seen;
}

@fragment
fn blade(seen: Seen) -> Filled {
  let shaped = seen.own.y;
  let shape = shape_of(seen.which.y, seen.on_leaf);
  // How far inside its outline this is. A dab is a plain rectangle.
  let far = mix(1 - max(abs(seen.on_leaf.x), abs(seen.on_leaf.y)), shape.inside, shaped);
  let steep = length(vec2f(dpdx(far), dpdy(far)));
  let edge = told_edge(vec4f(far / max(steep, 0.0001), vec3f(1000)), true);
  if far < 0 { discard; }
  let faces = normalize(seen.faces + 0.4 * shaped * shape.leans * seen.aside);
  // Ribs show once they are about a pixel wide.
  let ribs = shape.rib * smoothstep(24.0, 60.0, seen.own.z);
  let colour = seen.colour * (1 + 0.45 * ribs);
  let surface = Surface(
    seen.which.x | ON_GROUND | ROUGH,
    vec2f(sky_and_lamp(seen.own.x, 1), edge),
    faces,
    colour,
    0,
    in_lamplight(colour, seen.lamps),
    1,
  );
  return packed(surface);
}

struct Wood {
  @builtin(position) at: vec4f,
  @location(0) across: f32,
  @location(1) @interpolate(flat) right: vec3f,
  @location(2) @interpolate(flat) thing: u32,
  @location(3) wide: f32,
}

// A branch: a strip that gets thinner from the stem to its end, and is lit as if it were round.
@vertex
fn branch(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> Wood {
  let tree = close_ones[which];
  let crown = tree.which & 0xff;
  let mirrored = select(1.0, -1.0, (tree.which >> 8) == 1);
  let starts = as_seen(FORK);
  let ends = as_seen(clump_of(crown, corner / 6, form_of(crown)).middle);
  let ahead = normalize(ends.xy - starts.xy + vec2f(0.0001, 0));
  let corners = array<vec2f, 6>(vec2f(0, -1), vec2f(1, -1), vec2f(1, 1), vec2f(0, -1), vec2f(1, 1), vec2f(0, 1));
  let side = corners[corner % 6];
  let wide = mix(0.03, 0.006, side.x);
  let place = mix(starts, ends, side.x) + vec3f(side.y * wide * vec2f(-ahead.y, ahead.x), 0);
  var seen: Wood;
  seen.at = in_picture(tree.middle + tree.half * vec3f(mirrored, tree.long, 1) * place, eye);
  seen.across = side.y;
  seen.right = vec3f(mirrored * -ahead.y, ahead.x, 0);
  seen.thing = tree.thing;
  seen.wide = wide * tree.half / pixel_at(tree.middle.z, eye);
  return seen;
}

@fragment
fn bark(seen: Wood) -> Filled {
  let faces = normalize(seen.across * seen.right + vec3f(0, 0, sqrt(max(1 - seen.across * seen.across, 0.02))));
  let far = vec2f(1 + seen.across, 1 - seen.across) * seen.wide;
  let edge = told_edge(vec4f(far.x, 1000, far.y, 1000), false);
  return packed(Surface(seen.thing | ON_GROUND, vec2f(sky_and_lamp(0.35, 1), edge), faces, BARK, 0, vec3f(0), 1));
}

// What a leaf is made like, at a place on it.
struct Shape {
  // How far the place lies inside the outline, in shares of the leaf. Outside it is less than 0.
  inside: f32,
  // Whether it is on a rib, from 0 to 1.
  rib: f32,
  // Which way it leans there, because a leaf is folded along its middle.
  leans: f32,
}

// Leaves with one blade that runs to a point, leaves with lobes, and leaves made of many small ones along a stalk.
const PLAIN = 0u;
const LOBED = 1u;
const FEATHERED = 2u;

fn sort_of_leaf(chance: u32) -> u32 {
  return (chance >> 9) % 3;
}

// How wide the square is that a leaf is cut out of, beside half its length: along, and across. A leaf that is cut out
// covers as much as the dab did that stood for it.
fn wide_of(sort: u32) -> vec2f {
  if sort == LOBED { return vec2f(1.12, 1.12); }
  if sort == FEATHERED { return vec2f(1.5, 0.95); }
  return vec2f(1.25, 0.8);
}

fn shape_of(sort: u32, on_leaf: vec2f) -> Shape {
  if sort == LOBED { return lobed(on_leaf); }
  if sort == FEATHERED { return feathered(on_leaf); }
  return blade_of(on_leaf);
}

// One blade: `at.x` runs from its stalk at -1 to its tip at 1, and `at.y` across.
fn blade_of(at: vec2f) -> Shape {
  let along = 0.5 + 0.5 * at.x;
  let wide = pow(max(along * (1 - along) * 4, 0), 0.7) * (1.12 - 0.35 * along);
  let across = abs(at.y);
  let side_rib = fract(6 * (along - 0.35 * across));
  let rib = max(1 - across / 0.05, 0.6 * (1 - abs(side_rib - 0.5) / 0.09));
  return Shape(wide - across, saturate(rib), sign(at.y));
}

// Five lobes round the end of the stalk, as a maple and a plane tree have them.
fn lobed(at: vec2f) -> Shape {
  let out = at - vec2f(-0.35, 0);
  let far = length(out);
  let turn = atan2(out.y, out.x);
  let lobe = turn / 1.15;
  let nearest = clamp(round(lobe), -2, 2);
  let off = abs(lobe - nearest);
  let reach = mix(1.3, 0.72, abs(nearest) / 2) * mix(1, 0.5, smoothstep(0.02, 0.5, off)) * (1 + 0.05 * sin(38 * turn));
  let rib = 1 - off * far / 0.05;
  return Shape(min(reach - far, 0.95), saturate(rib), sign(lobe - nearest));
}

// Small leaves in pairs along a stalk, as an ash and a locust have them.
fn feathered(at: vec2f) -> Shape {
  let across = abs(at.y);
  // Each small leaf points outward and a little to the tip.
  let along = (0.5 + 0.5 * at.x) * 6 - 1.6 * across;
  let cell = floor(along);
  let is_there = cell >= 0 && cell < 5;
  let tapers = 1 - 0.35 * abs(cell - 2) / 2;
  let out = across / tapers;
  let wide = 0.46 * pow(max(out * (1 - out) * 4, 0), 0.6);
  let off = abs(along - cell - 0.5);
  let small = select(-1.0, (wide - off) * 0.3, is_there);
  let stalk = min(0.045 - across, 0.95 - abs(at.x));
  return Shape(max(small, stalk), saturate(1 - min(off, 3 * across) / 0.08), sign(along - cell - 0.5));
}
