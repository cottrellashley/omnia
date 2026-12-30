// The cover of the ground: every patch, and every stretch of a way, drawn flat into the picture of the cover, as the eye
// sees the ground before its heights are added. `chip.ts` beside the shapes of the kit says what stands in a row.

// What the cover asks of a page besides its own numbers.
struct OnPattern {
  // Where its near place lies on the pattern of the ground, in metres. Then the same place on the patterns that come again
  // after 96 m and after 98,304 m.
  near: vec2f,
  close: vec2f,
  far: vec2f,
  // How much higher the flat ground is than the height that the page counts from, in widths.
  higher: f32,
  // How far its street lamps have come out, from 0 to 1.
  lamps: f32,
  // Before which row of its shelf the lowest layer of its ground ends.
  lowest_ends: f32,
  // How many of the lamps on that ground are lit in that year, as a share.
  lit: f32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> stays: array<Stay>;
// One shelf of faces. The rows of the cover on a page stand there behind its faces.
@group(0) @binding(2) var<storage, read> rows: array<vec4u>;
@group(0) @binding(3) var<storage, read> pages: array<StaysPage>;
@group(0) @binding(4) var<storage, read> page_of_piece: array<u32>;
@group(0) @binding(5) var<storage, read> patterns: array<OnPattern>;
// What the looks are made of.
@group(0) @binding(6) var round_again: sampler;
@group(0) @binding(7) var brick: texture_3d<f32>;
@group(0) @binding(8) var ranges: texture_3d<f32>;
@group(0) @binding(9) var cells: texture_3d<f32>;
// What those of natural ground are made of. The other looks do not read them.
@group(1) @binding(0) var prints: texture_2d_array<f32>;
@group(1) @binding(1) var plates: texture_2d_array<f32>;
// The pieces of ground in the picture, for `kept.wgsl` in the kit.
@group(0) @binding(10) var<storage, read> rims: Rims;
// The look of the balls under their cover, worked out for every second pixel each way.
@group(0) @binding(11) var under_colours: texture_2d<f32>;
@group(0) @binding(12) var under_rest: texture_2d<f32>;
@group(0) @binding(13) var under_lamps: texture_2d<f32>;
@group(0) @binding(14) var between_pixels: sampler;
// The winter on that ground, for `winter.wgsl` in the kit.
@group(0) @binding(15) var<uniform> winter: Winter;

// How many rows a piece of a shelf has room for.
override ROWS_A_PIECE: u32;
// Whether this draws the line round each piece, on its outer side. All of a layer have theirs before any of them is
// filled. So where two streets meet, no kerb runs across.
override IS_EDGE: bool;
// Whether this lays ice over water that is frozen at the date. Its pieces are those of the water.
override IS_FROZEN: bool;

struct Piece {
  @builtin(position) at: vec4f,
  // On the pattern of the ground, in metres.
  @location(0) on_ground: vec2f,
  // Along a stretch or a side from its first end, and to the left of it, in metres. A triangle has nothing here.
  @location(1) own: vec2f,
  // How long that stretch or that side is. Then how wide the way is, how far along it the stretch begins, and how long all
  // of it is.
  @location(2) @interpolate(flat) stretch: vec4f,
  // The way of the longest side of a patch.
  @location(3) @interpolate(flat) longest: vec2f,
  @location(4) @interpolate(flat) look: u32,
  @location(5) @interpolate(flat) chance: f32,
  // How far the piece has come out, and how wide a pixel is, in metres.
  @location(6) @interpolate(flat) strength: f32,
  @location(7) @interpolate(flat) pixel: f32,
  // East and north of the place of the piece, in metres.
  @location(8) place: vec2f,
  // How far the lamps have come out that throw a light of their own there, and how much light the others give in that year.
  // Then which way the rows of a field run on the pattern of the ground. A chip hands on 16 of these at most, so they share one.
  @location(9) @interpolate(flat) told: vec4f,
  // What the year does to whatever grows there, as `StaysPage` has it.
  @location(10) @interpolate(flat) year: vec4f,
  // On the pattern that comes again after 96 m. Then what leads from the first pattern to the one that does so after
  // 98,304 m, and how much further off the eye meets the ground for each metre that it lies lower.
  @location(11) close: vec2f,
  @location(12) @interpolate(flat) further: vec4f,
  // How fast a place moves along each of the two ways of the pattern, for a step on the ground as the eye sees it.
  @location(13) @interpolate(flat) right: vec3f,
  @location(14) @interpolate(flat) up: vec3f,
  // Positive for a patch coming in, negative for one going away, zero for a patch in both surveys.
  @location(15) @interpolate(flat) change: f32,
}

// How far round a line the soft edge of a pixel may reach, in pixels. The ground is seen aslant, so it is more than one.
const SOFT = 2.0;

// A triangle, or a stretch of a way with a round end on both sides.
@vertex
fn lay(@builtin(vertex_index) corner: u32, @builtin(instance_index) at: u32) -> Piece {
  let row = rows[at];
  let which = page_of_piece[at / ROWS_A_PIECE];
  let page = pages[which];
  let stay = stay_of(row, page);
  var piece: Piece;
  let current = is_drawn(stay, page);
  var other = current;
  if page.beside_share != 0 {
    var beside = page;
    beside.reached = page.beside_reached;
    other = is_drawn(stay, beside);
  }
  if !current && !other { return piece; }
  piece = piece_of(at, stay, which);
  if current != other {
    let earlier = page.beside_share < 0;
    let gone = select(page.beside_share, 1 + page.beside_share, earlier);
    piece.change = select(-gone, gone, current == earlier);
  }
  if !is_stretch(row) {
    return put(piece, corner_of(row, min(corner, 2)), stay, which);
  }
  let starts = corner_of(row, 0);
  let ends = corner_of(row, 1);
  let long = length(ends - starts);
  let ahead = (ends - starts) / long;
  let wide = f32(row.z & 0xfff) * 2 * step_of(row);
  piece.stretch = vec4f(long, wide, f32(row.z >> 12) / 16, f32(row.w >> 13) / 16);
  let reach = wide / 2 + outside_of(piece.look) + SOFT * piece.pixel / eye.cover_fine;
  let share = vec2f(vec2u(corner, corner >> 1) & vec2u(1));
  piece.own = vec2f(mix(-reach, long + reach, share.x), mix(-reach, reach, share.y));
  return put(piece, starts + piece.own.x * ahead + piece.own.y * vec2f(-ahead.y, ahead.x), stay, which);
}

// The strip along one side of a triangle that lies on the outline of its patch. Without it the edge would be jagged.
@vertex
fn lay_rim(@builtin(vertex_index) corner: u32, @builtin(instance_index) of_side: u32) -> Piece {
  let at = of_side / 3;
  let side = of_side % 3;
  let row = rows[at];
  let which = page_of_piece[at / ROWS_A_PIECE];
  let page = pages[which];
  let stay = stay_of(row, page);
  var piece: Piece;
  if ((row.w >> (13 + side)) & 1) == 0 || !is_drawn(stay, page) { return piece; }
  piece = piece_of(at, stay, which);
  let starts = corner_of(row, side);
  let ends = corner_of(row, (side + 1) % 3);
  let long = length(ends - starts);
  if long == 0 { return Piece(); }
  let ahead = (ends - starts) / long;
  piece.stretch = vec4f(long, 0, 0, 0);
  let reach = outside_of(piece.look) + SOFT * piece.pixel / eye.cover_fine;
  let share = vec2f(vec2u(corner, corner >> 1) & vec2u(1));
  // The patch lies to the left of its outline.
  piece.own = vec2f(mix(-reach, long + reach, share.x), mix(-reach, 0.5 * piece.pixel, share.y));
  return put(piece, starts + piece.own.x * ahead + piece.own.y * vec2f(-ahead.y, ahead.x), stay, which);
}

fn stay_of(row: vec4u, page: StaysPage) -> Stay {
  return stays[page.first + (row.w & 0x1ff)];
}

fn is_stretch(row: vec4u) -> bool {
  return ((row.w >> 9) & 1) == 1;
}

// A corner of a triangle, or an end of a stretch, in metres from the place of the stay.
fn corner_of(row: vec4u, which: u32) -> vec2f {
  let both = row[which];
  let steps = vec2i(i32(both << 16), i32(both)) >> vec2u(16);
  return vec2f(steps) * step_of(row);
}

// How long a step of a corner is, in metres.
fn step_of(row: vec4u) -> f32 {
  return exp2(f32((row.w >> 10) & 7) - 5);
}

fn outside_of(look: u32) -> f32 {
  return select(0, EDGES_WIDE[look], IS_EDGE);
}

fn piece_of(at: u32, stay: Stay, which: u32) -> Piece {
  let page = pages[which];
  var piece: Piece;
  piece.look = min(stay.high >> 24, GROUND_SORTS - 1);
  let way = large_enough(stay, page) * come_in(page.sunk, f32(at) < patterns[which].lowest_ends);
  piece.strength = out_in_its_part(way, stay);
  // A field says itself which way its rows run, in steps of half a round, and which number it has by chance. So it looks
  // the same on every page that holds a part of it.
  let along = f32((stay.own >> 16) & 0xff) * (3.1415927 / 256);
  let own = stay.own >> 24;
  piece.told = vec4f(0, 0, select(vec2f(1, 0), vec2f(cos(along), sin(along)), own > 0));
  piece.chance = select(chance_of(stay), f32(own) / 256, own > 0);
  piece.pixel = pixel_at(0, eye) / page.metre;
  let turned = f32((rows[at].w >> 16) & 0xff) * (1.5707964 / 256);
  piece.longest = vec2f(cos(turned), sin(turned));
  piece.year = page.year;
  return piece;
}

// How far the cover of a page has come in that came late. The lowest layer of a ground lies under all others, and it shows
// only where nothing else does. So it comes last. Else it would shine through them on the way, and open water would turn
// pale. It never shows by more than a hundredth through what came together with it.
fn come_in(sunk: f32, is_lowest: bool) -> f32 {
  let left = 1 - sunk;
  return select(1 - sunk * sunk * sunk, left * left * left * left, is_lowest);
}

// How far a piece is out that comes out in a part of the way alone. `packed.ts` beside the shapes of the kit says why.
fn out_in_its_part(way: f32, stay: Stay) -> f32 {
  // A field has other things to say in these bits. It comes out with all that people made.
  if (stay.own >> 24) > 0 { return saturate(way * STEPS_OF_WAY / OF_PEOPLE); }
  let begins = f32((stay.own >> 16) & 0xf);
  let left = f32((stay.own >> 20) & 0xf);
  return saturate((way * STEPS_OF_WAY - begins) / (STEPS_OF_WAY - begins - left));
}

const STEPS_OF_WAY = 12.0;
// What people made of the ground comes out in so many of them, before all that lies under it.
const OF_PEOPLE = 4.0;

// Puts a place of a piece where the eye sees it on the ground.
fn put(piece: Piece, place: vec2f, stay: Stay, which: u32) -> Piece {
  let page = pages[which];
  let standing = placed(stay, page);
  // The stay stands on its ground. Here it is laid on the flat one, which falls away to every side as the ball does. The
  // higher that lies, the further all its places lie from each other.
  let pattern = patterns[which];
  let high = pattern.higher - height_of(stay, page);
  let far = place * page.metre * (1 + high / page.radius);
  let point = standing.foot + standing.axes * vec3f(far, high - dot(far, far) / (2 * page.radius));
  var put = piece;
  put.place = place;
  put.told = vec4f(pattern.lamps, lamps_give(pattern.lit), piece.told.zw);
  let along = along_the_cube(point - page.near, page) / page.metre;
  put.on_ground = pattern.near + along;
  put.close = pattern.close + along;
  // The ways of the pattern are those of its face of the cube, and each step on them is one of an angle.
  let near = page.near_on_face;
  let out = inverseSqrt(1 + dot(near, near));
  put.right = (page.face[0] - near.x * page.face[2]) / (out * (1 + near.x * near.x));
  put.up = (page.face[1] - near.y * page.face[2]) / (out * (1 + near.y * near.y));
  let rises = max(dot(vec3f(page.face[0].z, page.face[1].z, page.face[2].z), vec3f(near, 1)) * out, 0.2);
  put.further = vec4f(pattern.far - pattern.near, -vec2f(put.right.z, put.up.z) / rises);
  put.at = onto_cover(in_picture(point, eye), eye);
  return put;
}

// How far a point lies from the near place of a page along the two ways of its face of the cube, in widths on the ground.
fn along_the_cube(way: vec3f, page: StaysPage) -> vec2f {
  let steps = (way * page.face) / page.radius;
  let near = page.near_on_face;
  let further = (steps.xy - near * steps.z) / (1 / sqrt(1 + dot(near, near)) + steps.z);
  return page.radius * further / (1 + near * (near + further));
}

// Match the world-anchored, periodic reconstruction in land-dates.ts. All layers use the same front.
fn survey_sample(x: i32, y: i32) -> f32 {
  var h = u32(x & 63) * 1664525u + u32(y & 63) * 1013904223u;
  h = (h ^ (h >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  return f32(h ^ (h >> 16u)) / 4294967296.0;
}

fn survey_front(at: vec2f) -> f32 {
  var p = at / 1536;
  var front = 0.5;
  var strength = 0.625;
  for (var octave = 0; octave < 6; octave += 1) {
    let cell = vec2i(floor(p));
    let t = smoothstep(vec2f(0), vec2f(1), fract(p));
    let a = mix(survey_sample(cell.x, cell.y), survey_sample(cell.x + 1, cell.y), t.x);
    let b = mix(survey_sample(cell.x, cell.y + 1), survey_sample(cell.x + 1, cell.y + 1), t.x);
    front += strength * (0.5 - mix(a, b, t.y));
    p = 2 * p + vec2f(-p.y, p.x);
    strength *= 0.58;
  }
  return clamp(front, 0.03, 0.97);
}

@fragment
fn paint(piece: Piece) -> Cover {
  // How far a pixel goes along each of the two ways of the piece, to the right and down.
  let right = dpdx(piece.own);
  let down = dpdy(piece.own);
  // The same for its place in a patch, along the longest side of that and across.
  let turn = mat2x2f(piece.longest.x, -piece.longest.y, piece.longest.y, piece.longest.x);
  let fine = abs(turn * dpdx(piece.place)) + abs(turn * dpdy(piece.place));
  let is_way = piece.stretch.y > 0;
  let is_rim = piece.stretch.x > 0 && !is_way;
  // The same world-space front as besideAt. The point belongs to exactly one survey, across all of its layers.
  if piece.change != 0 {
    let front = survey_front(piece.on_ground + piece.further.xy);
    if (front < abs(piece.change)) != (piece.change > 0) { discard; }
  }
  var much = piece.strength;
  if piece.stretch.x > 0 {
    let along = clamp(piece.own.x, 0, piece.stretch.x);
    // From the closest place on the line to this one. Within a patch there is no edge.
    let from_line = vec2f(piece.own.x - along, select(piece.own.y, min(piece.own.y, 0), is_rim));
    let far = length(from_line);
    let way = select(vec2f(0, 1), from_line / far, far > 0);
    let pixel = max(length(vec2f(dot(right, way), dot(down, way))), 1e-6);
    let half = piece.stretch.y / 2 + outside_of(piece.look);
    // A way may be narrower than a pixel. Then it covers a share of it.
    let covered = select(band(far, -half, half, pixel), saturate(1 - (far - half) / pixel), is_rim);
    much *= covered;
  }
  if much <= 0.002 { discard; }

  var spot: Spot;
  spot.at = piece.on_ground;
  spot.close = piece.close;
  spot.far = piece.on_ground + piece.further.xy;
  spot.own = turn * piece.place;
  spot.fine = fine;
  spot.pixel = piece.pixel;
  spot.across = piece.pixel * min(eye.pixels.x, eye.pixels.y);
  spot.chance = piece.chance;
  spot.further = piece.further.zw;
  spot.year = piece.year;
  spot.rows = piece.told.zw;
  if IS_EDGE { return painted(in_its_winter(level(EDGES[piece.look], 0, 1), spot, piece), piece, 0, much); }
  if is_way {
    spot.own = piece.own + vec2f(piece.stretch.z, 0);
    spot.fine = abs(right) + abs(down);
    spot.wide = piece.stretch.y;
    spot.long = piece.stretch.w;
  }
  // By day nobody asks for the light of the lamps.
  var lamps = 0.0;
  if eye.lit > 0 { lamps = piece.told.y * lamps_over(piece.look, spot, piece.told.x); }
  if IS_FROZEN {
    let point = in_the_winter(piece);
    much *= frozen(spot, point, pixel_at(point.z, eye));
    if much <= 0.002 { discard; }
    return painted(look_at(piece.look, spot), piece, lamps, much);
  }
  return painted(in_its_winter(look_at(piece.look, spot), spot, piece), piece, lamps, much);
}

// The same ground with the snow or the ice that lies there at the date.
fn in_its_winter(ground: Ground, spot: Spot, piece: Piece) -> Ground {
  if winter.ball == 0 || is_ice(piece.look) { return ground; }
  let point = in_the_winter(piece);
  return in_winter(ground, spot, point, pixel_at(point.z, eye));
}

// Where a spot lies, as `winter.wgsl` asks for it.
fn in_the_winter(piece: Piece) -> vec3f {
  return on_level_ground(held_at(piece.at.xy, eye), winter.middle);
}

fn painted(ground: Ground, piece: Piece, lamps: f32, much: f32) -> Cover {
  let leans = ground.leans.x * piece.right + ground.leans.y * piece.up;
  return covering(ground.colour, ground.gloss, leans.xy, vec2f(lamps, ground.ink), much * ground.much);
}

struct Kept {
  @builtin(position) at: vec4f,
  // In widths from the middle of the picture.
  @location(0) place: vec2f,
}

// This says how much counts of all that is laid by then, and draws nothing itself.
@vertex
fn whole(@builtin(vertex_index) corner: u32) -> Kept {
  let at = vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1;
  return Kept(vec4f(at, 0, 1), held_by_cover(at, eye));
}

@fragment
fn keep(kept: Kept) -> Cover {
  // The blend goes by the last number of each picture alone.
  let much = vec4f(kept_at(kept.place)*visible_cover(kept.place));
  return Cover(much, much, much);
}

// Lays that look under all that is there. It lies in pictures half as wide and half as high.
@fragment
fn spread_under(kept: Kept) -> Cover {
  let at = kept.at.xy / 2 / vec2f(textureDimensions(under_colours));
  let ink = textureSampleLevel(under_lamps, between_pixels, at, 0).g;
  return Cover(
    textureSampleLevel(under_colours, between_pixels, at, 0),
    textureSampleLevel(under_rest, between_pixels, at, 0),
    vec4f(0, ink, 0, 1),
  );
}
