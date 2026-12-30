// The land as it is seen from above, out of the tiles of a picture. It lies under every layer, and over the body itself,
// which shows through it as water beyond the shores. `contract/pictures.ts` lays the tiles out.

// The tiles of pictures. The first holds their colours, and how far the shore is. The second holds how the ground leans, and
// how far a river and a road are.
@group(0) @binding(14) var pictures: texture_2d_array<f32>;
@group(0) @binding(15) var grounds: texture_2d_array<f32>;

// How many of them lie side by side in one layer of their textures.
override PICTURES_ACROSS: u32;

// What a picture says of one spot of the ground.
struct FromAbove {
  // How much of it shows: none where no tile is held, and a part of it while a tile comes out late, while the picture itself
  // comes in, or while the ball is so small that its picture has only begun to come out.
  share: f32,
  // How much of the light the land throws back.
  colour: vec3f,
  // How much of the pixel is land, how strong the ink of the shore is there, and how far inside the land the pixel lies, in
  // pixels. A pond that only the finer of two levels has comes in as strongly as that level counts, and so does its ink.
  land: f32,
  ink: f32,
  off: f32,
  // How many metres the ground rises for each metre to the right on the face, and for each metre up. Then the same as the
  // way in which it leans on its body, as steep as it is told there.
  rises: vec2f,
  // Neighbouring slopes can cancel one another along a ridge or in the valley between two of them.
  rugged: f32,
  valley: f32,
  leans: vec3f,
  // How strong the line of a river is there, and that of a road.
  lines: vec2f,
  // How large the pixels of its tiles are there, in radii of the ball.
  mapped: f32,
  // How much of what shows only the coarse picture tells, because no tile does yet.
  coarse: f32,
  // What of it changes with the date, in the four numbers that `contract/ground-by-date.ts` explains, each from 0 to 1. Then
  // what follows from them: the light that its lamps give, how pale its water is over a floor that shines through, and how
  // much of the ground lies under snow or ice.
  dated: vec4f,
  gives: vec3f,
  shoal: f32,
  buried: f32,
}

// What the picture of a ball says of a spot, and its coarse picture for as much as no tile tells of it. A ball without either
// has nothing that shows.
fn picture_at(ball: u32, spot: Ground, toward: vec3f, square: f32, pixel: f32) -> FromAbove {
  var seen = FromAbove();
  for (var which = balls[ball].picture; which > 0; which = 0) {
    let axes = balls[ball].axes;
    let on = on_carrier(sheets[which - 1].carrier, spot);
    let under = Under(spot.up * axes, on, toward * axes, square, pixel, balls[ball].dated.ice);
    let pen = max(1, min(eye.pixels.x, eye.pixels.y) / 720);
    seen = from_above(which - 1, under, balls[ball].pictured, balls[ball].steeper, pen);
    seen.rugged *= balls[ball].living;
    let coarse = balls[ball].coarse;
    let come = f32(coarse >> 16) / 65535;
    if seen.share < 0.999 * come { seen = over_coarse(seen, which - 1, (coarse & 0xffff) - 1, come, under, pen); }
  }
  return seen;
}

// The coarse picture of a globe, as contract/coarse-pictures.ts lays it out in its grid.
const COARSE_LIGHT = 22.0;
const COARSE_HUE = 10.0;
const COARSE_GUTTER = 1.0;
const COARSE_EVEN = 128.0 / 255;
// The pattern on it begins at this size, in radii of the ball, which is a third of its pixels. What lies between the two is
// left soft. A false crater that large would be seen to go as the true ones come, and a soft place only grows sharp.
const COARSE_ENDS = QUARTER / 64;

// What the tiles of a sheet tell, over the coarse picture in this slot. That picture has come in so far by the date, and the
// tiles as far as their share says. They come out over it as evenly as `coming_over` lets them.
fn over_coarse(tiles: FromAbove, which: u32, slot: u32, come: f32, under: Under, pen: f32) -> FromAbove {
  let on = under.on.cube;
  let told = min(1, tiles.share / come);
  let root = mix(sqrt(coarse_at(slot, on)), sqrt(tiles.colour), told);
  let softly = smoothstep(0, 1, told);
  // Its land is told as a coarse look is, by how far off the shore lies.
  let shore = in_look(which, on.face, on.share);
  let off = shore.x / min(under.pixel * aslant(shore.yz, under), TELLS_LAND);
  var both = tiles;
  both.share = come;
  both.colour = root * root;
  both.land = mix(saturate(0.5 + off), tiles.land, told);
  both.ink = mix(shore_line(off, pen), tiles.ink, told);
  both.off = mix(off, tiles.off, told);
  both.rises *= softly;
  both.rugged *= softly;
  both.leans *= softly;
  both.lines *= told;
  both.coarse = 1 - told;
  return both;
}

