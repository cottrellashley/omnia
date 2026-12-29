// Shops at the foot of a front: wide panes between pillars, a door that lies back, a sign over each shop, and here and
// there a blind of cloth.
//
// From afar a shop is a few flat pieces, and each has the colour that it shows in the mean. For somebody who stands close,
// each pixel finds out what the eye meets on its way, as in walls-close.wgsl: a pane, the goods behind it, and the floor
// that they stand on. A blind of cloth comes far out of the wall and hides much of it, so it has one form for both.

// A shop, and what chance has given to it.
struct Shop {
  // How wide it is, in metres, and how far a spot lies from its middle.
  wide: f32,
  along: f32,
  // Three shares by chance, and a number that whatever stands in it goes by.
  chance: vec3f,
  number: i32,
}

// The shop that a front has so many metres along. About two and a half bays make one, and a whole number of shops fits
// between the corners.
fn shop_at(along: f32, on: OnWall) -> Shop {
  let bays = round(on.edge / on.cell.x);
  let wide = on.edge / max(round(bays / 2.4), 1);
  let which = floor(along / wide);
  let number = on.seed + 53 * on.side + i32(which);
  return Shop(wide, along - (which + 0.5) * wide, strewn(vec3i(i32(which), on.seed, 100 + on.side)), number);
}

// How much of the sky a pane shows with goods behind it.
const GLASS_OF_SHOP = 0.55;

// How high the panes begin, in metres, and where they end, as a share of the height that the shops take. Then where the
// sign begins and ends, and half of how much of its shop a pane and a sign are wide.
const SILL = 0.45;
const PANE_ENDS = 0.66;
const SIGN = vec2f(0.69, 0.88);
const PANE_WIDE = 0.44;
const SIGN_WIDE = 0.46;

fn with_shops(wall: Painted, on: OnWall) -> Painted {
  if on.floors.x < 4 || on.at.y > on.floors.x { return wall; }
  let shop = shop_at(on.at.x, on);
  let close = close_to(on);
  if close == 0 { return with_cloth(with_flat_shops(wall, on, shop), on); }
  let deep = with_deep_shops(wall, on, shop);
  if close == 1 { return with_cloth(deep, on); }
  return with_cloth(mixed(with_flat_shops(wall, on, shop), deep, close), on);
}

fn with_flat_shops(wall: Painted, on: OnWall, shop: Shop) -> Painted {
  let high = on.floors.x;
  let at = on.at.x / shop.wide;
  let wide = on.pixel.x / shop.wide;
  let known = 1 - lost(wide);
  let pane = stripe(at, 0.5 - PANE_WIDE, 0.5 + PANE_WIDE, wide) * band(on.at.y, SILL, PANE_ENDS * high, on.pixel.y);
  let bars = pane * stripe(on.at.x / 1.5, 0, 0.05, on.pixel.x / 1.5);
  let sign = stripe(at, 0.5 - SIGN_WIDE, 0.5 + SIGN_WIDE, wide) * band(on.at.y, SIGN.x * high, SIGN.y * high, on.pixel.y);

  let foot = band(on.at.y, on.walls.x - 1, high - 0.5, on.pixel.y);
  let front = covered_by(wall, front_of(on), foot);
  // What is shown behind the panes makes them lighter than a window, and hides some of the sky in them.
  var colour = mix(front.colour, vec3f(0.105, 0.095, 0.085), pane);
  colour = mix(colour, front.colour, bars);
  colour = mix(colour, mix(vec3f(0.14, 0.13, 0.13), sign_of(shop.chance.x), known), 0.9 * sign);
  let clear = pane * (1 - bars);
  let gives = light_of(shop) * (clear + 0.3 * sign * step_of(shop.chance.x, 0.5, known)) * mix(0.75, step(0.25, shop.chance.z), known);
  let open = front.open * (1 - 0.35 * clear);
  return Painted(colour, max(front.glass, GLASS_OF_SHOP * clear), front.gives + gives, open, front.lamp * (1 - 0.3 * clear));
}

