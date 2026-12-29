// What the sorts of ground look like that people work: fields and gardens, with what lies between them. All of them share
// this one shader, because a picture of farmed land shows many of them at once.
//
// Each piece says which way its rows run. Rows are counted on the pattern of the ground and not on the piece. So the rows of
// a field go on from page to page, and stay where they are when a finer page comes. What is too fine for the pixels goes
// over into its mean, and closer by there is always something finer: strips, then rows, then single plants and clods.

// After so many metres the pattern of the ground comes again, and the finer one.
const WIDE = 6144.0;
const NEAR = 96.0;

fn worked(look: u32, spot: Spot) -> Ground {
  switch look {
    case GREEN_CORN: { return corn(GREEN_CROP, 0.0, spot); }
    case RIPE_CORN: { return corn(RIPE_CROP, 0.0, spot); }
    case GREEN_CORN_WITH_TRACKS: { return corn(GREEN_CROP, 1.0, spot); }
    case RIPE_CORN_WITH_TRACKS: { return corn(RIPE_CROP, 1.0, spot); }
    case RAPE: { return corn(RAPE_CROP, 1.0, spot); }
    case PLOUGHED: { return ploughed(spot, 1); }
    case HAY: { return hay(HAY_CROP, spot); }
    case STUBBLE: { return hay(STUBBLE_CROP, spot); }
    case MEADOW: { return meadow(MEADOW_GRASS, 0, spot); }
    case FALLOW: { return meadow(FALLOW_GRASS, 1, spot); }
    case WINTER_STRIPS: { return strips(vec4u(0, 0, 1, 2), 13, 5, spot); }
    case SPRING_STRIPS: { return strips(vec4u(3, 3, 4, 2), 13, 5, spot); }
    case FALLOW_STRIPS: { return strips(vec4u(5, 6, 5, 6), 13, 5, spot); }
    case NARROW_GREEN: { return strips(vec4u(3, 3, 4, 0), 18, 7, spot); }
    case NARROW_RIPE: { return strips(vec4u(0, 0, 1, 3), 18, 7, spot); }
    case NARROW_SOIL: { return strips(vec4u(6, 6, 5, 3), 18, 7, spot); }
    case GARDEN: { return garden(spot); }
    case BARE_PLOT: { return plot(spot); }
    case PADDY: { return paddy(0.14, spot); }
    case WET_PADDY: { return paddy(0.72, spot); }
    case VINES: { return vines(spot); }
    case HEDGE: { return hedge(spot); }
    default: { return track(spot); }
  }
}

// How far a spot lies across rows that are so many metres apart, counted in rows, and how wide a pixel is there. A whole
// number of rows lies on the pattern both ways, so they go on where that comes again.
struct Rows {
  at: f32,
  fine: f32,
  // The way across them.
  aside: vec2f,
}

fn rows_of(spot: Spot, apart: f32) -> Rows {
  return rows_along(spot, spot.rows, apart);
}

fn rows_along(spot: Spot, along: vec2f, apart: f32) -> Rows {
  let aside = vec2f(-along.y, along.x);
  // The finer pattern tells close rows sharply, but holds too few of wide ones to run every way.
  if apart < 4 {
    let turn = round(aside * (NEAR / apart));
    return Rows(dot(turn / NEAR, spot.close), spot.pixel * length(turn) / NEAR, aside);
  }
  let turn = ROUNDS * round(aside * (WIDE / apart / ROUNDS));
  return Rows(dot(turn / WIDE, spot.at), spot.pixel * length(turn) / WIDE, aside);
}

// Which of the rows that is, from 0 on. After so many the same come again. As many more or fewer lie on the pattern of the
// ground, whichever way they run, so a row has the same number on two pages beside each other.
const ROUNDS = 16.0;
fn which_of(at: f32) -> f32 { return floor(at) - ROUNDS * floor(at / ROUNDS); }

// A number by chance for a cell of a field, from 0 to 1.
fn dice_for(cell: vec2f, spot: Spot, sort: i32) -> vec3f {
  return strewn(vec3i(vec2i(cell), 256 * sort + i32(255 * spot.chance)));
}