// On either side of a shore a coarse picture tells the distance for half as far as this, in radii of the ball: for two pixels of
// a coarse look. So a pixel that is wider is taken to be so wide. Else none of a small ball would be all land or all water.
const TELLS_LAND = 4 * QUARTER / LOOK_PIXELS;

// How much of the light the ground throws back at a place, by a coarse picture.
fn coarse_at(slot: u32, on: OnCube) -> vec3f {
  const WIDE = COARSE_LIGHT + 2 * COARSE_GUTTER;
  const NARROW = COARSE_HUE + 2 * COARSE_GUTTER;
  let layer = slot / (LOOKS_ACROSS * LOOKS_ACROSS);
  let in_layer = slot % (LOOKS_ACROSS * LOOKS_ACROSS);
  let corner = vec2f(vec2u(in_layer % LOOKS_ACROSS, in_layer / LOOKS_ACROSS)) * (LOOK_PIXELS + 2 * GUTTER) + COARSE_GUTTER;
  // The rows run from the top down.
  let place = vec2f(on.share.x, 1 - on.share.y);
  let light = smoothly(corner + WIDE * vec2f(vec2u(on.face % 3, on.face / 3)) + COARSE_LIGHT * place, layer);
  let hue = corner + vec2f(NARROW * f32(on.face), 2 * WIDE) + COARSE_HUE * place;
  let orange = evenly(hue, layer) - COARSE_EVEN;
  let green = evenly(hue + vec2f(0, NARROW), layer) - COARSE_EVEN;
  let roots = max(light - green + vec3f(orange, 2 * green, -orange), vec3f(0));
  return roots * roots;
}

// The number at a place in one layer of the coarse looks, between the four pixels round it.
fn evenly(place: vec2f, layer: u32) -> f32 {
  return textureSampleLevel(looks, round_again, place / ((LOOK_PIXELS + 2 * GUTTER) * f32(LOOKS_ACROSS)), layer, 0).r;
}

// The same between the nine pixels round it, so that the edges of pixels do not show however large they are drawn. The
// chip mixes four at a time, so half of the middle one is read with those before it, and half with those after it.
fn smoothly(place: vec2f, layer: u32) -> f32 {
  let middle = floor(place) + 0.5;
  let off = place - middle;
  let before = 0.5 * (0.5 - off) * (0.5 - off);
  let after = 0.5 * (0.5 + off) * (0.5 + off);
  let half = 0.5 * (1 - before - after);
  let first = middle - before / (before + half);
  let last = middle + after / (after + half);
  let above = mix(evenly(first, layer), evenly(vec2f(last.x, first.y), layer), after.x + half.x);
  let below = mix(evenly(vec2f(first.x, last.y), layer), evenly(last, layer), after.x + half.x);
  return mix(above, below, after.y + half.y);
}

// The same with what is finer than its own pixels. Snow and ice bury that as well.
fn grained(seen: FromAbove, grain: vec4f) -> FromAbove {
  var finer = seen;
  let shows = 1 - seen.buried;
  finer.leans += shows * grain.xyz;
  finer.colour *= max(1 + shows * grain.w, 0.2);
  return finer;
}

// Whether nothing of the body itself is seen through its picture: the pixel is land, and no line of a river runs there.
// What is a thousandth short of 1 falls short by rounding alone, or is as good as all.
fn hides_body(seen: FromAbove) -> bool {
  return min(seen.share, seen.land) > 0.999 && (eye.drawn <= 0 || seen.lines.x <= 0);
}

// The ground of a body with its picture over it, as if all of that showed. `ground`: what the body is like by itself, and
// `living`: whether plants grow on its land, 1 or 0.
fn with_picture(ground: Skin, seen: FromAbove, living: f32) -> Skin {
  // A river seen through the air cools the colour along the valley. It has no outline there.
  let reflected = mix(seen.colour, land_from_space(seen.colour), living);
  let from_space = mix(reflected, vec3f(0.009, 0.094, 0.185), living * seen.lines.x);
  let skin = mixed(ground, Skin(from_space, 0, seen.leans, 1, vec3f(0), 0), seen.land);
  if eye.drawn <= 0 { return skin; }
  let drawn = in_ink(ground, seen, living);
  var both = mixed(skin, drawn, eye.drawn);
  both.ink = drawn.ink;
  return both;
}

