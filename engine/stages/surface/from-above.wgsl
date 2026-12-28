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
  // How much of it shows: none where no tile is held, and a part of it while the globe goes over to its tiles, or while the
  // picture itself comes in.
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
  leans: vec3f,
  // How strong the line of a river is there, and that of a road.
  lines: vec2f,
  // How large its own pixels are there, in radii of the ball.
  mapped: f32,
}

// What the picture of a ball says of a spot. A ball without one has no sheet for it, and then nothing shows.
fn picture_at(ball: u32, spot: Ground, toward: vec3f, square: f32, pixel: f32) -> FromAbove {
  var seen = FromAbove();
  for (var which = balls[ball].picture; which > 0; which = 0) {
    let axes = balls[ball].axes;
    let under = Under(spot.up * axes, on_carrier(sheets[which - 1].carrier, spot), toward * axes, square, pixel);
    let pen = max(1, min(eye.pixels.x, eye.pixels.y) / 720);
    seen = from_above(which - 1, under, balls[ball].pictured, balls[ball].steeper, pen);
  }
  return seen;
}

// The same with what is finer than its own pixels.
fn grained(seen: FromAbove, grain: vec4f) -> FromAbove {
  var finer = seen;
  finer.leans += grain.xyz;
  finer.colour *= max(1 + grain.w, 0.2);
  return finer;
}

// Whether nothing of the body itself is seen through its picture: the pixel is land, and no line of a river runs there.
fn hides_body(seen: FromAbove) -> bool {
  return seen.share >= 1 && seen.land >= 1 && (eye.drawn <= 0 || seen.lines.x <= 0);
}

// The ground of a body with its picture over it. `ground`: what the body is like by itself, and `living`: whether plants
// grow on its land, 1 or 0.
fn with_picture(ground: Skin, seen: FromAbove, living: f32) -> Skin {
  let land = seen.land;
  let from_space = mix(seen.colour, land_from_space(seen.colour), living);
  let natural = mixed(ground, Skin(from_space, 0, seen.leans, 1, vec3f(0), 0), land);
  let skin = mixed(ground, natural, seen.share);
  if eye.drawn <= 0 { return skin; }

  // In ink and colour. Open water is told by how smooth it is, and any other pixel by its colour.
  let short = min(eye.pixels.x, eye.pixels.y);
  let river = seen.lines.x * land;
  let road = seen.lines.y;
  let ink = seen.ink * (1 - road);
  let near = near_shore(-seen.off / max(1, short / 720));
  let water = select(ground.colour, mix(DEEP, LIGHT, 0.3 + 0.6 * near), ground.gloss > 0.5);
  let dry = mix(seen.colour, land_in_ink(seen.colour), living);
  var colour = mix(water, mix(dry, water, river), land);
  colour = mix(colour, ROAD, road);
  let is_open = land <= 0 && road <= 0;
  let gloss = select(0.0, select(ground.gloss, gloss_near_shore(near), ground.gloss > 0.5), is_open);
  let drawn = Skin(colour, gloss, seen.leans * land, 1, ground.gives * (1 - land), 0);
  var both = mixed(skin, drawn, seen.share * eye.drawn);
  both.ink = seen.share * ink;
  return both;
}

// Reads the tile under a spot. While its level comes in, the tile over it counts for the rest.
fn from_above(which: u32, under: Under, share: f32, steeper: f32, pen: f32) -> FromAbove {
  var sum = FromAbove();
  let level = sheets[which].level;
  let place = on_tiles(which, under.on);
  let at = place_of_tile(which, under.on.cube.face, place.tile);
  if at == 0 { return sum; }
  let shown = tiles[at - 1];
  if shown.grid < FIRST_SLOT { return sum; }
  let rest = select(1 - sheets[which].counts, 0.0, shown.over < FIRST_SLOT);
  let first = sheets[which].tiles[under.on.cube.face].yz;
  let coarser = shown.coarser;
  let own = over_tile(place, first, coarser);
  add_both(&sum, vec2u(shown.grid, shown.next), shown.gone, level - coarser, own, 1 - rest, under, pen);
  if rest > 0 {
    let over = vec2u(shown.over, shown.over_next);
    add_both(&sum, over, shown.over_gone, level - 1, over_tile(place, first, 1), rest, under, pen);
  }
  sum.share = share;
  let cube = under.on.cube;
  sum.leans = steeper * way_up(sum.rises / sqrt(1 + cube.place.yx * cube.place.yx), under.own, cube);
  return sum;
}

