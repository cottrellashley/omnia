// What the sorts of cover on a ground look like close by, one function for each in the list of grounds.ts. All of them
// stay in the wash of one colour, with a grain that lies on the ground and moves with it. No line of them is finer than a
// pixel: each goes over into its mean before that.

// What a look is told of a spot.
struct Spot {
  // Where it lies on the pattern of the ground, in metres. The same spot has the same place in every piece of cover, so two
  // that lie over each other show one pattern. It comes again after 6,144 m.
  at: vec2f,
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
  // A number from 0 to 1 that the piece has by chance.
  chance: f32,
}

struct Ground {
  // How much of the light it throws back.
  colour: vec3f,
  gloss: f32,
  // How much of the spot it covers. What lies under it shows through the rest.
  much: f32,
}

fn ground_at(look: u32, spot: Spot) -> Ground {
  let colour = colour_of_ground(look);
  switch look {
    case PAVING: { return dry(paving(colour, spot)); }
    case ASPHALT: { return dry(asphalt(colour, spot)); }
    case SOIL, FIELD, GRAVEL: { return dry(earth(colour, spot)); }
    case SAND: { return dry(sand(colour, spot)); }
    case ROCK: { return dry(rock(colour, spot)); }
    case GRASS: { return dry(grass(colour, spot)); }
    case SCRUB, WOOD: { return dry(bushes(colour, spot)); }
    case TURF: { return dry(turf(colour, spot)); }
    case MARSH: { return marsh(colour, spot); }
    case SPORTS_GROUND: { return dry(court(spot)); }
    case WATER: { return Ground(colour, 0.9 - 0.35 * strokes_of_wind(spot), 1); }
    case POOL: { return Ground(pool(colour, spot), 0.3, 1); }
    case PIER: { return dry(planks(colour, spot)); }
    case RAILS: { return dry(rails(colour, spot)); }
    case BRIDGE: { return dry(deck(colour, spot)); }
    case ZEBRA: { return Ground(colour, 0, stripe(spot.own.x / 1.17, 0.26, 0.74, spot.fine.x / 1.17)); }
    default: { return dry(colour * (1 + 0.08 * soft(spot, 16, 0))); }
  }
}

fn dry(colour: vec3f) -> Ground {
  return Ground(colour, 0, 1);
}

// Soft hills of so many metres, from about -1 to 1. A size is a power of 2 up to 1,024, so that they close where the
// pattern of the ground comes again. Each `sort` has hills of its own. Nothing is read of hills that no pixel can show.
fn soft(spot: Spot, size: f32, sort: f32) -> f32 {
  if spot.pixel > SMALLEST * size { return 0; }
  return hills(vec3f(spot.at / size, 1.37 * sort + 0.21), spot.pixel / size).w;
}

// Darker and lighter by chance, one number for each cell of a grid. Cells that are too small show their mean.
fn by_cell(cell: vec2f, sort: i32, pixel: f32) -> f32 {
  return mix(strewn(vec3i(vec2i(floor(cell)), sort)).x, 0.5, smoothstep(0.35, 1, pixel));
}

const SLAB = 1.55;

fn paving(colour: vec3f, spot: Spot) -> vec3f {
  let on = spot.own / SLAB;
  let fine = spot.fine / SLAB;
  let joints = max(stripe(on.x, 0, 0.035, fine.x), stripe(on.y, 0, 0.035, fine.y));
  let tone = by_cell(on, 7, max(fine.x, fine.y));
  var worn = (1 + 0.11 * soft(spot, 16, 1)) * (1 + 0.07 * soft(spot, 4, 2));
  // Here and there somebody has spilt something, or a new stretch was laid.
  worn *= 1 - 0.16 * smoothstep(0.35, 0.6, soft(spot, 32, 3));
  return colour * worn * (0.88 + 0.24 * tone) * (1 - 0.33 * joints);
}