// A picture that has come out so far over what lies under it. An eye has to see it change evenly. Dark tones are told apart
// more finely than bright ones, nearly as their square roots lie. And the shine on water leaps with the first slopes under
// it, as a crater goes out with the last ones. So slopes come and go softly.
fn coming_over(under: Skin, over: Skin, share: f32) -> Skin {
  let root = mix(sqrt(under.colour), sqrt(over.colour), share);
  var both = mixed(under, over, smoothstep(0, 1, share));
  both.colour = root * root;
  both.ink = mix(under.ink, over.ink, share);
  return both;
}

// The same in ink and colour. Open water is told by how smooth it is, and any other pixel by its colour.
fn in_ink(ground: Skin, seen: FromAbove, living: f32) -> Skin {
  let land = seen.land;
  let short = min(eye.pixels.x, eye.pixels.y);
  let river = seen.lines.x * land;
  let road = seen.lines.y;
  // A strand of ink holds the blue between the slopes, as on the banks of an open lake.
  let bank = 2.0 * river * max(0, 0.9 - river) * living;
  let ink = max(seen.ink, bank) * (1 - road);
  // A wash is paler over shallows as well as beside a shore.
  let near = max(near_shore(-seen.off / max(1, short / 720)), seen.shoal * (1 - river));
  let water = select(ground.colour, mix(DEEP, LIGHT, 0.3 + 0.6 * near), ground.gloss > 0.5);
  let dry = mix(seen.colour, land_in_ink(seen.colour), living);
  let channel = mix(water, vec3f(0.022, 0.127, 0.204), 0.85 * living);
  var colour = mix(water, mix(dry, channel, river), land);
  colour = mix(colour, ROAD, road);
  let is_open = land <= 0 && road <= 0;
  let gloss = select(0.0, select(ground.gloss, gloss_near_shore(near), ground.gloss > 0.5), is_open);
  return Skin(colour, gloss, seen.leans * (land - river), 1, ground.gives * (1 - land), ink);
}

// Reads the tile under a spot, out of all that it is drawn from. Where that does not come to 1, the rest is not here yet.
fn from_above(which: u32, under: Under, pictured: f32, steeper: f32, pen: f32) -> FromAbove {
  var sum = FromAbove();
  let level = sheets[which].level;
  let place = on_tiles(which, under.on);
  let at = place_of_tile(which, under.on.cube.face, place.tile);
  if at == 0 { return sum; }
  let first = sheets[which].tiles[under.on.cube.face].yz;
  for (var next = 0u; next < 4; next += 1) {
    let part = tiles[at - 1].parts[next];
    if part.counts <= 0 { break; }
    add_part(&sum, part, level, place, first, under, pen);
    if next == 3 || tiles[at - 1].parts[next + 1].counts <= 0 { break; }
  }
  if sum.share <= 0 { return sum; }
  // As if what is here were all of it. Its share alone says that there is more to come.
  let all = 1 / sum.share;
  sum.colour *= all;
  sum.land *= all;
  sum.ink *= all;
  sum.off *= all;
  sum.rises *= all;
  sum.rugged *= all;
  sum.valley *= all;
  sum.lines *= all;
  sum.mapped *= all;
  sum.dated *= all;
  sum.share *= pictured;
  let cube = under.on.cube;
  sum.leans = steeper * way_up(sum.rises / sqrt(1 + cube.place.yx * cube.place.yx), under.own, cube);
  return sum;
}

// How the ground was before each spot of it came to its usual look (`contract/pictures.ts`).
struct Before {
  // The slot of its tile, counted from 1. This is 0 where the ground has its usual look on all dates.
  slot: u32,
  // The number that the date has reached, as a share of 255.
  reached: f32,
  // Where the place lies on that tile, and where on the one of the usual look, in pixels of each from its lower left.
  at: vec2f,
  seen_from: vec2f,
  // How large a pixel of the usual look is, in pixels of that tile.
  finer: f32,
  // Whether only its shores count. Then the colours are those of the look that it lies over.
  shores_alone: bool,
}

// What `gone` of a part begins at where each spot goes over by itself, and where only the shores do.
const BY_SPOT = 1.0;
const SHORES_ALONE = 3.0;

