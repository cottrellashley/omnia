// The leaves and the branches of the trees that are close, each by itself. They lie where the picture of the crown has
// them, so a crown only gets sharper on the way in.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> close_ones: array<CloseTree>;
// The leaves of each crown that show from outside. `crowns.wgsl` has laid them down.
@group(0) @binding(2) var<storage, read> shown: array<vec4u>;
// All the wood of each crown, for whoever draws the branches.
@group(0) @binding(2) var<storage, read> grown: array<ToldStrip>;

// The kit names these for the light of the lamps. How much of it falls on a tree has been read before, so nothing is bound
// to them.
@group(0) @binding(3) var cover_lamps: texture_2d<f32>;
@group(0) @binding(4) var cover_between: sampler;
@group(0) @binding(5) var cover_colours: texture_2d<f32>;
@group(0) @binding(6) var cover_rest: texture_2d<f32>;

// There is room for so many leaves of each crown.
override SHOWN: u32;

// How much of its wood a bare crown shows where it goes over from its picture into single twigs, how many pixels wide it is
// there, and how wide where it shows all.
override PAINTED_WOOD: f32;
override CLOSE_FROM: f32;
override ALL_WOOD_FROM: f32;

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
  let picture = tree.which & 0xff;
  let told = shown[picture * SHOWN + corner / 6];
  var seen: Seen;
  let growth = growth_in(picture);
  if growth.lies != LIE_IN_CLUMPS { return leaf_on_stalk(told, corner, tree, growth); }
  // The leaves come one after the other, and in autumn they go one after the other.
  if told.w == 0 || f32((told.w >> 8) & 0xff) >= 256 * tree.out { return seen; }
  if f32(told.w >> 24) < 256 * tree.gone { return seen; }
  let mirrored = select(1.0, -1.0, ((tree.which >> 8) & 1) == 1);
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
  let sort = outline_for(PLANTS[tree.which >> 9], tree.chance);
  let size = mix(LEAF, LEAF.x * wide_of(sort), shaped);
  let side = corner_of_two(corner % 6);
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

// A square is drawn as two triangles. These are their corners.
fn corner_of_two(corner: u32) -> vec2f {
  let corners = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1));
  return corners[corner];
}