// A wave across rows, from 0 between two of them to 1 on top of one. It is 0.5 where they are too fine.
fn wave_of(rows: Rows) -> f32 {
  return mix(0.5 - 0.5 * cos(6.2831853 * rows.at), 0.5, lost(rows.fine));
}

// How steep that wave is along the two ways of the ground, for one that is so many metres high and wide.
fn steep_of(rows: Rows, high: f32, apart: f32) -> vec2f {
  return rows.aside * (sin(6.2831853 * rows.at) * 3.1415927 * high / apart * (1 - lost(rows.fine)));
}

// What the ground of a whole field has: no soil is as good in one place as in another, and none is as wet.
fn uneven(spot: Spot) -> f32 {
  let soil = 0.72 * soft(spot, 128, 31) + 0.49 * soft(spot, 16, 32);
  return (0.80 + 0.40 * smoothstep(-0.36, 0.36, soil)) * (0.94 + 0.12 * spot.chance);
}

// Whoever sows or ploughs goes to and fro, some metres wide each time. No two of these ways turn out quite alike.
fn ways_over(spot: Spot, wide: f32) -> f32 {
  let ways = rows_of(spot, wide);
  return 1 + 0.16 * (dice_for(vec2f(which_of(ways.at), 1), spot, 9).x - 0.5) * (1 - lost(ways.fine));
}

// Plants that stand close, seen from above: round heads, dark between them, so many metres wide.
fn heads(spot: Spot, size: f32, sort: f32) -> f32 {
  let fine = spot.pixel / size;
  if fine > 0.4 { return 0.86; }
  let one = mud(vec3f(spot.close / size, sort), fine);
  let round_heads = 1.14 - 0.62 * smoothstep(0.25, 0.75, one.y);
  return mix(round_heads, 0.86, smoothstep(0.12, 0.4, fine)) * (0.88 + 0.24 * one.z);
}

// A way that is turned by a part of a round. Both numbers are the cosine and the sine of that.
fn turned_by(way: vec2f, by: vec2f) -> vec2f {
  return vec2f(way.x * by.x - way.y * by.y, way.x * by.y + way.y * by.x);
}

// Leaves, ears or straw that lie along one way, twice as long as they are wide. Each is so many metres long, and lighter or
// darker by chance. Gives how light it is, about 1, and how steep it falls off to its sides. The way has to be the same all
// over a field, because the place is told along it.
fn strokes(spot: Spot, along: vec2f, long: f32) -> vec3f {
  let fine = spot.pixel / long;
  let much = smoothstep(0.35, 0.1, fine);
  if much == 0 { return vec3f(1, 0, 0); }
  // There are 16 plates to a print, and they lie closer than each is long.
  let place = vec2f(dot(along, spot.close) / 2, dot(vec2f(-along.y, along.x), spot.close)) * (2 * PRINT_WIDE / (16 * long));
  let one = plate_on(place);
  let lay = vec2i(floor(place / PRINT_WIDE));
  let own = fract(one.own + thrown(lay).x);
  let edge = smoothstep(0.0, 0.22, one.edge);
  let falls = one.way.x / 2 * along + one.way.y * vec2f(-along.y, along.x);
  let light = (0.72 + 0.56 * own) * (0.62 + 0.44 * edge);
  return vec3f(mix(1, light, much), much * 0.8 * (1 - edge) * falls);
}

// The same where they lie across each other: one layer goes to the left of a way and one to the right. `over` says which of
// the two lies on top, from 0 to 1.
fn crossed(spot: Spot, along: vec2f, long: f32, over: f32) -> vec3f {
  if spot.pixel > 0.35 * long { return vec3f(1, 0, 0); }
  let one = strokes(spot, turned_by(along, vec2f(0.9, 0.436)), long);
  let other = strokes(spot, turned_by(along, vec2f(0.86, -0.51)), long);
  return mix(one, other, smoothstep(0.4, 0.6, over));
}

// Three numbers from 0 to 1 for a square of a grid, by chance. After 512 squares they come again.
fn thrown(square: vec2i) -> vec3f {
  return dice_of(textureLoad(plates, (square * vec2i(37, 59)) & vec2i(511), 1, 0).z);
}

