// What the sorts of cover on a ground look like close by, one function for each in the list of grounds.ts. All of them
// stay in the wash of one colour, with a grain that lies on the ground and moves with it. No line of them is finer than a
// pixel: each goes over into its mean before that.

// What a look is told of a spot.
struct Spot {
  // Where it lies on the pattern of the ground, in metres. The same spot has the same place in every piece of cover, so two
  // that lie over each other show one pattern. It comes again after 6,144 m.
  at: vec2f,
  // The same place told 64 times as finely, for what is smaller than a hand. It comes again after 96 m.
  close: vec2f,
  // The same place for what is wider than a few miles. It comes again after 98,304 m.
  far: vec2f,
  // Where it lies in its own piece, in metres. In a way: how far along it from its start, and how far to the left of its
  // middle. In a patch: along its longest side, and across that.
  own: vec2f,
  // How wide a pixel is there, along each of the two.
  fine: vec2f,
  // How wide a way is, and how long. Both are 0 for a patch.
  wide: f32,
  long: f32,
  // How wide a pixel is, in metres.
  pixel: f32,
  // How many metres the short side of the picture shows, whatever the number of pixels.
  across: f32,
  // A number from 0 to 1 that the piece has by chance.
  chance: f32,
  // How much further off the line of sight meets the ground for each metre that the ground lies lower, along the pattern of
  // the ground. It is 0 for an eye that looks straight down.
  further: vec2f,
  // What the year does there: how many leaves the trees have, how far those have turned, how far they are still young, and
  // how far grass has withered. Each goes from 0 to 1.
  year: vec4f,
  // Which way the rows of a field run on that pattern. Its length is 1.
  rows: vec2f,
}

struct Ground {
  // How much of the light it throws back.
  colour: vec3f,
  gloss: f32,
  // How much of the spot it covers. What lies under it shows through the rest.
  much: f32,
  // How steep it is along the two axes of the pattern of the ground, against the ground under it.
  leans: vec2f,
  // How strong the ink is that lies on it, from 0 to 1.
  ink: f32,
}

fn ground_at(look: u32, spot: Spot) -> Ground {
  let colour = GROUND_COLOURS[look];
  let here = close_up(spot);
  switch look {
    case PAVING: { return dry(paving(colour, spot)); }
    case ASPHALT: { return dry(asphalt(colour, spot)); }
    case SOIL: { return dry(earth(colour, spot) * crumbs(here)); }
    case GRAVEL: { return dry(earth(colour, spot) * loose_stones(here, 0.03)); }
    case FIELD: { return dry(field(colour, spot)); }
    case SAND: { return dry(sand(colour, spot) * grains(here)); }
    case ROCK: { return dry(rock(colour, spot) * layers_of_rock(here)); }
    case GRASS: { return dry(grass(colour, spot) * blades(here, 0.07)); }
    case SCRUB, WOOD: { return dry(bushes(colour, spot) * leaves(here, 0.05)); }
    case TURF: { return dry(turf(colour, spot) * blades(here, 0.03)); }
    case MARSH: { return marsh(colour * blades(here, 0.14), spot); }
    case SPORTS_GROUND: { return dry(court(spot) * painted_floor(here)); }
    case WATER: { return level(open_water(colour, spot), 0.9, 1); }
    case POOL: { return level(pool(colour, spot), 0.3, 1); }
    case PIER: { return dry(planks(colour, spot)); }
    case RAILS: { return dry(rails(colour, spot)); }
    case BRIDGE: { return dry(deck(colour, spot)); }
    case ZEBRA: { return level(colour, 0, stripe(spot.own.x / 1.17, 0.26, 0.74, spot.fine.x / 1.17)); }
    default: { return dry(colour * (1 + 0.08 * soft(spot, 16, 0))); }
  }
}

// The spot for what is as small as a grain of sand. The place that comes again after 96 m is told finely enough for that. The
// other one says in which of these stretches it lies.
fn close_up(spot: Spot) -> CloseUp {
  return CloseUp(96 * round((spot.at - spot.close) / 96), spot.close, spot.pixel);
}

fn dry(colour: vec3f) -> Ground {
  return level(colour, 0, 1);
}

fn level(colour: vec3f, gloss: f32, much: f32) -> Ground {
  return Ground(colour, gloss, much, vec2f(0), 0);
}

// Soft hills of so many metres, from about -1 to 1. A size is a power of 2 up to 1,024, so that they close where the
// pattern of the ground comes again. Each `sort` has hills of its own.
fn soft(spot: Spot, size: f32, sort: f32) -> f32 {
  return hills(vec3f(spot.at / size, 1.37 * sort + 0.21), spot.pixel / size).w;
}