// What the pillars of a shop are made of, and the wall under its panes.
fn front_of(on: OnWall) -> vec3f {
  return mix(on.colour, stone_beside(on.colour), 0.4) * 0.8;
}

// The light of a shop at night. Three of four leave a lamp on.
fn light_of(shop: Shop) -> vec3f {
  return mix(vec3f(1, 0.8, 0.54), vec3f(0.85, 0.93, 1), step(0.7, shop.chance.x));
}

// Whether a share by chance is over a limit. Where the eye has lost the single pieces, it is how many of them are.
fn step_of(share: f32, limit: f32, known: f32) -> f32 {
  return mix(1 - limit, step(limit, share), known);
}

// Most signs are dark or of the colour of stone, and one in five is red, blue or green.
fn sign_of(share: f32) -> vec3f {
  if share > 0.93 { return vec3f(0.05, 0.13, 0.22); }
  if share > 0.86 { return vec3f(0.36, 0.05, 0.04); }
  if share > 0.8 { return vec3f(0.04, 0.14, 0.09); }
  return select(vec3f(0.08, 0.08, 0.085), vec3f(0.35, 0.32, 0.28), share > 0.45);
}

// How far the panes lie back in the wall, the goods behind them, and the wall behind the goods, in metres. Then half of how
// wide a door is with its frame, and how far it lies back.
const PANE = 0.14;
const GOODS = 0.62;
const SHOWN = 1.25;
const DOOR = 0.62;
const DOOR_BACK = 0.85;

fn with_deep_shops(wall: Painted, on: OnWall, shop: Shop) -> Painted {
  let high = on.floors.x;
  let at = vec2f(shop.along, on.at.y);
  let stone = stone_there(front_of(on), on);
  var result = covered_by(wall, stone, band(on.at.y, on.walls.x - 1, high - 0.5, on.pixel.y));
  let is_lit = step(0.25, shop.chance.z);

  // The door takes one end of the opening, and the panes the rest.
  let end = select(-1.0, 1.0, fract(7 * shop.chance.z) > 0.5);
  let half = PANE_WIDE * shop.wide;
  let door = vec2f(DOOR, PANE_ENDS * high / 2);
  let panes = vec2f(half - DOOR, (PANE_ENDS * high - SILL) / 2);
  result = with_door(result, at - vec2f(end * (half - DOOR), door.y), door, is_lit, on, shop);
  result = with_panes(result, at - vec2f(-end * DOOR, SILL + panes.y), panes, is_lit, on, shop);

  // Under the panes the wall has a field that lies a little back.
  let field = at - vec2f(-end * DOOR, SILL / 2);
  let rim = in_box(field, vec2f(panes.x - 0.12, 0.12), on.pixel) - in_box(field, vec2f(panes.x - 0.12, 0.12) - max(0.012, on.pen), on.pixel);
  result.colour *= 1 - 0.45 * rim;

  // Half of a pillar stands at each end of the shop, with a foot and a head.
  let nearer = vec2f(at.x - select(-0.5, 0.5, at.x > 0) * shop.wide, at.y);
  let wide = (0.5 - PANE_WIDE - 0.012) * shop.wide;
  let top = PANE_ENDS * high;
  let pillar = Block(vec2f(0, top / 2), vec2f(wide, top / 2), 0.09);
  result = with_block(shaded_by(result, nearer, pillar, 1, on), nearer, pillar, stone, 1, on);
  result = with_block(result, nearer, Block(vec2f(0, 0.2), vec2f(wide + 0.03, 0.2), 0.13), stone * 0.95, 1, on);
  result = with_block(result, nearer, Block(vec2f(0, top - 0.09), vec2f(wide + 0.04, 0.09), 0.16), stone * 1.05, 1, on);

  // The sign lies on the beam over the panes, and a ledge over it runs along all shops of the front.
  let ledge = Block(vec2f(0, 0.905 * high), vec2f(1000, 0.045), 0.26);
  let sign = Block(vec2f(0, (SIGN.x + SIGN.y) / 2 * high), vec2f(SIGN_WIDE * shop.wide, (SIGN.y - SIGN.x) / 2 * high), 0.1);
  let written = writing(at + sign.out * on.behind - sign.middle, sign.half, on, shop);
  let board = sign_of(shop.chance.x);
  let letters = select(vec3f(0.62, 0.55, 0.4), vec3f(0.05, 0.05, 0.055), grey_in(board) > 0.2);
  result = with_block(shaded_by(result, at, sign, 1, on), at, sign, mix(board, letters, written), 1, on);
  result.gives += light_of(shop) * 0.3 * is_lit * step(0.5, shop.chance.x) * in_box(at + sign.out * on.behind - sign.middle, sign.half, on.pixel);
  result = shaded_by(result, at, ledge, 1, on);
  return with_block(result, at, ledge, stone * 1.08, 1, on);
}