fn asphalt(colour: vec3f, spot: Spot) -> vec3f {
  // Each street has its own age. Old asphalt is lighter.
  var tone = 0.84 + 0.36 * spot.chance;
  tone *= (1 + 0.07 * soft(spot, 16, 4)) * (1 + 0.05 * soft(spot, 2, 5));
  // Where it was opened, it was closed again with new.
  tone *= 1 - 0.17 * smoothstep(0.42, 0.5, soft(spot, 8, 6)) * smoothstep(1.2, 0.5, spot.pixel);
  if spot.wide == 0 { return colour * tone; }
  let across = abs(spot.own.y);
  let half_way = spot.wide / 2;
  // The gutter along the kerb is dark.
  tone *= 1 - 0.18 * smoothstep(half_way - 0.75, half_way - 0.25, across);
  let street = colour * tone;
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
  return colour * grain * mix(vec3f(1), vec3f(0.86, 0.9, 0.96), smoothstep(0.2, 0.7, soft(spot, 64, 10)));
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

fn grass(colour: vec3f, spot: Spot) -> vec3f {
  let grain = (1 + 0.22 * soft(spot, 16, 15)) * (1 + 0.17 * soft(spot, 4, 16)) * (1 + 0.12 * soft(spot, 1, 17));
  // Where many walk it is worn and yellow.
  return colour * grain * mix(vec3f(1), vec3f(1.28, 1.08, 0.78), 0.6 * smoothstep(0.1, 0.65, soft(spot, 64, 18)));
}

// Round heads, dark between them.
fn bushes(colour: vec3f, spot: Spot) -> vec3f {
  let heads = mud(vec3f(spot.at / 4, 5.3), spot.pixel / 4);
  let round_heads = mix(1.12 - 0.62 * smoothstep(0.25, 0.75, heads.y), 0.86, smoothstep(0.15, 0.45, spot.pixel / 4));
  return grass(colour, spot) * round_heads * (0.85 + 0.3 * heads.z);
}

fn turf(colour: vec3f, spot: Spot) -> vec3f {
  let mown = stripe(spot.own.x / 11, 0, 0.5, spot.fine.x / 11);
  return colour * (0.93 + 0.14 * mown) * (1 + 0.08 * soft(spot, 16, 19)) * (1 + 0.07 * soft(spot, 2, 20));
}

fn marsh(colour: vec3f, spot: Spot) -> Ground {
  let wet = smoothstep(0.05, 0.22, soft(spot, 32, 21) + 0.4 * soft(spot, 8, 22));
  return Ground(grass(colour, spot), 0.8 * wet, 1);
}

// A hard court is painted green, red or blue.
fn court(spot: Spot) -> vec3f {
  let paint = colour_of_court(min(u32(spot.chance * 4), 3));
  return paint * (1 + 0.06 * soft(spot, 16, 23)) * (1 + 0.05 * soft(spot, 2, 24));
}

// How light the water is, from 0 to 1: wide fields where the wind lies on it, and long strokes in its way. The two ways are
// square to each other, and both close where the pattern of the ground comes again.
fn strokes_of_wind(spot: Spot) -> f32 {
  let wind = vec2f(2 * spot.at.x + spot.at.y, 2 * spot.at.y - spot.at.x);
  let pixel = 2.24 * spot.pixel;
  let fields = hills(vec3f(wind / vec2f(4096, 1024), 0.4), pixel / 1024).w;
  let long = hills(vec3f(wind / vec2f(1024, 128), 2.3), pixel / 128).w;
  let short = hills(vec3f(wind / vec2f(128, 16), 4.1), pixel / 16).w;
  let light = smoothstep(-0.35, 0.55, fields + 0.55 * long);
  return saturate(0.12 + 0.55 * light + 0.3 * smoothstep(0.16, 0.3, long) + 0.22 * smoothstep(0.25, 0.42, short));
}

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
  let tone = by_cell(on, 9, fine.x);
  return colour * (0.86 + 0.28 * tone) * (1 - 0.45 * joints) * (1 + 0.1 * soft(spot, 16, 25)) * (1 + 0.07 * soft(spot, 4, 26));
}

fn rails(colour: vec3f, spot: Spot) -> vec3f {
  let stones = colour * (1 + 0.12 * soft(spot, 4, 27)) * (1 + 0.12 * soft(spot, 0.5, 28));
  let across = abs(spot.own.y);
  let sleepers = stripe(spot.own.x / 0.6, 0, 0.42, spot.fine.x / 0.6) * band(across, -1.3, 1.3, spot.fine.y);
  let steel = max(0.1, 0.6 * spot.fine.y);
  let two = band(across, 0.72 - steel / 2, 0.72 + steel / 2, spot.fine.y);
  return mix(mix(stones, DARK_WOOD, 0.6 * sleepers), STEEL, 0.75 * two * min(1, 0.16 / steel));
}

// The deck of a bridge: a street between two pavements, or a pavement by itself.
fn deck(colour: vec3f, spot: Spot) -> vec3f {
  if spot.wide < 6.5 { return paving(colour, spot); }
  var street = spot;
  street.wide = spot.wide - 2.4;
  let is_street = band(spot.own.y, -street.wide / 2, street.wide / 2, spot.fine.y);
  return mix(paving(colour, spot), asphalt(colour_of_ground(ASPHALT), street), is_street);
}

// How much of the light of the street lamps falls on a spot at night, from 0 to 1. Lamps stand on both sides of a way in
// turn, and each lights a round patch under it. No source says where they stand, so one rule serves for every street.
fn lamps_over(look: u32, spot: Spot) -> f32 {
  let is_street = look == ASPHALT || look == BRIDGE || look == ZEBRA;
  // Whatever people walk on lies beside a street, and has what is left of its light.
  if !is_street { return select(0.0, 0.07, look == PAVING || look == PIER || look == SPORTS_GROUND); }
  if spot.wide == 0 { return 0.3; }
  let along = spot.own.x / LAMPS_APART;
  let beside = spot.wide / 2 - 0.6;
  var sum = 0.0;
  for (var next = -1.0; next <= 1; next += 1) {
    let lamp = round(along) + next;
    let side = select(-beside, beside, fract(lamp / 2) == 0);
    let far = vec2f((along - lamp) * LAMPS_APART, spot.own.y - side) / LAMPS_HIGH;
    sum += pow(1 + dot(far, far), -1.5);
  }
  // From afar a street is one even band of light.
  let even = min(3.1416 * LAMPS_HIGH * LAMPS_HIGH / (LAMPS_APART * max(spot.wide, 8)), 0.8);
  return mix(min(sum, 1), even, smoothstep(0.12, 0.5, spot.pixel / LAMPS_APART));
}
const LAMPS_APART = 24.0;
const LAMPS_HIGH = 6.0;