// Darker and lighter by chance, one number for each cell of a grid. Cells that are too small show their mean.
fn by_cell(cell: vec2f, sort: i32, pixel: f32) -> f32 {
  return mix(strewn(vec3i(vec2i(floor(cell)), sort)).x, 0.5, smoothstep(0.35, 1, pixel));
}

// How wide a slab is, in metres, and which share of that is its joint.
const SLAB = 1.55;
const JOINT = 0.035;

fn paving(colour: vec3f, spot: Spot) -> vec3f {
  let here = close_up(spot);
  let on = spot.own / SLAB;
  let fine = spot.fine / SLAB;
  let joints = max(stripe(on.x, 0, JOINT, fine.x), stripe(on.y, 0, JOINT, fine.y));
  let from_joint = SLAB * abs(fract(on + 0.5 - 0.5 * JOINT) - 0.5);
  let tone = by_cell(on, 7, max(fine.x, fine.y));
  var worn = (1 + 0.11 * soft(spot, 16, 1)) * (1 + 0.07 * soft(spot, 4, 2));
  // Here and there somebody has spilt something, or a new stretch was laid.
  worn *= 1 - 0.16 * smoothstep(0.35, 0.6, soft(spot, 32, 3));
  let edge = edge_of_way(spot);
  return colour * worn * (0.88 + 0.24 * tone) * (1 - 0.33 * joints) * (1 - 0.42 * edge) * worn_stone(here)
    * groove(here, min(from_joint.x, from_joint.y), JOINT * SLAB);
}

// Water gathers in the low margins of a way. Its last few metres run into a crossing, where the gutter ends.
fn edge_of_way(spot: Spot) -> f32 {
  if spot.wide <= 0 { return 0; }
  let from_end = min(spot.own.x, spot.long - spot.own.x);
  let from_edge = spot.wide * 0.5 - abs(spot.own.y);
  let wide = min(spot.wide * 0.14, 0.55);
  let gutter = band(from_edge, 0, wide, max(spot.fine.y, 0.001));
  return gutter * smoothstep(0, spot.wide * 0.5, from_end);
}

fn asphalt(colour: vec3f, spot: Spot) -> vec3f {
  // Each street has its own age. Old asphalt is lighter.
  var tone = 0.84 + 0.36 * spot.chance;
  tone *= (1 + 0.07 * soft(spot, 16, 4)) * (1 + 0.05 * soft(spot, 2, 5));
  // Where it was opened, it was closed again with new.
  tone *= 1 - 0.17 * smoothstep(0.42, 0.5, soft(spot, 8, 6)) * smoothstep(1.2, 0.5, spot.pixel);
  let stones = stones_in_tar(close_up(spot));
  if spot.wide == 0 { return colour * tone * stones; }
  let across = abs(spot.own.y);
  let half_way = spot.wide / 2;
  // The gutter along the kerb is dark.
  tone *= 1 - 0.18 * smoothstep(half_way - 0.75, half_way - 0.25, across);
  let street = colour * tone * stones;
  if spot.wide < 7.5 { return street; }

  // Cars wear two tracks into every lane, and what is painted between the lanes follows from how many there are.
  let used = spot.wide - select(4.2, 0.6, spot.wide > 17);
  let lanes = max(floor(used / 3), 1);
  let lane = used / lanes;
  let place = (spot.own.y + used / 2) / lane;
  let is_used = step(across, used / 2);
  let fine = spot.fine.y / lane;
  let tracks = stripe(place, 0.16, 0.32, fine) + stripe(place, 0.68, 0.84, fine);
  var painted = street * (1 - 0.09 * tracks * is_used);
  // Nothing is painted where a street ends in another.
  let ends = min(spot.own.x, spot.long - spot.own.x) - (half_way + 4);
  let is_open = saturate(ends / max(spot.fine.x, 0.05));
  let thick = max(0.14, 0.75 * spot.fine.y);
  let faint = min(1, 0.14 / thick * 1.7);
  let is_wide = spot.wide > 13.5;
  // How far it is to the closest line between two lanes, but not to the edges of the outer ones.
  let line = clamp(round(place), 1, max(lanes - 1, 1));
  let beside = abs(place - line) * lane;
  let is_middle = is_wide && abs(line - lanes / 2) < 0.6;
  let dash = stripe(spot.own.x / 9, 0, 0.33, spot.fine.x / 9);
  let white = band(beside, -thick / 2, thick / 2, spot.fine.y) * dash * select(1.0, 0.0, is_middle || lanes < 2);
  painted = mix(painted, WHITE_PAINT, 0.8 * faint * white * is_open);
  let double = band(across, 0.07, 0.07 + thick, spot.fine.y) * select(0.0, 1.0, is_wide);
  return mix(painted, YELLOW_PAINT, 0.85 * faint * double * is_open);
}