// Adds one of the things that a tile is drawn from. While that goes over into another picture of the same ground, it is a
// share of each. Where each spot goes over by itself, the usual look is drawn, and at each spot what is left of the ground
// before.
fn add_part(
  sum: ptr<function, FromAbove>,
  part: Part,
  level: u32,
  on: OnTile,
  first: vec2u,
  under: Under,
  pen: f32,
) {
  let grids = vec2u(part.grids & 0xffff, part.grids >> 16);
  let coarser = part.coarser & 0xffff;
  let place = over_tile(on, first, coarser);
  var before = Before();
  if part.gone >= BY_SPOT && grids.x >= FIRST_SLOT {
    let further = part.coarser >> 16;
    let there = over_tile(on, first, coarser + further);
    let shores_alone = part.gone >= SHORES_ALONE;
    let reached = part.gone - select(BY_SPOT, SHORES_ALONE, shores_alone);
    let finer = 1 / f32(1u << further);
    before = Before(grids.x - FIRST_SLOT + 1, reached, within_tile(there), within_tile(place), finer, shores_alone);
  }
  let next = select(0.0, min(part.gone, 1), grids.y >= FIRST_SLOT);
  // Most of the time only one of the two shows.
  for (var turn = select(1u, 0u, grids.x >= FIRST_SLOT && next < 1); turn < 2; turn += 1) {
    let grid = select(grids.x, grids.y, turn == 1);
    let counts = part.counts * select(1 - next, next, turn == 1);
    if counts <= 0 { break; }
    add_tile(sum, grid - FIRST_SLOT, level - coarser, place, counts, under, pen, before);
    if turn == 1 || next <= 0 { break; }
  }
}

// Where a place lies on its tile, in pixels from the lower left.
fn within_tile(place: OnTile) -> vec2f {
  return vec2f(place.pixel) + place.share;
}

// Adds what a tile tells of one pixel. From afar a pixel sees many of those of the coarsest tile, and shows what they come
// to: a square of them is looked at, no further apart than two. Else a small globe would glitter as it turns.
fn add_tile(
  sum: ptr<function, FromAbove>,
  slot: u32,
  level: u32,
  place: OnTile,
  counts: f32,
  under: Under,
  pen: f32,
  before: Before,
) {
  let wide = QUARTER / TILE_PIXELS / f32(1u << level);
  let sees = under.pixel / wide;
  let looks = clamp(ceil(sees / 2), 1, MOST_LOOKS);
  let each = counts / (looks * looks);
  for (var up = 0.5; up < looks; up += 1) {
    for (var right = 0.5; right < looks; right += 1) {
      var spot = place;
      if looks > 1 { spot = moved(place, (vec2f(right, up) / looks - 0.5) * sees); }
      add_spot(sum, slot, wide, spot, each, under, looks, pen, before);
      if right + 1 > looks { break; }
    }
    if up + 1 > looks { break; }
  }
}

const MOST_LOOKS = 8.0;

// The place that lies so many pixels of a tile aside. It stays on the tile and on the strip round it.
fn moved(place: OnTile, aside: vec2f) -> OnTile {
  let within = clamp(vec2f(place.pixel) + place.share + aside, vec2f(1 - GUTTER), vec2f(TILE_PIXELS + GUTTER - 1));
  return OnTile(place.tile, vec2i(floor(within)), fract(within));
}