// A leaf of a palm, of a fern or of a cushion of moss, or a piece of a blade of grass. It lies where the picture has it, and
// just as large and as steep, so it only gets sharp.
fn leaf_on_stalk(told: vec4u, corner: u32, tree: CloseTree, growth: Growth) -> Seen {
  var seen: Seen;
  // Leaves that follow each other come out far from each other in time. All of them are out before their picture has gone.
  let comes = fract(f32(corner / 6) * 0.61803399);
  if told.w == 0 || comes >= 1.7 * tree.out { return seen; }
  let leaf = leaf_told(told, growth);
  let mirror = vec3f(select(1.0, -1.0, ((tree.which >> 8) & 1) == 1), 1, 1);
  let points = mirror * leaf.points;
  let faces = mirror * leaf.faces;
  let aside = cross(faces, points);
  let pixel = pixel_at(tree.middle.z, eye) / tree.half;
  // A blade of grass is nowhere thinner than a line of the pen.
  let half = vec2f(leaf.half.x, max(leaf.half.y, 0.65 * pixel));
  let side = corner_of_two(corner % 6);
  let middle = mirror * leaf.place * vec3f(1, tree.long, tree.long);
  let place = middle + side.x * half.x * points + side.y * half.y * aside;
  seen.at = in_picture(tree.middle + tree.half * place, eye);
  seen.on_leaf = side;
  seen.faces = lit_way(faces, growth);
  seen.aside = aside;
  let warm = 0.3 * (fract(comes * 7.31) - 0.4);
  seen.colour = tree.colour * leaf.light * vec3f(1 + warm, 1 + 0.4 * warm, 1);
  seen.own = vec3f(leaf.open, 1, 2 * half.x / pixel);
  // Around such a thin line no other line is drawn.
  seen.which = vec2u(tree.thing | select(0, THIN_AS_INK, half.y < 1.8 * pixel), growth.outline);
  seen.lamps = tree.lamps * from_below(leaf.place.y);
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
  // The finer veins come out where a leaf fills the picture. It bulges between them. A pixel covers more of a leaf that is
  // seen aslant, and more yet across a narrow one. Where one small leaf ends and the next begins, the place beside the rib
  // jumps, so a pixel never counts as much wider than it is on the whole leaf.
  let finely = smoothstep(150.0, 420.0, seen.own.z);
  let pixel = max(length(dpdx(shape.on_rib)), length(dpdy(shape.on_rib)));
  let on_whole = max(length(dpdx(seen.on_leaf)), length(dpdy(seen.on_leaf)));
  var veins = Veins(0, 0);
  if finely > 0 {
    let fine = min(max(pixel, 2 / seen.own.z), 2 * on_whole);
    // The leaves of broad trees have a net of veins, and all others have lines side by side.
    let has_net = seen.which.y <= FEATHERED || seen.which.y == OUTLINE_A_TONGUE;
    if has_net { veins = veins_of(shape.on_rib, fine); } else { veins = lines_of(seen.which.y, shape, fine); }
  }
  let steps_in = min(0.5 * seen.own.z, 1.25 / on_whole);
  let bulge = finely * steps_in * clamp(vec2f(dpdx(veins.high), -dpdy(veins.high)), vec2f(-0.02), vec2f(0.02));
  let faces = normalize(seen.faces + 0.4 * shaped * shape.leans * seen.aside - vec3f(bulge, 0));
  // Ribs show once they are about a pixel wide.
  let ribs = shape.rib * smoothstep(24.0, 60.0, seen.own.z) * min(1, 0.1 / on_whole);
  let colour = seen.colour * mix(vec3f(1 + 0.45 * ribs), 1 + veins.pale * vec3f(0.75, 0.55, 0.7), finely);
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
  @location(4) @interpolate(flat) colour: vec3f,
  // How much of the light of the lamps reaches it.
  @location(5) @interpolate(flat) lamps: f32,
  // How far along it this lies, and how wide it is there to each side, in halves of the crown. Then a number by chance.
  @location(6) on_bark: vec3f,
  // Which sort of bark it has. Twigs have none of these.
  @location(7) @interpolate(flat) sort: u32,
  // How far it lies under the middle of its foot, in halves of the width there.
  @location(8) under: f32,
  // Which way a stalk goes there, as the eye sees it.
  @location(9) ahead: vec3f,
}