// What stands on a field when it is not high summer: young and thin in the spring, and nothing much from the time on when the
// leaves turn. By a number that the field has by chance it is then stubble, turned earth, or winter corn that is just up.
fn by_year(grown: vec3f, chance: f32, year: vec4f) -> vec3f {
  let young = mix(GREEN_CROP * NEW_GREEN, EARTH_TURNED, 0.2);
  let bare = select(0.85 * STUBBLE_CROP, EARTH_TURNED, chance < 0.67);
  let left = select(bare, mix(young, EARTH_TURNED, 0.25), chance < 0.33);
  return mix(mix(grown, young, saturate(1.6 * year.z)), left, 0.9 * over(year));
}

// How far the harvest is over, from 0 to 1. It is once the leaves turn, and until new ones are out. Where the years go by too
// fast to be followed it never is.
fn over(year: vec4f) -> f32 {
  return saturate(max(year.y, 1 - year.x));
}

// Corn, or anything else that is sown thick. It is one even sheet, and the wind and the rain have laid it here and there.
fn corn(ripe: vec3f, tracks: f32, spot: Spot) -> Ground {
  let colour = by_year(ripe, fract(7.31 * spot.chance), spot.year);
  var tone = uneven(spot) * ways_over(spot, 5);
  let laid = smoothstep(0.2, 0.5, soft(spot, 32, 33));
  tone *= 1 + (0.06 + 0.16 * laid) * soft(spot, 4, 34);
  var leans = vec2f(0);
  var is_open = 0.0;
  if tracks > 0 && spot.pixel < 9 {
    // A tractor goes the same way each time, on two tracks. It sprays to both sides, so it goes once in 21 m.
    let paths = rows_of(spot, 21);
    let wide = max(0.45, 0.8 * spot.pixel) / 21;
    let one = stripe(paths.at, 0.4 - wide / 2, 0.4 + wide / 2, paths.fine);
    let other = stripe(paths.at, 0.49 - wide / 2, 0.49 + wide / 2, paths.fine);
    is_open = saturate((one + other) * min(1, 0.45 / (21 * wide)) * 1.3);
  }
  var between = 0.0;
  if spot.pixel < 0.14 {
    // It was sown in rows of a hand's width, and little light comes down between them.
    let sown = rows_of(spot, 0.1875);
    between = smoothstep(0.3, 0.0, wave_of(sown)) * (1 - 0.8 * laid) * (1 - lost(sown.fine));
    // Most ears lean the way that the wind goes. Where it has laid them, they lie as they fell.
    let ears = crossed(spot, spot.rows, 0.1, 0.5 + 0.8 * soft(spot, 2, 35) * (0.4 + laid));
    tone *= ears.x * (1 - 0.3 * between);
    leans += ears.yz;
  }
  tone *= (1 + 0.22 * soft(spot, 1, 37)) * (1 + 0.16 * soft(spot, 0.25, 70));
  let earth = EARTH_TURNED * (0.8 + 0.2 * soft(spot, 0.5, 38));
  let seen = saturate(0.8 * is_open + 0.35 * between * smoothstep(0.03, 0.01, spot.pixel));
  return Ground(mix(colour * tone, earth, seen), 0, 1, leans, 0.12 * is_open);
}

// Turned earth: ridges behind the plough, and clods on them.
fn ploughed(spot: Spot, strong: f32) -> Ground {
  var colour = EARTH_TURNED * uneven(spot) * ways_over(spot, 4);
  // The plough comes back on the other side, so every few metres two ridges meet.
  let lands = rows_of(spot, 12);
  colour *= 1 - 0.13 * stripe(lands.at, 0.0, 0.08, lands.fine);
  // A second pattern of the wet and the dry.
  colour = mix(colour, EARTH_DRY, 0.45 * smoothstep(0.0, 0.7, soft(spot, 64, 37)));
  var leans = vec2f(0);
  if spot.pixel < 0.9 {
    let furrows = rows_of(spot, 0.75);
    let wave = wave_of(furrows);
    leans += strong * steep_of(furrows, 0.16, 0.75);
    colour *= 1 + 0.5 * (wave - 0.5);
  }
  if spot.pixel < 0.25 {
    let clods = mud(vec3f(spot.close / 0.5, 2.7), spot.pixel / 0.5);
    let near = smoothstep(0.25, 0.04, spot.pixel);
    colour *= 1 + near * (0.35 * (clods.z - 0.5) - 0.3 * smoothstep(0.12, 0.0, clods.x));
    colour *= 1 + 0.22 * near * soft(spot, 0.125, 38);
    leans += 0.35 * near * vec2f(soft(spot, 0.25, 39), soft(spot, 0.25, 40));
  }
  return Ground(colour, 0, 1, leans, 0);
}