fn grey_in(colour: vec3f) -> f32 {
  return dot(colour, vec3f(0.3, 0.6, 0.1));
}

// The panes of a shop with what is shown behind them. `off` is how far from the middle of the opening the eye goes in.
fn with_panes(wall: Painted, off: vec2f, half: vec2f, is_lit: f32, on: OnWall, shop: Shop) -> Painted {
  let hole = in_box(off, half, on.pixel);
  let round = in_box(off, half + on.pen, on.pixel);
  if round == 0 { return wall; }
  let sides = niche(off, half, PANE, on);
  // A frame goes round the panes. Bars part them every metre and a half, and one bar lies across.
  let at_pane = off - PANE * on.behind;
  let parts = max(round_to(half.x / 0.75), 1);
  let each = 2 * half.x / parts;
  let lies = half.y - 0.55;
  let clear = in_box(at_pane, half - 0.05, on.pixel) * stripe((at_pane.x + half.x) / each, 0.025 / each, 1 - 0.025 / each, on.pixel.x / each)
    * (1 - band(at_pane.y, lies - 0.025, lies + 0.025, on.pixel.y));
  let lights = min(clear, sides.through);
  let seen = on_show(off, half, is_lit, on, shop);
  let frame = mix(vec3f(0.07, 0.07, 0.07), sign_of(shop.chance.x), 0.5);

  let way = way_to_lamp(on);
  let reaches = in_box(off + PANE * (way - on.behind), half, on.pixel + 0.01);
  var result = wall;
  result.colour = wall.colour * (1 - hole + 0.9 * sides.side + 1.1 * sides.floor) + frame * (sides.through - lights) + seen.colour * lights;
  result.lamp = wall.lamp * (1 - hole) + lamp_on_side(vec2f(sign(on.behind.x), 0), on) * sides.side
    + lamp_on_side(vec2f(0, 1), on) * reaches * sides.floor + reaches * (sides.through - lights) + seen.lamp * lights;
  result.glass = wall.glass * (1 - hole) + seen.glass * lights;
  result.gives = wall.gives * (1 - hole) + seen.gives * lights;
  result.open = mix(wall.open, 0.65, hole);
  let rims = in_box(at_pane, half - 0.05 + on.pen, on.pixel) - in_box(at_pane, half - 0.05, on.pixel);
  let line = (round - hole) * line_at_an_edge(0.4, on.pen) + 0.7 * min(rims, sides.through) * line_at_an_edge(0.06, on.pen);
  return covered_by(result, vec3f(0), line * on.inked);
}

fn round_to(many: f32) -> f32 {
  return floor(many + 0.5);
}

