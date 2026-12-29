// Trees. Each crown is a copy of one of the pictures that `crowns.wgsl` has painted, and holds how deep every leaf lies. So
// two crowns grow into each other, and a crown stands half behind a wall, as they do. The stem is a strip by itself.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
// The rows of the crowds on a page stand in the slot of its faces, behind those and behind the cover.
@group(0) @binding(2) var<storage, read> rows: array<vec4u>;
@group(0) @binding(3) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(4) var<storage, read> page_of_piece: array<u32>;
// The crowns: which way each leaf faces and how deep it lies, and then how light it is.
@group(0) @binding(5) var smoothly: sampler;
@group(0) @binding(6) var leaves: texture_2d_array<f32>;
@group(0) @binding(7) var skins: texture_2d_array<f32>;
// What covers the ground, as `cover.wgsl` in the kit reads it.
@group(0) @binding(8) var cover_lamps: texture_2d<f32>;
@group(0) @binding(9) var cover_between: sampler;
@group(0) @binding(10) var cover_colours: texture_2d<f32>;
// That names this one as well. Only the light of the lamps is asked for here, so nothing is bound to it.
@group(0) @binding(11) var cover_rest: texture_2d<f32>;

// How many rows a piece of a shelf has room for.
override ROWS_A_PIECE: u32;

struct Seen {
  @builtin(position) at: vec4f,
  @location(0) on_crown: vec2f,
  // Which of the pictures it is, and whether that is seen from behind. Then the thing that it stands on.
  @location(1) @interpolate(flat) which: vec3u,
  @location(2) @interpolate(flat) colour: vec3f,
  // How far toward the eye the middle of the crown lies, and half its width, in widths. Then how many of its leaves are
  // drawn by themselves, from 0 to 1, and how many times as deep as a ball its picture is.
  @location(3) @interpolate(flat) deep: vec4f,
  // How much of the light of the lamps falls on the ground round its stem.
  @location(4) @interpolate(flat) lamps: f32,
  // How many of its leaves are gone, from 0 to 1, and how many a pixel holds, as `still_there` counts them.
  @location(5) @interpolate(flat) year: vec2f,
  // The colour of its limbs or of its stalks. Then how much of a pixel its leaves have to cover before it shows. That is told
  // as less than 0 where the picture gives way to the leaves that are drawn one by one, and does not stay behind them.
  @location(6) @interpolate(flat) wood: vec4f,
}

@vertex
fn crown(@builtin(vertex_index) corner: u32, @builtin(instance_index) at: u32) -> Seen {
  let page = pages[page_of_piece[at / ROWS_A_PIECE]];
  let tree = tree_in(rows[at]);
  let stay = stays[page.first + tree.row];
  var seen: Seen;
  if !is_drawn(stay, page) { return seen; }
  let plant = plant_of(tree.sort);
  let grown = grown_of(tree, plant, stay, page);
  let half = grown.half * page.metre;
  let pixels = 2 * half / pixel_at(grown.middle.z, eye);
  // A crown that is smaller than a pixel is not there.
  if pixels < 1 { return seen; }
  // Once its leaves are out the picture stays behind them, a little smaller and deep in the crown. One sees through between
  // the leaves of a palm or the blades of grass, so there it goes.
  let out = in_leaves(pixels, plant);
  let stays_behind = !is_spray(plant) || plant.lies == ON_A_CUSHION;
  if out >= 1 && !stays_behind { return seen; }
  let side = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1;
  let standing = placed(stay, page);
  let up = standing.axes[2];
  let long = stretched(grown, up.z);
  let reach = half * REACHES * (1 - select(0.0, 0.06, stays_behind) * out);
  seen.at = in_picture(grown.middle + vec3f(side * vec2f(1, long) * reach, 0), eye);
  seen.on_crown = side;
  // A tuft of grass is many thin lines, and no other line is drawn round those.
  let is_thin = plant.lies == AS_BLADES;
  seen.which = vec3u(picture_of(tree, plant), tree.chance & 1, page.ball | select(0, THIN_AS_INK, is_thin));
  let year = in_year(tree, plant, stay, page);
  seen.colour = year.colour;
  seen.year = vec2f(year.gone, leaves_in_a_pixel(pixels));
  seen.deep = vec4f(grown.middle.z, half, out, select(1.0, long, is_spray(plant)));
  seen.wood = vec4f(plant.stalk_colour, select(-1.0, 1.0, stays_behind) * least_of(plant));
  if eye.lit > 0 { seen.lamps = lamplight_at(grown.foot - up * over_flat(grown.foot, page), eye); }
  return seen;
}