// Mown grass or straw, raked into long heaps that wait for the cart.
fn hay(dry: vec3f, spot: Spot) -> Ground {
  let colour = mix(dry, MEADOW_GRASS * NEW_GREEN, saturate(1.6 * spot.year.z));
  var tone = uneven(spot);
  let heaps = rows_of(spot, 8);
  let on_heap = stripe(heaps.at, 0.38, 0.62, heaps.fine);
  tone *= 0.93 + 0.28 * on_heap;
  var leans = vec2f(0);
  if spot.pixel < 2.5 {
    let much = smoothstep(2.5, 0.8, spot.pixel);
    let up = saturate(1 - abs(fract(heaps.at) - 0.5) / 0.13);
    leans += much * heaps.aside * sign(0.5 - fract(heaps.at)) * -0.5 * step(0.001, up);
    tone *= 1 + much * 0.16 * soft(spot, 1, 41);
  }
  if spot.pixel < 0.1 {
    // Cut stalks stand in rows, with straw between them.
    let cut = rows_of(spot, 0.1875);
    let near = 1 - on_heap;
    tone *= 1 - 0.3 * near * smoothstep(0.55, 0.95, wave_of(cut)) * (1 - lost(cut.fine));
    let straw = crossed(spot, spot.rows, 0.16, 0.5 + soft(spot, 0.5, 42));
    tone *= straw.x;
    leans += straw.yz;
  }
  return Ground(colour * tone, 0, 1, leans, 0);
}

// Grass that cattle graze, with flowers in it. `wild`: how much else has come up, from 0 to 1.
fn meadow(colour: vec3f, wild: f32, spot: Spot) -> Ground {
  var tone = uneven(spot) * (1 + 0.16 * soft(spot, 4, 43)) * (1 + 0.2 * soft(spot, 1, 44)) * (1 + 0.16 * soft(spot, 0.25, 71));
  var grown = mix(colour, colour * vec3f(1.2, 1.04, 0.86), smoothstep(0.0, 0.6, soft(spot, 64, 45)));
  grown = mix(grown * mix(vec3f(1), NEW_GREEN, 0.5 * spot.year.z), DRY_STALKS, 0.5 * spot.year.w);
  // Thistles and young bushes come up where nobody mows.
  if wild > 0 {
    let one = mud(vec3f(spot.at / 6, 8.3), spot.pixel / 6);
    let bush = smoothstep(0.32, 0.16, one.y) * step(0.62, one.z) * (1 - smoothstep(0.2, 0.7, spot.pixel / 6));
    grown = mix(grown, HEDGE_LEAF * 1.25, 0.8 * bush);
    tone *= 1 + 0.12 * soft(spot, 8, 46);
  }
  if spot.pixel < 0.12 {
    let much = smoothstep(0.12, 0.03, spot.pixel);
    tone *= mix(1, crossed(spot, vec2f(0.6, 0.8), 0.08, 0.5 + soft(spot, 0.5, 47)).x, much);
    // A flower here and there, in drifts.
    let one = mud(vec3f(spot.close / 0.25, 4.4), spot.pixel / 0.25);
    let drift = smoothstep(0.0, 0.5, soft(spot, 8, 48));
    let flower = smoothstep(0.16, 0.08, one.y) * step(0.8 - 0.25 * drift, one.z) * much;
    grown = mix(grown, select(WHITE_FLOWER, YELLOW_FLOWER, fract(one.z * 37) < 0.55), flower);
  }
  return Ground(grown * tone, 0, 1, vec2f(0), 0);
}