// Adds one of those looks: so many of them lie side by side in a pixel.
fn add_spot(
  sum: ptr<function, FromAbove>,
  slot: u32,
  wide: f32,
  place: OnTile,
  counts: f32,
  under: Under,
  looks: f32,
  pen: f32,
  before: Before,
) {
  let layer = slot / (PICTURES_ACROSS * PICTURES_ACROSS);
  let start = start_of(slot);
  // The rows run from the top down. The second texture has half as many pixels, and each spot has the same place in both.
  let within = within_tile(place);
  let pixel = start + vec2f(within.x, TILE_PIXELS - within.y);
  let size = (TILE_PIXELS + 2 * GUTTER) * f32(PICTURES_ACROSS);
  let shore = shore_on(slot, place);
  var spot = OfSpot(textureSampleLevel(pictures, round_again, pixel / size, layer, 0).rgb, off_shore(shore, wide, under));
  // How much of the ground before is left at this spot: of its shore, and of its colours.
  var left = vec2f(0);
  if before.slot > 0 {
    let old = before.at + (within - before.seen_from) * before.finer;
    left = add_before(&spot, before, old, wide / before.finer, under, shore.x <= 0);
  }
  (*sum).share += counts;
  (*sum).colour += counts * spot.colour;
  let off = spot.off;
  (*sum).mapped += counts * wide;
  (*sum).land += counts * saturate(0.5 + looks * off);
  (*sum).ink += counts * shore_line(off, pen);
  (*sum).off += counts * off;
  // From afar a pixel is so wide that no shore needs care, and the strip round a tile has no room for it.
  var dry_or_wet = pixel;
  if looks <= 1 { dry_or_wet = past_shore(pixel, shore.x, size, layer); }
  var dated = textureSampleLevel(by_date, round_again, dry_or_wet / size, layer, 0);
  // Where water stood on what is land by now, nothing says how deep it was. So it counts as deep, and no sea that falls
  // lays it dry. Where land was that the sea has taken since, it has the seasons of land.
  if left.x > 0 && off < 0 && shore.x > 0 { dated.z = 0; }
  if left.x > 0 && off > 0 && shore.x <= 0 { dated = as_on_land(dated, under.own.z); }
  (*sum).dated += counts * dated;
  let wider = four_round(halved(place), 128);
  let round = (start + 2 * (vec2f(wider.first) + 1)) / size;
  let span = under.pixel * min(eye.pixels.x, eye.pixels.y);
  let local = (1 - smoothstep(0.43, 0.95, span)) * smoothstep(0.5, 0.72, wide / under.pixel);
  if local > 0 && looks <= 1 {
    // The map holds signed square roots. Recover the slopes before mixing, or the two sides of a ridge
    // flatten out far too early. The mean of their sizes also tells how broken the ground is there.
    let right = (textureGather(0, grounds, by_itself, round, layer) * 255 - 128) / 127;
    let up = (textureGather(1, grounds, by_itself, round, layer) * 255 - 128) / 127;
    let east = right * abs(right);
    let north = up * abs(up);
    let slope = vec2f(flat_over(east, wider.share), flat_over(north, wider.share));
    let roots = vec2f(flat_over(right, wider.share), flat_over(up, wider.share));
    (*sum).rises += counts * mix(roots * abs(roots), slope, local);
    // A plateau among steep slopes belongs to the same range. The outer readings stay in the two-sample gutter.
    var rough = sqrt(flat_over(east * east + north * north, wider.share));
    if wide > under.pixel && off > -1 {
      let dx = vec2f(2.8, 0);
      let dy = dx.yx;
      let near = vec4f(slope_near(pixel - dx, size, layer), slope_near(pixel + dx, size, layer),
        slope_near(pixel - dy, size, layer), slope_near(pixel + dy, size, layer));
      rough += smoothstep(1, 2, wide / under.pixel) * (dot(near, vec4f(0.55)) - 0.40 * rough);
    }
    (*sum).rugged += counts * local * rough;
  } else {
    let roots = (textureSampleLevel(grounds, round_again, pixel / size, layer, 0).xy * 255 - 128) / 127;
    (*sum).rises += counts * roots * abs(roots);
  }
  // Even before there is room for ink the water in a valley still shows. Where many sample points meet
  // in one pixel, the wash of the land already includes it.
  if local <= 0 || looks > 1 { return; }
  let long = 2 * wide / under.pixel;
  let rivers = textureGather(2, grounds, by_itself, round, layer) * LINE_STEPS;
  var roads = vec4f(LINE_STEPS);
  if eye.drawn > 0 { roads = textureGather(3, grounds, by_itself, round, layer) * LINE_STEPS; }
  var off_line = vec2f(flat_over(rivers, wider.share), flat_over(roads, wider.share));
  // Next to no pixel lies close to a line, and only those look further round them.
  if has_line(rivers) {
    let rows = LINE_STEPS * rows_of(
      textureGather(2, grounds, by_itself, round, layer, vec2i(-1, -1)),
      textureGather(2, grounds, by_itself, round, layer, vec2i(1, -1)),
      textureGather(2, grounds, by_itself, round, layer, vec2i(-1, 1)),
      textureGather(2, grounds, by_itself, round, layer, vec2i(1, 1)),
    );
    off_line.x = from_line(rows, wider.share, false);
    if off_line.x > 0.04 && long > 1.5 {
      let joined = min(off_line.x, at_fork(rows, wider.share));
      off_line.x = mix(off_line.x, joined, smoothstep(1.5, 3, long));
    }
  }
  if has_line(roads) {
    off_line.y = from_line(LINE_STEPS * rows_of(
      textureGather(3, grounds, by_itself, round, layer, vec2i(-1, -1)),
      textureGather(3, grounds, by_itself, round, layer, vec2i(1, -1)),
      textureGather(3, grounds, by_itself, round, layer, vec2i(-1, 1)),
      textureGather(3, grounds, by_itself, round, layer, vec2i(1, 1)),
    ), wider.share, true);
  }
  // The open floor of a mapped valley runs along the line even where the slope samples look across it.
  (*sum).valley += counts * (1 - smoothstep(0.05, 0.85, off_line.x));
  // A road comes with what the ground looks like now.
  // Retain a readable channel where an old map is magnified. The source
  // supplies its axis. A broader stroke here makes no claim about width.
  // Taper the emphasis out over a wider region. A narrow river on the
  // scale of a continent must read as a line, even on coarse source tiles.
  let nib = pen * (1 + smoothstep(1, 9, long / pen) * (1.02 + 0.68 * smoothstep(5, 32, long / pen))
    * (1 - smoothstep(0.044, 0.090, span)));
  let broad = 0.96 * local * smoothstep(0.75, 1.48, long) * (1 - smoothstep(0, 1.28 * pen, long * off_line.x));
  let river = mix(broad, river_line(long * off_line.x, nib), eye.drawn);
  // At large magnification a road's line has to span the uncertainty of
  // a quantised distance. Bound its thickness by a share of the pen.
  let stroke = pen * (1 + 0.68*smoothstep(10, 41, long/pen));
  let lines = vec2f(river, (1 - left.y) * road_line(long * off_line.y, stroke));
  (*sum).lines += counts * lines;
}