// What the eye meets behind the panes: the goods, or past them the floor, the wall at the back, or one end.
fn on_show(off: vec2f, half: vec2f, is_lit: f32, on: OnWall, shop: Shop) -> Painted {
  let into = vec2f(on.behind.x, max(on.behind.y, 0.05));
  let to_floor = (off.y + half.y) / into.y;
  let to_end = (half.x + sign(into.x) * off.x) / max(abs(into.x), 0.001);
  let to_back = min(SHOWN, to_end);
  // Where the floor meets the back is a pixel that holds some of both.
  let floors = saturate((to_back - to_floor) * into.y / on.pixel.y + 0.5);
  let boards = 0.9 + 0.2 * strewn(vec3i(i32(floor((off.x - to_floor * into.x) / 0.14)), shop.number, 3)).x;
  let ground = mix(vec3f(0.2, 0.13, 0.08), vec3f(0.3, 0.28, 0.25), step(0.5, shop.chance.y)) * mix(boards, 1, lost(on.pixel.x / 0.14));
  let back = mix(vec3f(0.3, 0.27, 0.23), sign_of(fract(3 * shop.chance.x)) + 0.03, 0.55) * select(1.0, 0.7, to_end < SHOWN);
  let deep = min(to_floor, to_back);

  let at = off - GOODS * into;
  let goods = goods_at(vec2f(at.x, at.y + half.y), half.x, on, shop);
  let depth = mix(deep, GOODS, goods.a);
  let way = way_to_lamp(on);
  let reaches = in_box(off + depth * (way - on.behind), half, on.pixel + 0.03 * depth);
  let colour = mix(mix(back, ground, floors), goods.rgb, goods.a);
  // Little of the sky comes in to them by day. At night the lamp of the shop hangs over them.
  let gives = light_of(shop) * is_lit * (0.55 + 2.8 * colour) * mix(1, 0.75, goods.a);
  // The pane before them shows some of the sky, and more of it in two streaks.
  let streak = sky_in_pane(off - PANE * into, 3.1, shop.chance.x, on.pixel.x);
  let shown = colour * mix(0.34, 0.64, reaches);
  return Painted(mix(shown, BRIGHT_SKY, 0.5 * streak), GLASS_OF_SHOP, gives, 1, reaches);
}

// The goods in a shop window: chests, vases and figures that wear clothes, each on a place of its own. `at` counts from the
// middle of the floor. The last number says how much of a pixel they cover.
fn goods_at(at: vec2f, half: f32, on: OnWall, shop: Shop) -> vec4f {
  let every = 0.68;
  let place = floor(at.x / every);
  let one = strewn(vec3i(i32(place), shop.number, 41));
  let middle = (place + 0.5 + 0.2 * (one.z - 0.5)) * every;
  if one.y < 0.2 || abs(middle) > half - 0.3 { return vec4f(0); }
  let aside = at.x - middle;
  let hue = fract(5 * one.x + one.z);
  var colour = mix(vec3f(0.44, 0.37, 0.29), vec3f(0.1, 0.14, 0.2), step(0.4, hue));
  colour = mix(colour, vec3f(0.36, 0.08, 0.06), step(0.72, hue));
  // A figure stands on a thin pole: a dress, shoulders, and a head.
  if shop.chance.y < 0.5 && one.y > 0.45 {
    let tall = 1.05 + 0.2 * one.x;
    let up = at.y / tall;
    let wide = 0.17 + 0.06 * cos(8.2 * (up - 0.28)) - 0.1 * smoothstep(0.93, 1.02, up);
    let dress = band(aside, -wide, wide, on.pixel.x) * band(at.y, 0.3 * tall, tall, on.pixel.y);
    let pole = band(aside, -0.015, 0.015, on.pixel.x) * band(at.y, 0, 0.3 * tall, on.pixel.y);
    let head = saturate((0.1 - length(vec2f(aside, 0.8 * (at.y - tall - 0.13)))) / on.pixel.y + 0.5);
    let skin = vec3f(0.42, 0.36, 0.3);
    return vec4f(mix(mix(skin, colour, dress), vec3f(0.08), pole * (1 - dress)), saturate(dress + pole + head));
  }
  // A vase is round, and a chest has square corners and a lid.
  let tall = 0.28 + 0.75 * one.x * one.x;
  let up = saturate(at.y / tall);
  let is_vase = fract(9 * one.x) > 0.6;
  let wide = select(0.16 + 0.1 * one.z, 0.05 + 0.13 * sqrt(sin(PI_HERE * mix(0.12, 0.97, up))), is_vase);
  let shown = band(aside, -wide, wide, on.pixel.x) * band(at.y, 0, tall, on.pixel.y);
  let lid = band(at.y, tall - 0.06, tall - 0.045, on.pixel.y) * select(1.0, 0.0, is_vase);
  let turned = 1 - 0.35 * smoothstep(0.2, 1, aside / wide);
  return vec4f(colour * turned * (1 - 0.5 * lid), shown);
}
const PI_HERE = 3.14159;