// What may stand on a strip. The last is bare earth.
const ON_STRIPS = array(RIPE_CROP, STUBBLE_CROP, HAY_CROP, GREEN_CROP, GARDEN_CROP, FALLOW_GRASS, EARTH_TURNED);
const BARE_STRIP = 6u;

// Strips that each belong to another household, so many metres wide in the mean. Every strip has one crop out of four, and
// is ploughed toward its middle. So it lies a little higher there, and what runs off stands between two.
fn strips(crops: vec4u, wide: f32, varies: f32, spot: Spot) -> Ground {
  var all = ON_STRIPS;
  for (var one = 0; one < 5; one++) { all[one] = by_year(all[one], fract(0.4 + 0.618 * f32(one)), spot.year); }
  let mean = (all[crops.x] + all[crops.y] + all[crops.z] + all[crops.w]) / 4;
  let apart = wide + varies * (spot.chance - 0.5);
  let rows = rows_of(spot, apart);
  let dice = dice_for(vec2f(which_of(rows.at), 0), spot, 3);
  let seen = 1 - smoothstep(0.35, 1.0, rows.fine);
  let crop = crops[u32(dice.x * 3.999)];
  // On one strip the crop ripens before the next. In the damp spots it stays greener along the baulks.
  let ripe = dice.y - 0.5;
  let laid = soft(spot, 32, 72) + 0.68 * soft(spot, 8, 73);
  let tone = vec3f(1) + ripe * vec3f(0.60, 0.29, -0.24);
  var colour = mix(mean, all[crop] * tone, seen) * uneven(spot);
  let baulk = max(0.5, 0.9 * spot.pixel) / apart;
  let between = stripe(rows.at, 0, baulk, rows.fine) * min(1, 0.5 / (baulk * apart));
  var leans = seen * steep_of(rows, 0.32, apart);
  // Within a strip it was sown or ploughed the long way.
  if spot.pixel < 0.5 {
    let is_bare = select(0.0, 1.0, crop == BARE_STRIP);
    let much = smoothstep(0.5, 0.1, spot.pixel);
    let sown = rows_of(spot, 0.375);
    colour *= 1 - much * mix(0.22, 0.5, is_bare) * (0.5 - wave_of(sown));
    leans += much * steep_of(sown, mix(0.02, 0.08, is_bare), 0.375);
    let ears = crossed(spot, spot.rows, 0.1, 0.5 + 0.7 * soft(spot, 1, 49));
    colour *= mix(ears.x, 1 + 0.25 * soft(spot, 0.25, 67), is_bare);
    leans += (1 - is_bare) * ears.yz;
  }
  colour *= 1 + 0.08 * soft(spot, 2, 50);
  let beside = stripe(rows.at, 0, 0.18, rows.fine) * smoothstep(-0.32, 0.30, laid);
  colour = mix(colour, MEADOW_GRASS * 0.72, seen * max(0.8 * between, 0.52 * beside));
  return Ground(colour, 0, 1, leans, 0.3 * between * seen * smoothstep(3.0, 0.6, spot.pixel));
}

// Beds with paths between them, each with something else in it.
fn garden(spot: Spot) -> Ground {
  let beds = rows_of(spot, 5.2);
  let across = rows_along(spot, beds.aside, 9.6);
  let fine = max(beds.fine, across.fine);
  let bed = which_of(beds.at);
  let shifted = across.at + dice_for(vec2f(bed, 0), spot, 5).x;
  let cell = vec2f(bed, which_of(shifted));
  let dice = dice_for(cell, spot, 6);
  let seen = 1 - smoothstep(0.3, 0.9, fine);
  var kinds = array(GARDEN_CROP, GREEN_CROP, GARDEN_CROP * 0.8, HAY_CROP, EARTH_TURNED, MEADOW_GRASS);
  let own = kinds[u32(dice.x * 5.999)] * (0.85 + 0.3 * dice.y);
  var colour = mix(GARDEN_CROP, own, seen) * uneven(spot);
  // Plants stand in rows on a bed, one by one.
  if spot.pixel < 0.35 {
    let much = smoothstep(0.35, 0.1, spot.pixel);
    let rows = rows_of(spot, 0.75);
    let on_row = wave_of(rows);
    let plants = heads(spot, 0.5, 3.0 + floor(4 * dice.z));
    let grown = mix(EARTH_TURNED, own * plants * 1.2, smoothstep(0.25 - 0.2 * dice.z, 0.6, on_row));
    colour = mix(colour, grown, much);
  }
  let path = 0.5;
  let paths = max(
    stripe(beds.at, 0, path / 5.2, beds.fine),
    stripe(shifted, 0, path / 9.6, across.fine),
  );
  colour = mix(colour, PATH, 0.7 * paths * seen);
  return Ground(colour * (1 + 0.08 * soft(spot, 2, 51)), 0, 1, vec2f(0), 0);
}