fn slope_near(at: vec2f, size: f32, layer: u32) -> f32 {
  let root = (textureSampleLevel(grounds, round_again, at / size, layer, 0).xy * 255 - 128) / 127;
  return dot(root, root);
}

// How fast the shares of the two shores change along the ground, for each pixel of the first texture. `next`: how far off the
// next pixel of the second texture is, which holds the dates. It is as large as two of the first.
fn goes_over(at: vec2f, layer: u32, next: f32) -> f32 {
  let aside = vec2f(next, 0);
  let right = came_to_shore(at + aside, layer) - came_to_shore(at - aside, layer);
  let up = came_to_shore(at + aside.yx, layer) - came_to_shore(at - aside.yx, layer);
  return length(vec2f(right, up)) / (4 * NUMBERS_OF_CHANGE);
}

fn came_to_shore(at: vec2f, layer: u32) -> f32 {
  return textureSampleLevel(grounds, round_again, at, layer, 0).z * 255;
}

// What a picture says of the ground at one spot: its colour, and how far the shore is, in pixels.
struct OfSpot {
  colour: vec3f,
  off: f32,
}

// Where a tile begins in its layer of the textures.
fn start_of(slot: u32) -> vec2f {
  let in_layer = slot % (PICTURES_ACROSS * PICTURES_ACROSS);
  let corner = vec2f(vec2u(in_layer % PICTURES_ACROSS, in_layer / PICTURES_ACROSS)) * (TILE_PIXELS + 2 * GUTTER);
  return corner + GUTTER;
}

// How far inside the land a place on a tile lies, in pixels of the tile, and how fast that grows to the right and up.
fn shore_on(slot: u32, place: OnTile) -> vec3f {
  let layer = slot / (PICTURES_ACROSS * PICTURES_ACROSS);
  let size = (TILE_PIXELS + 2 * GUTTER) * f32(PICTURES_ACROSS);
  let four = four_round(place, 256);
  let round = (start_of(slot) + vec2f(four.first) + 1) / size;
  return steps_in(textureGather(3, pictures, by_itself, round, layer), four.share) / STEPS_A_PIXEL;
}

// The same in pixels of the picture. `wide`: how large a pixel of the tile is, in radii.
fn off_shore(shore: vec3f, wide: f32, under: Under) -> f32 {
  // Along the way to the shore a pixel is as long as the ground lies aslant there.
  return shore.x * wide / (under.pixel * aslant(shore.yz, under));
}

// The last number that a spot can begin to change at, and how many go by while it does, as in `contract/pictures.ts`.
const LAST_CHANGE = 247.0;
const NUMBERS_OF_CHANGE = 8.0;