// A piece of its wood: a strip that gets thinner from the stem outward, and is lit as if it were round. While a tree has all
// its leaves only its limbs are drawn, because nobody sees more. The rest comes out as the leaves go, the greatest first,
// and the finest twigs once there is room for them.
@vertex
fn branch(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> Wood {
  let tree = close_ones[which];
  var seen: Wood;
  let own = corner / (6 * PIECES);
  let pixels = 2 * tree.half / pixel_at(tree.middle.z, eye);
  let out = min(mix(PAINTED_WOOD, 1, smoothstep(CLOSE_FROM, ALL_WOOD_FROM, pixels)), 8 * tree.gone);
  let growth = growth_in(tree.which & 0xff);
  let told = grown[(tree.which & 0xff) * WOOD + own];
  if growth.lies != LIE_IN_CLUMPS { return stalk(told, own, corner, tree, growth, pixels); }
  if own >= BRANCHES && f32(own) >= out * f32(WOOD) { return seen; }
  let mirrored = select(1.0, -1.0, ((tree.which >> 8) & 1) == 1);
  let strip = strip_told(told);
  let side = corner_of_two(corner % 6) * vec2f(0.5, 1) + vec2f(0.5, 0);
  let share = (f32(corner / 6 % PIECES) + side.x) / f32(PIECES);
  let ahead = normalize(heads(strip, share).xy + vec2f(0.0001, 0));
  // A twig is nowhere thinner than a line of the pen.
  let wide = max(mix(strip.wide.x, strip.wide.y, share), 1.1 / pixels);
  let place = along(strip, share) + vec3f(side.y * wide * vec2f(-ahead.y, ahead.x), 0);
  seen.at = in_picture(tree.middle + tree.half * vec3f(mirrored, tree.long, 1) * place, eye);
  seen.across = side.y;
  seen.right = vec3f(mirrored * -ahead.y, ahead.x, 0);
  seen.thing = tree.thing;
  seen.wide = wide * pixels / 2;
  seen.colour = mix(TWIG, BARK, smoothstep(0.003, 0.014, strip.wide.x));
  seen.lamps = tree.lamps * from_below(place.y);
  seen.on_bark = vec3f(share * distance(strip.starts, strip.ends), wide, f32(own));
  seen.under = -1;
  return seen;
}

// A stalk of a palm or of a fern, a limb of a tree that forks, or an arm of a cactus. All of them are always there.
fn stalk(told: ToldStrip, own: u32, corner: u32, tree: CloseTree, growth: Growth, pixels: f32) -> Wood {
  var seen: Wood;
  if own >= stalks_of(growth) { return seen; }
  // As it is where the crown has its own height and width.
  let true_size = vec3f(select(1.0, -1.0, ((tree.which >> 8) & 1) == 1), tree.long, tree.long);
  let flat = strip_told(told);
  if flat.wide.x == 0 { return seen; }
  let strip = Strip(flat.starts * true_size, flat.bends * true_size, flat.ends * true_size, max(flat.wide, vec2f(1.1 / pixels)));
  let side = corner_of_two(corner % 6);
  let place = beside_stalk(strip, (told.places[4] >> 16) == 1, corner / 6 % PIECES, side);
  let share = (f32(corner / 6 % PIECES) + 0.5 + 0.5 * side.x) / f32(PIECES);
  seen.ahead = normalize(heads(strip, share) + vec3f(0.0001, 0, 0));
  let ahead = normalize(seen.ahead.xy);
  let plant = PLANTS[tree.which >> 9];
  let wide = mix(strip.wide.x, strip.wide.y, share);
  seen.at = in_picture(tree.middle + tree.half * place.xyz, eye);
  seen.under = place.w;
  seen.across = side.y;
  seen.right = vec3f(-ahead.y, ahead.x, 0);
  seen.thing = tree.thing;
  seen.wide = wide * pixels / 2;
  seen.colour = plant.stalk_colour;
  seen.lamps = tree.lamps * from_below(place.y / tree.long);
  seen.on_bark = vec3f(share * distance(strip.starts, strip.ends), wide, f32(own));
  let is_of_leaf = growth.lies == LIE_IN_PAIRS && growth.forks.x == 0;
  seen.sort = select(plant.bark, SMOOTH, is_of_leaf);
  return seen;
}

// Half as wide as a crown of middling size is, in metres. Bark is told in metres, and a crown in halves of itself.
const A_CROWN = 4.0;
// What the stalk of a leaf has in place of bark: fine threads that run from its one end to the other.
const SMOOTH = 0xffu;

@fragment
fn bark(seen: Wood) -> Filled {
  // A thick limb has its spines on the crests of its ribs.
  let is_ribbed = seen.sort == BARK_RIBS && seen.on_bark.y > 0.05;
  let rib = on_ribs(normalize(seen.ahead + vec3f(0, 0.0001, 0)), clamp(seen.across, -1, 1));
  let turn = TURN * (rib.x - 0.5);
  // A limb has the bark of the stem. On a twig that is finer than a pixel, and leaves its colour as it is.
  let round = asin(clamp(seen.across, -1, 1)) * seen.on_bark.y;
  let is_scaly = seen.sort == BARK_SCALES;
  var light = bark_of(select(BARK_FURROWS, BARK_SCALES, is_scaly), A_CROWN * round, A_CROWN * seen.on_bark.x, seen.on_bark.z).x;
  if !is_scaly { light /= 1.1; }
  if is_ribbed { light = 1 + 0.35 * cos(turn); }
  let threaded = threads(A_CROWN * round);
  if seen.sort == SMOOTH { light = threaded; }
  let leans = select(0.0, 0.7 * rib.y * sin(turn), is_ribbed);
  let faces = normalize((seen.across + leans) * seen.right + vec3f(0, 0, sqrt(max(1 - seen.across * seen.across, 0.02))));
  let far = vec2f(1 + seen.across, 1 - seen.across) * seen.wide;
  let edge = told_edge(vec4f(far.x, 1000, far.y, 1000), false);
  let colour = seen.colour * light;
  let gives = in_lamplight(colour, seen.lamps);
  if is_past_foot(seen.under, seen.across) { discard; }
  let is = seen.thing | ON_GROUND | select(0, THIN_AS_INK, seen.wide < 1.6);
  return packed(Surface(is, vec2f(sky_and_lamp(0.35, 1), edge), faces, colour, 0, gives, 1));
}

// How light the stalk of a leaf is, so many metres round from the middle of its front.
fn threads(around: f32) -> f32 {
  let at = around / 0.005;
  let fine = max(abs(dpdx(at)), abs(dpdy(at)));
  return mix(1 + 0.13 * wave(at), 1, smoothstep(0.2, 0.6, fine));
}

// How wide the square is that a leaf is cut out of, beside half its length: along, and across. A leaf that is cut out
// covers as much as the dab did that stood for it.
fn wide_of(sort: u32) -> vec2f {
  if sort == LOBED { return vec2f(1.12, 1.12); }
  if sort == FEATHERED { return vec2f(1.5, 0.95); }
  if sort == OUTLINE_A_TWIG_OF_NEEDLES { return vec2f(1.9, 1.25); }
  if sort == OUTLINE_A_FAN { return vec2f(1.35, 1.3); }
  if sort == OUTLINE_A_LEAFLET { return vec2f(2.3, 0.42); }
  if sort == OUTLINE_A_TONGUE { return vec2f(1.9, 0.62); }
  return vec2f(1.25, 0.8);
}

fn shape_of(sort: u32, on_leaf: vec2f) -> Shape {
  if sort == LOBED { return lobed(on_leaf); }
  if sort == FEATHERED { return feathered(on_leaf); }
  if sort == PLAIN { return blade_of(on_leaf); }
  return outline_of(sort, on_leaf);
}

// One blade: `at.x` runs from its stalk at -1 to its tip at 1, and `at.y` across.
fn blade_of(at: vec2f) -> Shape {
  let along = 0.5 + 0.5 * at.x;
  let wide = pow(max(along * (1 - along) * 4, 0), 0.7) * (1.12 - 0.35 * along);
  let across = abs(at.y);
  let side_rib = fract(6 * (along - 0.35 * across));
  let rib = max(1 - across / 0.05, 0.6 * (1 - abs(side_rib - 0.5) / 0.09));
  return Shape(wide - across, saturate(rib), sign(at.y), vec2f(1.25 * (1 + at.x), 0.8 * at.y));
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
  let beside = far * sin(1.15 * (lobe - nearest));
  return Shape(min(reach - far, 0.95), saturate(rib), sign(lobe - nearest), 1.12 * vec2f(far, beside));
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
  let beside = vec2f(0.95 * out, 0.25 * (along - cell - 0.5));
  return Shape(max(small, stalk), saturate(1 - min(off, 3 * across) / 0.08), sign(along - cell - 0.5), beside);
}

struct Veins {
  // How pale the place is, because a vein runs there, and how high the blade lies there.
  pale: f32,
  high: f32,
}

// The veins of a leaf in all their sizes, at a place beside one of its ribs. `pixel` is how much a pixel covers. Side veins
// leave the rib on both sides. Rungs lead from one to the next, and what lies between them is split again and again, so the
// net gets finer and never repeats.
fn veins_of(on_rib: vec2f, pixel: f32) -> Veins {
  let bent = on_rib + 0.006 * sin(vec2f(23.0, 19.0) * on_rib.yx + vec2f(1.0, 4.0)) + 0.0016 * sin(vec2f(97.0, 83.0) * on_rib.yx);
  let side = select(0.0, 1.0, bent.y > 0);
  let away = abs(bent.y);
  var veins = Veins(0, 0);
  add_vein(&veins, away, mix(0.013, 0.005, saturate(0.6 * bent.x)), 0.9, pixel);

  // Side veins run outward and toward the tip.
  const APART = 0.17;
  let along = (bent.x - 0.72 * away) / APART + 0.45 * side;
  let between = floor(along);
  let off = min(along - between, between + 1 - along) * APART * 0.81;
  add_vein(&veins, off, 0.0042, 0.75, pixel);

  // The field between two rungs and two side veins, and where in it the place lies, from 0 to 1 each way.
  const RUNGS = 0.075;
  let chance = strewn(vec3u(vec2u(vec2i(i32(between), i32(side)) + 64), 5));
  let out = (away + 0.3 * bent.x) / RUNGS + chance.x;
  let rung = floor(out);
  add_vein(&veins, min(out - rung, rung + 1 - out) * RUNGS * 0.96, 0.0019, 0.6, pixel);
  var field = vec2f(along - between, out - rung);
  var size = vec2f(APART * 0.81, RUNGS * 0.96);
  var own = vec3u(vec2u(vec2i(i32(between), i32(rung)) + 64), 11 + u32(side));
  for (var depth = 0; depth < 5; depth += 1) {
    // Each field is split across its longer side, a little off its middle.
    let axis = select(1, 0, size.x > size.y);
    let cut = mix(0.34, 0.66, strewn(own).x);
    let beyond = field[axis] > cut;
    add_vein(&veins, abs(field[axis] - cut) * size[axis], 0.0011 * pow(0.8, f32(depth)), 0.5, pixel);
    field[axis] = select(field[axis] / cut, (field[axis] - cut) / (1 - cut), beyond);
    size[axis] *= select(cut, 1 - cut, beyond);
    own = vec3u(own.x, own.y * 2 + select(0u, 1u, beyond), own.z + 2);
  }
  return veins;
}

// Adds one vein to the others: how far away it is, half as wide as it is, and how pale.
fn add_vein(veins: ptr<function, Veins>, away: f32, wide: f32, pale: f32, pixel: f32) {
  let drawn = max(wide, 0.7 * pixel);
  let covers = (1 - smoothstep(0.6 * drawn, 1.3 * drawn, away)) * min(1, wide / drawn);
  let near = away / (2.2 * drawn);
  (*veins).pale = max((*veins).pale, pale * covers);
  (*veins).high = min((*veins).high, -1.2 * wide * exp(-near * near));
}

// The veins of leaves that have them side by side: of grass, palms and needles from end to end, of a fern along each of its
// small leaves, and of a ginkgo spreading and forking from the stalk on.
fn lines_of(outline: u32, shape: Shape, pixel: f32) -> Veins {
  var veins = Veins(0, 0);
  var place = shape.on_rib;
  var apart = 0.11;
  if outline == OUTLINE_A_FAN {
    // Twice as many lines each time that they are twice as far out.
    let doubled = floor(log2(max(place.x, 0.06) / 0.06));
    apart = 0.5 / pow(2.0, doubled) * place.x;
    place.y *= place.x;
  } else if outline == OUTLINE_A_COMB {
    // They leave the middle of each small leaf on both sides.
    add_vein(&veins, abs(place.y), 0.005, 0.8, pixel);
    place = vec2f(place.y, place.x - 0.8 * abs(place.y));
    apart = 0.1;
  } else if outline == OUTLINE_SPINES || outline == OUTLINE_A_CUP {
    return veins;
  }
  for (var depth = 0; depth < 3; depth += 1) {
    let off = abs(fract(place.y / apart) - 0.5) * apart;
    add_vein(&veins, off, 0.05 * apart, 0.55 - 0.12 * f32(depth), pixel);
    apart *= 0.27;
  }
  return veins;
}