struct Drawn {
  @location(0) thing: u32,
  @location(1) rest: vec4u,
  @builtin(frag_depth) depth: f32,
}

@fragment
fn leaf(seen: Seen) -> Drawn {
  let mirrored = select(1.0, -1.0, seen.which.y == 1);
  let place = vec2f(mirrored * seen.on_crown.x, -seen.on_crown.y) * 0.5 + 0.5;
  let one = textureSample(leaves, smoothly, place, seen.which.x);
  let skin = textureSample(skins, smoothly, place, seen.which.x);
  let out = seen.deep.z;
  let gone = seen.year.x;
  // What of the leaves is still there, and the wood behind them. Once a tree is close its wood is drawn piece by piece.
  let leafy = still_there(one.a, skin.z / max(one.a, 0.001), gone, seen.year.y);
  let wood = skin.w * saturate(8 * gone) * (1 - out);
  let covers = max(leafy, wood);
  let steep = length(vec2f(dpdx(covers), dpdy(covers)));
  let stays_behind = seen.wood.w > 0;
  // Where it gives way to its leaves it does that once most of them are out.
  let least = select(mix(-seen.wood.w, 1.02, saturate(2 * out - 1)), seen.wood.w, stays_behind);
  let edge = told_edge(vec4f((covers - least) / max(steep, 0.0001), vec3f(1000)), true);
  if covers < least { discard; }
  // A branch is round, so about half of it lies on the side away from the lamp. From afar a line covers more than its twig
  // does, and is lighter for that.
  var faces = vec3f(0.6 * seen.on_crown, 0.7);
  var colour = TWIG * (1 + 0.7 * seen.year.y);
  var light = mix(vec2f(0.35, 0.45), vec2f(0.6, 0.8), seen.year.y);
  var toward = 0.2;
  var is = THIN_AS_INK;
  if leafy >= wood {
    is = 0;
    let told = one.xyz / one.a * 2 - 1;
    let aside = vec2f(mirrored * told.x, told.y);
    faces = vec3f(aside, sqrt(max(1 - dot(aside, aside), 0.05)));
    let own = skin.x / one.a * 2;
    colour = select(seen.colour * own * select(1.0, 1 - 0.35 * out, stays_behind), seen.wood.rgb, own < 0.25);
    light = vec2f(skin.y / one.a, 1);
    // It lies behind the leaves that have come out of it.
    toward = told.z * REACHES * seen.deep.w - select(0.08, 0.22, stays_behind) * out;
  }
  let gives = in_lamplight(colour, seen.lamps * from_below(seen.on_crown.y));
  let surface = Surface(
    seen.which.z | ON_GROUND | ROUGH | is,
    vec2f(sky_and_lamp(light.x, light.y), edge),
    normalize(faces),
    colour,
    0,
    gives,
    1,
  );
  let filled = packed(surface);
  return Drawn(filled.thing, filled.rest, depth_of(seen.deep.x + toward * seen.deep.y, eye));
}