fn earth(colour: vec3f, spot: Spot) -> vec3f {
  let grain = (1 + 0.16 * soft(spot, 16, 7)) * (1 + 0.1 * soft(spot, 2, 8)) * (1 + 0.08 * soft(spot, 0.5, 9));
  let dry = colour * grain * mix(vec3f(1), vec3f(0.86, 0.9, 0.96), smoothstep(0.2, 0.7, soft(spot, 64, 10)));
  if spot.wide <= 0 { return dry; }
  // The middle of a dirt road is worn smooth. The ruts deepen where the ground stays damp.
  let across = spot.own.y + 0.24 * soft(spot, 8, 44);
  let track = min(0.78, spot.wide * 0.24);
  let pixel = max(spot.fine.y, 0.001);
  let used = band(across, -track - 0.42, track + 0.42, pixel);
  let ruts = band(abs(across), track - 0.14, track + 0.14, pixel) * smoothstep(1.4, 3, spot.wide);
  let damp = smoothstep(-0.55, 0.5, soft(spot, 12, 45));
  return dry * (1 + 0.16 * used - 0.45 * edge_of_way(spot) - (0.18 + 0.39 * damp) * ruts);
}

// What a farmer sows in rows. Which of four it is goes by chance: corn that ripens to gold, a crop that stays green, hay, and
// a field that lies open. All of them were dug over before the spring, and stand as stubble in the winter.
const GOLDEN_CORN = vec3f(0.330, 0.245, 0.095);
const CROP = vec3f(0.105, 0.150, 0.056);
const GREEN_HAY = vec3f(0.215, 0.220, 0.092);

fn field(colour: vec3f, spot: Spot) -> vec3f {
  let here = close_up(spot);
  let open = earth(GROUND_COLOURS[SOIL], spot) * crumbs(here);
  let sort = u32(spot.chance * 4);
  let ripe = select(select(CROP, GREEN_HAY, sort == 2), GOLDEN_CORN, sort == 0);
  let grown = mix(ripe, NEW_GREEN * CROP, saturate(1.6 * spot.year.z));
  // How much of the ground it hides.
  var hides = mix(1, 0.35, saturate(spot.year.w + spot.year.z));
  if sort == 3 { hides *= 0.12; }
  let apart = select(0.75, 0.25, sort == 0);
  let row = abs(fract(spot.own.y / apart) - 0.5) * 2;
  // A pixel that is larger than a row has the mean of it.
  let is_large = smoothstep(0.3, 0.8, spot.fine.y / apart);
  // Each row is a strip of plants, and hay grows everywhere. The plough throws the earth up in ridges.
  var plants = mix(1 - smoothstep(0.55, 0.85, row + 0.3 * soft(spot, 0.5, 29)), 0.68, is_large);
  if sort == 2 { plants = 1; }
  let ridges = 1 + 0.16 * mix(1 - 2 * smoothstep(0.15, 0.85, row), 0, is_large);
  let light = (1 + 0.1 * soft(spot, 16, 7)) * (1 + 0.08 * soft(spot, 4, 8)) * blades(here, 0.09);
  return mix(open * ridges * mix(1, 0.8, hides), grown * light, plants * hides);
}

fn sand(colour: vec3f, spot: Spot) -> vec3f {
  let ripples = hills(vec3f(spot.at * vec2f(0.5, 2), 3.1), 2 * spot.pixel).w;
  return colour * (1 + 0.05 * soft(spot, 32, 11)) * (1 + 0.05 * soft(spot, 4, 12)) * (1 + 0.05 * ripples);
}

fn rock(colour: vec3f, spot: Spot) -> vec3f {
  let cracks = mud(vec3f(spot.at / 4, 0.7), spot.pixel / 4);
  let light = (1 + 0.2 * soft(spot, 8, 13)) * (0.86 + 0.28 * cracks.z) * (1 + 0.1 * soft(spot, 1, 14));
  return colour * light * mix(0.62, 1, smoothstep(0.02, 0.09, cracks.x + 0.5 * smoothstep(0.1, 0.5, spot.pixel)));
}

// Grass that has withered, new grass and new leaves, the leaves of autumn as a wood has them, and what lies under bare trees.
const DRY_STALKS = vec3f(0.275, 0.222, 0.115);
const NEW_GREEN = vec3f(1.14, 1.2, 0.8);
const AUTUMN = vec3f(0.235, 0.132, 0.036);
const FALLEN = vec3f(0.150, 0.108, 0.070);