// A plot in a clearing, hoed by hand into small mounds. Ash and stumps are left of the wood that stood there.
fn plot(spot: Spot) -> Ground {
  var colour = EARTH_RED * uneven(spot) * (1 + 0.16 * soft(spot, 8, 52));
  colour = mix(colour, ASH, 0.5 * smoothstep(0.25, 0.6, soft(spot, 16, 53)));
  var leans = vec2f(0);
  if spot.pixel < 0.9 {
    let much = smoothstep(0.9, 0.3, spot.pixel);
    // Nobody measures how far apart they are.
    let aside = 0.22 * vec2f(soft(spot, 2, 54), soft(spot, 2, 55));
    let one = rows_of(spot, 1.2);
    let other = rows_along(spot, one.aside, 1.2);
    let place = fract(vec2f(one.at, other.at) + aside) - 0.5;
    let far = length(place);
    let dice = thrown(vec2i(floor(vec2f(one.at, other.at) + aside)));
    let up = smoothstep(0.5, 0.12, far);
    colour *= 1 + much * (0.42 * (up - 0.35) + 0.16 * soft(spot, 0.25, 56));
    // The mound falls away to every side.
    let out = (place.x * one.aside + place.y * other.aside) / max(far, 0.05);
    leans += much * 0.65 * out * smoothstep(0.5, 0.35, far) * smoothstep(0.05, 0.25, far);
    // A young plant stands on nearly every one.
    let leaf = smoothstep(0.24, 0.17, far + 0.09 * soft(spot, 0.125, 69)) * step(0.15, dice.x);
    colour = mix(colour, GREEN_CROP * (0.85 + 0.5 * dice.y) * heads(spot, 0.125, 7.1) * 1.2, much * leaf);
  }
  colour = mix(colour, GREEN_CROP, 0.14 * smoothstep(0.3, 0.9, spot.pixel));
  return Ground(colour, 0, 1, leans, 0);
}

// Small level fields under water, with a bank of earth round each. `wet`: the share of them where the plants are still so
// young that the water shows.
fn paddy(wet: f32, spot: Spot) -> Ground {
  let wide = 20 + 12 * spot.chance;
  let rows = rows_of(spot, wide);
  let across = rows_along(spot, rows.aside, 46);
  let row = which_of(rows.at);
  let shifted = across.at + dice_for(vec2f(row, 0), spot, 7).x;
  let dice = dice_for(vec2f(row, which_of(shifted)), spot, 8);
  let seen = 1 - smoothstep(0.35, 1.0, rows.fine);
  // How much of the water the plants leave open.
  let open = mix(0.85 * wet, select(0.12 * dice.y, 0.6 + 0.4 * dice.y, dice.x < wet), seen);
  var leaf = mix(YOUNG_RICE, RICE, dice.z * seen + 0.5 * (1 - seen)) * uneven(spot);
  var is_water = open;
  if spot.pixel < 0.22 {
    // They were set by hand, one bunch beside the other.
    let much = smoothstep(0.22, 0.07, spot.pixel);
    let one = rows_of(spot, 0.25);
    let other = rows_along(spot, one.aside, 0.25);
    let from_middle = length(fract(vec2f(one.at, other.at)) - 0.5) * 0.25;
    let bunch = mix(0.155, 0.06, open);
    let grown = smoothstep(bunch, 0.75 * bunch, from_middle + 0.03 * soft(spot, 0.0625, 57));
    is_water = mix(is_water, 1 - grown, much);
    leaf *= 1 + much * 0.5 * soft(spot, 0.0625, 58);
  }
  var colour = mix(leaf, PADDY_WATER, is_water);
  var gloss = 0.75 * smoothstep(0.35, 0.8, is_water);
  let bank = max(0.7, 1.1 * spot.pixel);
  let banks = max(
    stripe(rows.at, 0, bank / wide, rows.fine),
    stripe(shifted, 0, bank / 46, across.fine),
  ) * min(1, 0.8 / bank) * seen;
  colour = mix(colour, MEADOW_GRASS * (1.1 + 0.25 * soft(spot, 1, 59)), banks);
  gloss *= 1 - saturate(2 * banks);
  return Ground(colour, gloss, 1, vec2f(0), 0);
}