// A door at the back of a deep niche, with the pavement going in to it. `off` is how far from the middle of the niche the eye
// goes in.
fn with_door(wall: Painted, off: vec2f, half: vec2f, is_lit: f32, on: OnWall, shop: Shop) -> Painted {
  let hole = in_box(off, half, on.pixel);
  let round = in_box(off, half + on.pen, on.pixel);
  if round == 0 { return wall; }
  let sides = niche(off, half, DOOR_BACK, on);
  let at = off - DOOR_BACK * on.behind;
  // Two panes, one over the door and one in it, over a plate that shoes do not harm.
  let up = at.y + half.y;
  let pane = band(abs(at.x), 0, half.x - 0.13, on.pixel.x) * (band(up, 0.38, 2.12, on.pixel.y) + band(up, 2.3, 2 * half.y - 0.08, on.pixel.y));
  let lights = min(pane, sides.through);
  let handle = band(at.x, half.x - 0.25, half.x - 0.215, on.pixel.x) * band(up, 0.95, 1.3, on.pixel.y) * sides.through;
  let frame = mix(vec3f(0.07, 0.07, 0.07), sign_of(shop.chance.x), 0.5);

  let way = way_to_lamp(on);
  let reaches = in_box(off + DOOR_BACK * (way - on.behind), half, on.pixel + 0.02);
  // How far in the floor and the side are met decides whether the lamp still reaches them.
  let to_floor = clamp((off.y + half.y) / max(on.behind.y, 0.05), 0, DOOR_BACK);
  let on_floor = in_box(off + to_floor * (way - on.behind), half + vec2f(0, 0.05), on.pixel + 0.02);
  let shines = light_of(shop) * is_lit;
  let ends = vec3f(0.05, 0.053, 0.058);
  let glass = mix(vec3f(0.03, 0.032, 0.035), BRIGHT_SKY, 0.7 * sky_in_pane(at, 2.6, shop.chance.y, on.pixel.x));
  var result = wall;
  result.colour = wall.colour * (1 - hole) + vec3f(0.2, 0.19, 0.18) * sides.floor + ends * sides.side
    + mix(frame, vec3f(0.5, 0.36, 0.14), handle) * (sides.through - lights) + glass * lights;
  result.colour = mix(result.colour, vec3f(0.5, 0.36, 0.14), handle * lights / max(hole, 0.001));
  result.lamp = wall.lamp * (1 - hole) + lamp_on_side(vec2f(0, 1), on) * on_floor * sides.floor
    + lamp_on_side(vec2f(sign(on.behind.x), 0), on) * sides.side + reaches * sides.through;
  result.glass = wall.glass * (1 - hole) + 0.8 * lights + 0.6 * sides.side;
  result.gives = wall.gives * (1 - hole) + shines * (0.7 * lights + 0.5 * sides.side + 0.1 * sides.floor);
  result.open = mix(wall.open, 0.5, hole);
  let rims = max(in_box(at, half + on.pen, on.pixel) - in_box(at, half, on.pixel), 0) * hole;
  let line = (round - hole) * line_at_an_edge(DOOR_BACK, on.pen) + 0.6 * rims * line_at_an_edge(0.3, on.pen);
  return covered_by(result, vec3f(0), line * on.inked);
}