// Adds what a tile shows, and while that goes over into another picture of the same ground, a share of each.
fn add_both(sum: ptr<function, FromAbove>, grids: vec2u, gone: f32, level: u32, place: OnTile, counts: f32, under: Under, pen: f32) {
  let next = select(0.0, gone, grids.y >= FIRST_SLOT);
  if next < 1 { add_tile(sum, grids.x - FIRST_SLOT, level, place, counts * (1 - next), under, pen); }
  if next > 0 { add_tile(sum, grids.y - FIRST_SLOT, level, place, counts * next, under, pen); }
}

fn add_tile(sum: ptr<function, FromAbove>, slot: u32, level: u32, place: OnTile, counts: f32, under: Under, pen: f32) {
  let layer = slot / (PICTURES_ACROSS * PICTURES_ACROSS);
  let in_layer = slot % (PICTURES_ACROSS * PICTURES_ACROSS);
  let corner = vec2f(vec2u(in_layer % PICTURES_ACROSS, in_layer / PICTURES_ACROSS)) * (TILE_PIXELS + 2 * GUTTER);
  let start = corner + GUTTER;
  // The rows run from the top down. The second texture has half as many pixels, and each spot has the same place in both.
  let within = vec2f(place.pixel) + place.share;
  let pixel = start + vec2f(within.x, TILE_PIXELS - within.y);
  let size = (TILE_PIXELS + 2 * GUTTER) * f32(PICTURES_ACROSS);
  (*sum).colour += counts * textureSampleLevel(pictures, round_again, pixel / size, layer, 0).rgb;

  let four = four_round(place, 256);
  let shore = steps_in(textureGather(3, pictures, by_itself, (start + vec2f(four.first) + 1) / size, layer), four.share) / STEPS_A_PIXEL;
  let wide = QUARTER / TILE_PIXELS / f32(1u << level);
  // Along the way to the shore a pixel is as long as the ground lies aslant there.
  let off = shore.x * wide / (under.pixel * aslant(shore.yz, under));
  (*sum).mapped += counts * wide;
  (*sum).land += counts * saturate(0.5 + off);
  (*sum).ink += counts * shore_line(off, pen);
  (*sum).off += counts * off;
  // Small rises are told more finely than great ones.
  let roots = (textureSampleLevel(grounds, round_again, pixel / size, layer, 0).xy * 255 - 128) / 127;
  (*sum).rises += counts * roots * abs(roots);
  // Lines are for ink and colour alone. A river that only one of two levels has comes in as strongly as that level counts.
  if eye.drawn <= 0 { return; }
  let wider = four_round(halved(place), 128);
  let round = (start + 2 * (vec2f(wider.first) + 1)) / size;
  let long = 2 * wide / under.pixel;
  let river = long * from_line(textureGather(2, grounds, by_itself, round, layer) * LINE_STEPS, wider.share);
  let road = long * from_line(textureGather(3, grounds, by_itself, round, layer) * LINE_STEPS, wider.share);
  (*sum).lines += counts * vec2f(river_line(river, pen), road_line(road, pen));
}

// How many steps of the second texture the largest distance to a line is that it can tell.
const LINE_STEPS = 255.0 / 32 / 2;

// How far a place is from the middle of a line, out of the distances of the four pixels round it, all in steps from one
// pixel to the next. Those do not say on which side of the line a pixel lies. So of all the ways in which a line can pass
// between them, this takes the one in which the distance grows by one for each step across it.
fn from_line(four: vec4f, share: vec2f) -> f32 {
  var sides = four;
  // A line that passes between them is near to one of them.
  if min(min(four.x, four.y), min(four.z, four.w)) < 0.75 {
    sides = straighter(sides, four * vec4f(-1, 1, 1, 1));
    sides = straighter(sides, four * vec4f(1, -1, 1, 1));
    sides = straighter(sides, four * vec4f(1, 1, -1, 1));
    sides = straighter(sides, four * vec4f(1, 1, 1, -1));
    sides = straighter(sides, four * vec4f(1, 1, -1, -1));
    sides = straighter(sides, four * vec4f(-1, 1, 1, -1));
  }
  return abs(mix(mix(sides.w, sides.z, share.x), mix(sides.x, sides.y, share.x), share.y));
}

fn straighter(one: vec4f, other: vec4f) -> vec4f {
  return select(one, other, off_by(other) < off_by(one));
}

// How far four distances are from those to a straight line. Gather gives them from the lower left round to the upper left.
fn off_by(four: vec4f) -> f32 {
  let right = 0.5 * (four.y + four.z - four.x - four.w);
  let down = 0.5 * (four.x + four.y - four.z - four.w);
  let twist = four.x + four.z - four.y - four.w;
  let steep = right * right + down * down - 1;
  return twist * twist + steep * steep;
}