// Lays over a spot what is left of the ground before, and gives how much that is: of its shore, and of its colours. `there`:
// where the spot lies on the tile of that ground, from the left and up. `wide`: how large a pixel of that is, in radii.
// `is_wet`: whether the look that it lies over has water there.
fn add_before(
  spot: ptr<function, OfSpot>,
  before: Before,
  there: vec2f,
  wide: f32,
  under: Under,
  is_wet: bool,
) -> vec2f {
  let slot = before.slot - 1;
  let layer = slot / (PICTURES_ACROSS * PICTURES_ACROSS);
  let size = (TILE_PIXELS + 2 * GUTTER) * f32(PICTURES_ACROSS);
  let at = (start_of(slot) + vec2f(there.x, TILE_PIXELS - there.y)) / size;
  // When its shore came to where it is, and when its colours came. The sea can be older than the fields behind the shore.
  let came = min(textureSampleLevel(grounds, round_again, at, layer, 0).zw * 255, vec2f(LAST_CHANGE));
  var left = 1 - saturate((before.reached * 255 - came) / NUMBERS_OF_CHANGE);
  // The look that it lies over has no colours for the floor of its own waters.
  if before.shores_alone { left.y = select(0.0, left.x, is_wet); }
  let place = OnTile(vec2i(0), vec2i(floor(there)), fract(there));
  var shore = vec3f(0);
  if left.x > 0 { shore = shore_on(slot, place); }
  // An ice age is dry as well. What is a desert now was one then, whatever grew there between two of them, and no lake lay
  // on what is land now.
  if under.ice > 0 && !is_wet {
    let is_dry = select(is_desert((*spot).colour), 1, shore.x < 0);
    left *= 1 - is_dry * smoothstep(0.35, 0.6, under.ice);
  }
  if left.y > 0 {
    let colour = textureSampleLevel(pictures, round_again, at, layer, 0).rgb;
    (*spot).colour = mix((*spot).colour, colour, left.y);
  }
  if left.x > 0 {
    let own = (*spot).off;
    let old = off_shore(shore, wide, under);
    (*spot).off = mix(own, old, left.x);
    // Where the sea comes over flat land, the two distances go over into each other within a few pixels of its edge. As they
    // stand they would make the line of that shore far too thin.
    if left.x < 1 && own * old < 0 {
      (*spot).off /= max(1, abs(old - own) * goes_over(at, layer, 2 / size) * under.pixel / wide);
    }
  }
  return left;
}

// How surely a colour is that of sand and bare rock under a dry sky: bright, and far redder than it is green.
fn is_desert(colour: vec3f) -> f32 {
  return smoothstep(1.1, 1.35, colour.r / max(colour.g, 0.01)) * smoothstep(0.1, 0.16, greyness(colour));
}

// How many steps of the second texture the largest distance to a line is that it can tell.
const LINE_STEPS = 255.0 / 32 / 2;

// Whether a line may pass between four pixels, or so close to them that it shows there. Gather gives their distances from
// the lower left round to the upper left.
fn has_line(four: vec4f) -> bool {
  return min(min(four.x, four.y), min(four.z, four.w)) < 1;
}

fn flat_over(four: vec4f, share: vec2f) -> f32 {
  return mix(mix(four.w, four.z, share.x), mix(four.x, four.y, share.x), share.y);
}

// Four rows of four pixels, from the top down, out of what four gathers give.
fn rows_of(upper_left: vec4f, upper_right: vec4f, lower_left: vec4f, lower_right: vec4f) -> mat4x4f {
  return mat4x4f(
    vec4f(upper_left.wz, upper_right.wz),
    vec4f(upper_left.xy, upper_right.xy),
    vec4f(lower_left.wz, lower_right.wz),
    vec4f(lower_left.xy, lower_right.xy),
  );
}

// On an averaged map a road can run between two high rows of distances.
// Require the same broad minimum across all four columns with higher
// samples on both flanks. A hump along the road may instead be two ends.
fn continuous_trough(rows: mat4x4f) -> bool {
  let low = min(rows[1], rows[2]);
  let hi = max(low.xy, low.zw);
  let lo = min(low.xy, low.zw);
  return max(hi.x,hi.y) - min(lo.x,lo.y) < 0.16 &&
    all(low > vec4f(0.7)) && all(low < vec4f(1)) &&
    all(min(rows[0],rows[3]) > low+0.18);
}