// The writing on a sign: a word or two in block letters, which chance has put together. `off` counts from the middle of the
// sign.
fn writing(off: vec2f, half: vec2f, on: OnWall, shop: Shop) -> f32 {
  let high = 0.95 * half.y;
  let wide = 0.62 * high;
  let every = wide + 0.3 * high;
  let reaches = min((0.35 + 0.5 * shop.chance.z) * half.x, 5 * every);
  let many = floor(2 * reaches / every);
  let along = off.x / every + many / 2;
  let which = floor(along);
  if which < 0 || which >= many || abs(off.y) > high { return 0; }
  let one = strewn(vec3i(i32(which), shop.number, 77));
  // Here and there a gap parts two words.
  if one.y > 0.88 && which > 1 && which < many - 2 { return 0; }
  // Every second letter is a vowel, so each word sounds like a name.
  let strokes = letter(u32(one.x * 8), fract(which / 2) > 0.25);
  let place = vec2f((along - which - 0.5) * every / wide, off.y / high);
  let pixel = on.pixel / vec2f(wide, high);
  let thick = 0.2;
  let left = band(place.x, -0.5, -0.5 + thick, pixel.x);
  let right = band(place.x, 0.5 - thick, 0.5, pixel.x);
  let across = band(place.x, -0.5, 0.5, pixel.x);
  let lower = band(place.y, -0.5, 0.05, pixel.y);
  let upper = band(place.y, -0.05, 0.5, pixel.y);
  let flat = 0.62 * thick;
  var ink = 0.0;
  ink = max(ink, stroke_in(strokes, 0) * across * band(place.y, 0.5 - flat, 0.5, pixel.y));
  ink = max(ink, stroke_in(strokes, 1) * across * band(place.y, -flat / 2, flat / 2, pixel.y));
  ink = max(ink, stroke_in(strokes, 2) * across * band(place.y, -0.5, -0.5 + flat, pixel.y));
  ink = max(ink, stroke_in(strokes, 3) * left * upper);
  ink = max(ink, stroke_in(strokes, 4) * left * lower);
  ink = max(ink, stroke_in(strokes, 5) * right * upper);
  ink = max(ink, stroke_in(strokes, 6) * right * lower);
  // Where an upright stroke runs into two that lie, or a letter is open on one side, its corners are round.
  let bend = vec2f(0.34, 0.21);
  let past = max(abs(place) - 0.5 + bend, vec2f(0)) / bend;
  let round = saturate((1 - length(past)) * bend.y / pixel.y + 0.5);
  if !is_square(strokes) { ink = min(ink, round); }
  return max(ink, stroke_in(strokes, 7) * band(place.x, -thick / 2, thick / 2, pixel.x) * saturate(lower + upper));
}

// The strokes of a letter, one bit for each: three that lie, from the upper one down, the upper and the lower half of the
// left one and of the right one, and one in the middle.
fn letter(which: u32, is_vowel: bool) -> u32 {
  // A, E, O, I, then U, A, E, O. And C, H, L, P, then S, T, F, L.
  let vowels = select(0x807D1F7Bu, 0x7D1F7B7Cu, which > 3);
  let others = select(0x3B1C7A1Du, 0x1C1B814Fu, which > 3);
  return (select(others, vowels, is_vowel) >> (8 * (which & 3))) & 0xff;
}

// E, F, H, I, L and T have square corners. All others are bent somewhere.
fn is_square(strokes: u32) -> bool {
  return strokes == 0x1f || strokes == 0x1b || strokes == 0x7a || strokes == 0x80 || strokes == 0x1c || strokes == 0x81;
}

fn stroke_in(strokes: u32, which: u32) -> f32 {
  return f32((strokes >> which) & 1);
}

// A blind of cloth: how far it comes out of the wall, how far it falls on that way, and how long the flap is that hangs from
// its front, in metres. It begins right under the sign.
const CLOTH_OUT = 1.15;
const CLOTH_FALLS = 0.85;
const FLAP = 0.24;
const CLOTH_BEGINS = 0.675;