// Vines on their stakes, in rows with bare earth between them.
fn vines(spot: Spot) -> Ground {
  let rows = rows_of(spot, 1.6);
  // Without their leaves nothing but the stocks is left.
  let on_row = stripe(rows.at, 0.3, 0.72, rows.fine) * (0.25 + 0.75 * spot.year.x);
  let earth = EARTH_DRY * uneven(spot) * (1 + 0.14 * soft(spot, 0.5, 60));
  let leaves = mix(VINE_LEAF, AUTUMN, 0.7 * spot.year.y) * uneven(spot) * 1.15 * heads(spot, 0.5, 9.4);
  let shadow = stripe(rows.at, 0.72, 0.9, rows.fine);
  var colour = mix(earth * (1 - 0.35 * shadow), leaves, on_row);
  // Every so often a path runs across, for the carts.
  let paths = rows_along(spot, rows.aside, 64);
  colour = mix(colour, PATH, 0.8 * stripe(paths.at, 0, max(2.5, spot.pixel) / 64, paths.fine) * min(1, 2.5 / spot.pixel));
  return Ground(colour, 0, 1, vec2f(0), 0);
}

// Bushes and young trees that stand close, dark between their heads.
fn hedge(spot: Spot) -> Ground {
  let one = mud(vec3f(spot.at / 3, 5.9), spot.pixel / 3);
  let round_heads = mix(1.2 - 0.75 * smoothstep(0.2, 0.75, one.y), 0.86, smoothstep(0.15, 0.5, spot.pixel / 3));
  let green = mix(HEDGE_LEAF * mix(vec3f(1), NEW_GREEN, 0.7 * spot.year.z), AUTUMN, 0.6 * spot.year.y);
  let leaf = mix(FALLEN * 0.8, green, 0.2 + 0.8 * spot.year.x) * (0.85 + 0.35 * one.z) * round_heads * (1 + 0.12 * soft(spot, 16, 61));
  // It is no straight wall: here it is wide, and there it lets somebody through.
  let edge = spot.wide * (0.42 + 0.09 * soft(spot, 4, 62)) - abs(spot.own.y);
  let much = select(saturate(0.5 + edge / max(spot.pixel, 0.3)), 1.0, spot.wide == 0);
  let small = heads(spot, 0.25, 2.2);
  return Ground(leaf * small, 0, much, vec2f(0), 0);
}

// A way that carts have worn into the ground: two ruts, with grass between them and along its sides.
fn track(spot: Spot) -> Ground {
  var colour = PATH * uneven(spot) * (1 + 0.24 * soft(spot, 2, 63)) * (1 + 0.24 * soft(spot, 0.25, 64));
  if spot.wide == 0 { return Ground(colour, 0, 1, vec2f(0), 0); }
  let aside = abs(spot.own.y) / (spot.wide / 2);
  let fine = spot.fine.y / (spot.wide / 2);
  let rut = band(aside, 0.3, 0.62, fine);
  let grown = band(aside, 0, 0.18, fine) * smoothstep(-0.2, 0.4, soft(spot, 8, 65));
  colour *= 1 - 0.16 * rut;
  colour = mix(colour, MEADOW_GRASS * 1.1, 0.7 * grown);
  // Its sides are ragged.
  let edge = 0.86 + 0.13 * soft(spot, 2, 66) - aside;
  return Ground(colour, 0, saturate(0.5 + edge / max(fine, 0.1)), vec2f(0), 0);
}