struct Stem {
  @builtin(position) at: vec4f,
  @location(0) @interpolate(flat) thing: u32,
  // How far to the side this lies, in pixels. Then how far under the middle of its foot, in halves of the width there.
  @location(1) @interpolate(linear) on_stem: vec2f,
  // Half as wide as it is here, in pixels.
  @location(2) @interpolate(linear) wide: f32,
  // Which way the ground goes toward the eye.
  @location(3) @interpolate(flat) toward: vec3f,
  // How high the middle of the stem is there over the ground, in metres. The side that the eye sees lies so much higher.
  @location(4) @interpolate(linear) high: vec2f,
  // Half as wide as the stem is above its roots, in metres, and a number by chance.
  @location(5) @interpolate(flat) own: vec2f,
  // The colour of its bark, and which sort of bark that is.
  @location(6) @interpolate(flat) colour: vec3f,
  @location(7) @interpolate(flat) sort: u32,
}

// The stem: a round pole that gets thinner from the ground up into the crown. It is a strip that looks at the eye, and is
// lit as if it were round.
@vertex
fn stem(@builtin(vertex_index) corner: u32, @builtin(instance_index) at: u32) -> Stem {
  let page = pages[page_of_piece[at / ROWS_A_PIECE]];
  let tree = tree_in(rows[at]);
  let stay = stays[page.first + tree.row];
  var seen: Stem;
  if !is_drawn(stay, page) { return seen; }
  let plant = plant_of(tree.sort);
  let grown = grown_of(tree, plant, stay, page);
  let pixel = pixel_at(grown.foot.z, eye);
  let thick = plant.thick * grown.half * page.metre;
  if 2 * thick < 0.4 * pixel { return seen; }
  let up = placed(stay, page).axes[2];
  let flat = vec3f(0, 0, 1) - up.z * up + vec3f(0, -0.0001, 0);
  let toward = normalize(flat);
  // At its foot it spreads to its roots.
  let levels = array<vec2f, 4>(vec2f(0, plant.foot), vec2f(0, plant.foot), vec2f(0.07, 1.1), vec2f(1, plant.top));
  let level = levels[corner / 2];
  let side = select(-1.0, 1.0, (corner & 1) == 1);
  let half = max(thick * level.y, 0.5 * pixel);
  // The lowest corners reach as far down as the front of the foot shows.
  let front = select(0.0, 1.0, corner < 2);
  let middle = mix(grown.foot, grown.top, level.x) + front * half * toward;
  seen.at = in_picture(middle + vec3f(side * half, 0, 0) + half * vec3f(0, 0, 1), eye);
  seen.on_stem = vec2f(side * half / pixel, front);
  seen.wide = half / pixel;
  seen.toward = toward;
  // Rings round a stem are seen from above, so they hang down in its middle.
  let hangs = half * min(up.z / length(flat), 4);
  seen.high = vec2f(level.x * length(grown.top - grown.foot) - front * hangs, hangs) / page.metre;
  seen.own = vec2f(thick / page.metre, f32(tree.chance & 0xffff));
  seen.colour = plant.stem_colour;
  seen.sort = plant.bark;
  seen.thing = page.ball | ON_GROUND;
  return seen;
}

@fragment
fn bark(seen: Stem) -> Filled {
  let across = clamp(seen.on_stem.x / seen.wide, -1, 1);
  let deep = sqrt(max(1 - across * across, 0));
  // The foot is as round as the pole.
  if seen.on_stem.y > deep { discard; }
  let far = vec2f(1 + across, 1 - across) * seen.wide;
  let edge = told_edge(vec4f(far.x, 1000, far.y, 1000), false);
  let light = bark_of(seen.sort, asin(across) * seen.own.x, seen.high.x + deep * seen.high.y, seen.own.y);
  let faces = normalize((across + light.y) * vec3f(1, 0, 0) + max(deep, 0.05) * seen.toward);
  let colour = seen.colour * light.x;
  return packed(Surface(seen.thing, vec2f(sky_and_lamp(0.6, 1), edge), faces, colour, 0, vec3f(0), 1));
}