// What a straight way out of the wall meets of the blinds.
struct Met {
  // How much of a pixel lies on the slope of one, and on its flap.
  slope: f32,
  flap: f32,
  // How far out that is, and the shop that it belongs to.
  far: f32,
  shop: Shop,
}

// `way` says how far the way moves along the wall and up, for each metre that it goes out.
fn met_cloth(way: vec2f, pixel: vec2f, on: OnWall) -> Met {
  let top = CLOTH_BEGINS * on.floors.x;
  let steep = max(way.y, 0) + CLOTH_FALLS / CLOTH_OUT;
  let far = (top - on.at.y) / steep;
  let meets = clamp(far, 0, CLOTH_OUT);
  let shop = shop_at(on.at.x + meets * way.x, on);
  let wide = pixel.x / shop.wide;
  let is_one = step_of(shop.chance.y, 0.72, 1 - lost(wide)) * stripe(shop.along / shop.wide + 0.5, 0.045, 0.955, wide);
  // The flap ends in arcs.
  let arc = abs(sin(PI_HERE * shop.along / 0.3));
  let long = FLAP * (1 - 0.22 * mix(1 - sqrt(arc), 0.24, lost(pixel.x / 0.3)));
  let hangs = on.at.y + CLOTH_OUT * max(way.y, 0);
  return Met(
    is_one * band(far, 0, CLOTH_OUT, pixel.y / steep),
    is_one * band(hangs, top - CLOTH_FALLS - long, top - CLOTH_FALLS, pixel.y),
    meets,
    shop,
  );
}

fn with_cloth(wall: Painted, on: OnWall) -> Painted {
  var result = wall;
  if on.lamp.z > 0 {
    let shade = met_cloth(way_to_lamp(on), on.pixel + 0.02, on);
    result.lamp *= 1 - saturate(shade.slope + shade.flap);
  }
  let met = met_cloth(on.behind, on.pixel, on);
  let much = saturate(met.slope + met.flap);
  if much == 0 { return result; }
  // One in three has stripes that run down it.
  let dye = cloth_of(met.shop.chance.y);
  let runs = stripe(met.shop.along / 0.6, 0, 0.5, on.pixel.x / 0.6) * step(0.62, met.shop.chance.z);
  var colour = mix(dye, vec3f(0.5, 0.47, 0.41), runs);
  // Its folds hang from the wall to the front.
  colour *= 1 + 0.07 * sin(met.shop.along * 9 + 4 * met.shop.chance.x) * (1 - lost(on.pixel.x / 0.7));
  let flap = met.flap / much;
  // How squarely the lamp meets the slope, against how it meets the wall. The flap hangs as the wall stands.
  let faces = normalize(vec2f(CLOTH_OUT, CLOTH_FALLS));
  let lamp = saturate(dot(faces, on.lamp.yz) / max(on.lamp.z, 0.15));
  let drawn = Painted(colour * mix(1.12, 0.94, flap), 0, vec3f(0), 1, mix(lamp, 1, flap));
  result = mixed(result, drawn, much);
  // A line runs along its front, and one down each side.
  let front = band(met.far, CLOTH_OUT - 1.5 * on.pen, CLOTH_OUT, on.pixel.y) * (1 - flap);
  let side = band(abs(met.shop.along), 0.455 * met.shop.wide - on.pen, 0.455 * met.shop.wide, on.pixel.x);
  return covered_by(result, vec3f(0), much * max(0.5 * front, side) * line_at_an_edge(CLOTH_OUT, max(on.pen, 0.001)) * on.inked);
}

fn cloth_of(share: f32) -> vec3f {
  if share > 0.93 { return vec3f(0.42, 0.4, 0.36); }
  return select(vec3f(0.05, 0.11, 0.08), vec3f(0.3, 0.06, 0.05), share > 0.82);
}