fn grass(colour: vec3f, spot: Spot) -> vec3f {
  // Where many walk it is worn and yellow, and withers most. A lawn keeps some green all winter.
  let damp = soft(spot, 8, 41) + 0.4 * soft(spot, 2, 42) + 0.2 * soft(spot, 0.5, 43);
  let worn = smoothstep(0.07, 0.57, soft(spot, 64, 18) - 0.55 * damp);
  let fresh = colour * mix(vec3f(1), NEW_GREEN, 0.5 * spot.year.z);
  // Damp patches deepen the green of living blades. Dry stalks have their own colour.
  let turf = fresh * mix(vec3f(0.96, 0.99, 0.93), vec3f(1.3, 1.08, 0.74), worn);
  let grown = mix(turf, DRY_STALKS, spot.year.w * mix(0.55, 0.7, worn));
  return grown * grain_of_grass(spot) * (1 + 0.18 * damp);
}

fn grain_of_grass(spot: Spot) -> f32 {
  return (1 + 0.12 * soft(spot, 16, 15)) * (1 + 0.1 * soft(spot, 4, 16)) * (1 + 0.08 * soft(spot, 1, 17));
}

// Round heads, dark between them. Once their leaves are down one sees what lies under them.
fn bushes(colour: vec3f, spot: Spot) -> vec3f {
  let heads = mud(vec3f(spot.at / 4, 5.3), spot.pixel / 4);
  let round_heads = mix(1.12 - 0.62 * smoothstep(0.25, 0.75, heads.y), 0.86, smoothstep(0.15, 0.45, spot.pixel / 4));
  let green = colour * mix(vec3f(1), NEW_GREEN, 0.7 * spot.year.z);
  let leaves = mix(green, AUTUMN, 0.85 * spot.year.y);
  let light = mix(0.94, round_heads, 0.35 + 0.65 * spot.year.x) * (0.85 + 0.3 * heads.z);
  return mix(FALLEN, leaves, spot.year.x) * grain_of_grass(spot) * light;
}

// Whoever mows a pitch in stripes waters it as well.
fn turf(colour: vec3f, spot: Spot) -> vec3f {
  let mown = stripe(spot.own.x / 11, 0, 0.5, spot.fine.x / 11);
  let grown = mix(colour, DRY_STALKS, 0.5 * spot.year.w);
  return grown * (0.93 + 0.14 * mown) * (1 + 0.08 * soft(spot, 16, 19)) * (1 + 0.07 * soft(spot, 2, 20));
}

// Reeds stand all winter, as dry as straw.
fn marsh(colour: vec3f, spot: Spot) -> Ground {
  let wet = smoothstep(0.05, 0.22, soft(spot, 32, 21) + 0.4 * soft(spot, 8, 22));
  let grown = mix(colour * mix(vec3f(1), NEW_GREEN, 0.5 * spot.year.z), DRY_STALKS, 0.85 * spot.year.w);
  return level(grown * grain_of_grass(spot), 0.8 * wet, 1);
}

// A hard court is painted green, red or blue.
fn court(spot: Spot) -> vec3f {
  let paint = COURTS[min(u32(spot.chance * 4), 3)];
  return paint * (1 + 0.06 * soft(spot, 16, 23)) * (1 + 0.05 * soft(spot, 2, 24));
}

// Open water. From above it is as dark as a satellite sees it. Close by, whoever looks aslant at its waves sees the sky in
// them, as in the sea of a ball. So it gets lighter while a pixel becomes as small as a wave, between these two, in metres.
fn open_water(colour: vec3f, spot: Spot) -> vec3f {
  return mix(NEAR_WATER, colour, smoothstep(NEAR_WAVES.x, NEAR_WAVES.y, log2(spot.pixel)));
}
const NEAR_WATER = vec3f(0.030, 0.061, 0.094);
const NEAR_WAVES = log2(vec2f(0.017, 0.38));

// Clear water with a net of light on it.
fn pool(colour: vec3f, spot: Spot) -> vec3f {
  let net = mud(vec3f(spot.at / 2, 1.9), spot.pixel / 2).x;
  return colour * (1 + 0.3 * smoothstep(0.1, 0.02, net) * smoothstep(0.4, 0.1, spot.pixel / 2));
}