// How far a place is from the middle of a line, in steps from one pixel to the next. It lies between the four pixels in the
// middle of sixteen, of which each knows how far the line is, and not on which side.
//
// Across a line those distances fall and rise again. So they lie like a valley, and the line runs along its bottom. This
// lays a smooth cloth over them, and tells from how that leans and bends how far away the bottom is. What folds a tile
// rounds the valley off, but it leaves the bottom where it was. So a line comes out in one piece, however close the eye is.
fn from_line(rows: mat4x4f, share: vec2f, road: bool) -> f32 {
  let across = smooth_at(share.x);
  let down = smooth_at(share.y);
  let level = rows * down.height;
  let leaning = rows * down.lean;
  let height = dot(level, across.height);
  let lean = vec2f(dot(level, across.lean), dot(leaning, across.height));
  let bend = vec3f(dot(level, across.bend), dot(rows * down.bend, across.height), dot(leaning, across.lean));
  // The way across the valley is that in which the cloth bends the most.
  let most = 0.5 * (bend.x + bend.y) + length(vec2f(0.5 * (bend.x - bend.y), bend.z));
  if most < FLAT { return height; }
  let one = vec2f(bend.z, most - bend.x);
  let other = vec2f(most - bend.y, bend.z);
  let longer = select(other, one, dot(one, one) > dot(other, other));
  let way = longer / max(length(longer), 1e-6);
  let steps = abs(dot(lean, way)) / most;
  // The sides of the valley get straighter further up, and there the cloth is as high as the line is far.
  let off = min(steps / (1 + 0.4 * min(steps, 1) * min(steps, 1)), height);
  // Past the end of a line, and outside a corner, the cloth rises along the valley too. Between the ends of two lines it is
  // level there, but lies far too high.
  let along = abs(dot(lean, vec2f(-way.y, way.x)));
  if road && height-off > 0.9 && along < 0.3 {
    if (abs(way.y) > 0.84 && continuous_trough(rows)) ||
       (abs(way.x) > 0.84 && continuous_trough(transpose(rows))) { return off; }
  }
  let is_past = max(smoothstep(0.3, 0.8, along), smoothstep(0.9, 1.3, height - off));
  return max(off, height * is_past);
}

// At a confluence a single direction of greatest bend can run straight between two branches.
// Look for the V of the distance on each outside edge of the same square of sixteen readings.
// The result is where it crosses the row between the two middle samples, or -1 for no crossing.
fn crosses_row(row: vec4f) -> f32 {
  let low = min(row.y, row.z);
  if abs(row.y + row.z - 1) > 0.18 || min(row.x, row.w) < low + 0.20 { return -1; }
  return 0.5 * (1 + row.y - row.z);
}

// A crossing at opposite edges gives the through line. A third arm ends on that line.
// A run that reaches the next row of low samples can continue to their edge as well.
fn branch(rows: mat4x4f, at: vec2f, ends: vec2f, across: vec2f) -> f32 {
  if all(ends < vec2f(0)) { return 2; }
  if all(ends >= vec2f(0)) {
    // Without an incoming arm a straight stretch has one unambiguous valley of its own.
    let sides = min(rows[0].xw, rows[3].xw);
    let other = max(rows[0].xw, rows[3].xw);
    if all(across < vec2f(0)) && !any((sides < vec2f(0.65)) & (other - sides > vec2f(0.55))) { return 2; }
    if abs(ends.x - ends.y) > 0.23 { return 2; }
    return abs(at.x - mix(ends.x, ends.y, (at.y + 1) / 3));
  }
  let from_top = ends.x >= 0;
  let off = abs(at.x - max(ends.x, ends.y));
  if all(across >= vec2f(0)) {
    let past = at.y - mix(across.x, across.y, (at.x + 1) / 3);
    return max(off, select(-past, past, from_top));
  }
  let next = select(rows[2], rows[1], from_top);
  let ahead = select(rows[1], rows[2], from_top);
  if all(ahead < vec4f(0.68)) && abs(crosses_row(next) - max(ends.x, ends.y)) < 0.14 { return off; }
  return 2;
}

fn at_fork(rows: mat4x4f, at: vec2f) -> f32 {
  // No fork where the four nearest readings are on one side of the bend.
  if any(max(rows[1].yz, rows[2].yz) > vec2f(0.83)) { return 2; }
  let columns = transpose(rows);
  let along = vec2f(crosses_row(rows[0]), crosses_row(rows[3]));
  let across = vec2f(crosses_row(columns[0]), crosses_row(columns[3]));
  return min(branch(rows, at, along, across), branch(columns, at.yx, across, along));
}

// Where the cloth bends less than this, there is no valley.
const FLAT = 0.1;

// How much each of four pixels in a row counts for how high something smooth lies over a place between the middle two, for
// how it leans there, and for how it bends.
struct Smooth {
  height: vec4f,
  lean: vec4f,
  bend: vec4f,
}

fn smooth_at(share: f32) -> Smooth {
  let on = share;
  let back = 1 - share;
  return Smooth(
    vec4f(back * back * back, (3 * on - 6) * on * on + 4, (3 * back - 6) * back * back + 4, on * on * on) / 6,
    vec4f(-back * back, (3 * on - 4) * on, (4 - 3 * back) * back, on * on) / 2,
    vec4f(back, 3 * on - 2, 3 * back - 2, on),
  );
}