fn planks(colour: vec3f, spot: Spot) -> vec3f {
  // Boards lie across the way that a pier goes.
  let on = vec2f(spot.own.x / 0.3, spot.own.y / 4);
  let fine = spot.fine / vec2f(0.3, 4);
  let joints = max(stripe(on.x, 0, 0.09, fine.x), stripe(on.y, 0, 0.012, fine.y));
  let from_joint = abs(fract(on + 0.5 - vec2f(0.045, 0.006)) - 0.5) * vec2f(0.3, 4);
  let here = close_up(spot);
  let gaps = groove(here, from_joint.x, 0.027) * groove(here, from_joint.y, 0.048);
  let tone = by_cell(on, 9, fine.x);
  return colour * (0.86 + 0.28 * tone) * (1 - 0.45 * joints) * gaps * (1 + 0.1 * soft(spot, 16, 25)) * (1 + 0.07 * soft(spot, 4, 26))
    * grain_of_wood(here, spot.own, 0.3);
}

fn rails(colour: vec3f, spot: Spot) -> vec3f {
  let here = close_up(spot);
  let stones = colour * (1 + 0.12 * soft(spot, 4, 27)) * (1 + 0.12 * soft(spot, 0.5, 28)) * loose_stones(here, 0.05);
  let across = abs(spot.own.y);
  let sleepers = stripe(spot.own.x / 0.6, 0, 0.42, spot.fine.x / 0.6) * band(across, -1.3, 1.3, spot.fine.y);
  let steel = max(0.1, 0.6 * spot.fine.y);
  let two = band(across, 0.72 - steel / 2, 0.72 + steel / 2, spot.fine.y);
  // From close by the stones lie between the sleepers, and no longer on them. The wheels polish the top of a rail.
  let near = seen_as(0.05, here);
  let wood = DARK_WOOD * mix(vec3f(1), 1.25 * grain_of_wood(here, spot.own, 0.6), near);
  let polished = STEEL * mix(1, 0.6 + 0.75 * band(across, 0.69, 0.75, spot.fine.y), near);
  let bed = mix(stones, wood, mix(0.6, 1, near) * sleepers);
  return mix(bed, polished, mix(0.75, 1, near) * two * min(1, 0.16 / steel));
}

// The deck of a bridge: a street between two pavements, or a pavement by itself.
fn deck(colour: vec3f, spot: Spot) -> vec3f {
  if spot.wide < 6.5 { return paving(colour, spot); }
  var street = spot;
  street.wide = spot.wide - 2.4;
  let is_street = band(spot.own.y, -street.wide / 2, street.wide / 2, spot.fine.y);
  return mix(paving(colour, spot), asphalt(GROUND_COLOURS[ASPHALT], street), is_street);
}

// How much of the light of the street lamps falls on a spot at night, from 0 to 1, where no lamp stands by itself. `out` says
// how far those have come out that do. Until then a rule tells where they are, as `tools/gather/crowds.py` places them: along
// one side of a narrow street, and along both sides of a wide one.
fn lamps_over(look: u32, spot: Spot, out: f32) -> f32 {
  let is_street = look == ASPHALT || look == BRIDGE || look == ZEBRA;
  // Whatever people walk on lies beside a street, and has what is left of its light.
  if !is_street { return select(0.0, 0.07, look == PAVING || look == PIER || look == SPORTS_GROUND); }
  if out == 1 { return 0; }
  if spot.wide == 0 { return 0.3 * (1 - out); }
  let is_wide = spot.wide > 9;
  // From afar a street is one even band of light.
  let even = select(0.32, min(7.2 / spot.wide, 0.55), is_wide);
  // So it is at its ends too, because the next street begins there with lamps of its own.
  let to_end = min(spot.own.x, spot.long - spot.own.x) / LAMPS_APART;
  let is_even = max(smoothstep(0.08, 0.3, spot.pixel / LAMPS_APART), 1 - smoothstep(0.0, 0.5, to_end));
  if is_even == 1 { return even * (1 - out); }
  // The lamps hang over the outer edge of the street, and only the two closest to a spot reach it.
  let beside = spot.wide / 2 - 1;
  let before = (floor(spot.own.x / LAMPS_APART) - spot.own.x / LAMPS_APART) * LAMPS_APART;
  var sum = 0.0;
  for (var lamp = 0; lamp < 4; lamp += 1) {
    if lamp > 1 && !is_wide { break; }
    let side = select(-beside, beside, lamp > 1);
    let along = before + select(0.0, LAMPS_APART, (lamp & 1) == 1);
    sum += pool_under(LAMPS_HIGH, vec2f(spot.own.y - side, along));
  }
  return mix(min(sum, 1), even, is_even) * (1 - out);
}
const LAMPS_APART = 37.0;
const LAMPS_HIGH = 8.0;
