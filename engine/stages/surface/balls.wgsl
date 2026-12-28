// Fills the picture with balls, and with what lies on their ground. Each pixel works out which point of a ball it sees,
// and asks every sheet that lies there what it shows. A sheet is one layer of a map, or what one plate carries in it.

struct Ball {
  // The axes of its ground, as the eye sees them.
  axes: mat3x3f,
  // Its middle, counted from the middle of the picture, in widths of it.
  middle: vec3f,
  radius: f32,
  // The square of the way to its middle, less the square of its radius. Close in, that is a small difference of two
  // large numbers, so it is worked out beforehand.
  beyond: f32,
  // Its number among the things of the plan, counted from 1.
  thing: u32,
  // The look of the body where no layer lies, the look that it comes from, and how far it has come.
  look: u32,
  look_before: u32,
  changed: f32,
  // How far the crossing has gone from the coarse looks, which its parent holds, to its tiles.
  tiled: f32,
  // What carries the sheets on it: the first in the list, and how many.
  first: u32,
  carriers: u32,
  // The box round it in the picture: from the left and the bottom to the right and the top.
  box: vec4f,
  // How many layers lie on it.
  layers: u32,
  // How strong it is drawn.
  strength: f32,
  // How cloudy its sky is, from 0 to 1.
  clouds: f32,
  // How much of its ground may be drawn: ALL of it, only WHAT_TILES_TELL, or nothing yet.
  told: u32,
}

// What carries some sheets: a plate, or the ground itself.
struct Carrier {
  // The axes that its tiles are cut along, as the eye sees them.
  axes: mat3x3f,
  // A circle round all that its sheets show in this picture: the way to its middle, and the cosine of its reach.
  round: vec4f,
  first: u32,
  sheets: u32,
}

struct Sheet {
  // Its layer, counted from the lowest.
  layer: u32,
  look: u32,
  level: u32,
  // How much the tiles of the level count beside those of the level over it.
  counts: f32,
  // For each face of the cube, where its tiles stand in the table: the first place, the first tile across and up, and
  // how many there are across and up.
  tiles: array<vec4u, 6>,
  // For each face, its coarse look: a grid, the grid that it goes over into, and how far it has gone.
  coarse: array<vec4u, 6>,
}

// What one tile shows: a grid, the grid that it goes over into, and how far it has gone. Then by how many levels the two
// are coarser than the tile. Then the first three again for the tile over it.
struct Tile {
  grid: u32,
  next: u32,
  gone: f32,
  coarser: u32,
  over: u32,
  over_next: u32,
  over_gone: f32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> balls: array<Ball>;
@group(0) @binding(2) var<storage, read> carriers: array<Carrier>;
@group(0) @binding(3) var<storage, read> sheets: array<Sheet>;
@group(0) @binding(4) var<storage, read> tiles: array<Tile>;
// For each tile that a sheet may have, its place in the list above, counted from 1.
@group(0) @binding(5) var<storage, read> table: array<u32>;
@group(0) @binding(6) var grids: texture_2d_array<f32>;
@group(0) @binding(7) var looks: texture_2d_array<f32>;
@group(0) @binding(8) var by_itself: sampler;
// What the looks are made of.
@group(0) @binding(9) var round_again: sampler;
@group(0) @binding(10) var brick: texture_3d<f32>;
@group(0) @binding(11) var ranges: texture_3d<f32>;
@group(0) @binding(12) var cells: texture_3d<f32>;

// How many slots of the two pools lie side by side in one layer of their textures.
override TILES_ACROSS: u32;
override LOOKS_ACROSS: u32;

// What stands in the place of a grid where there is none.
const NOTHING = 0u;
const WHOLE = 1u;
const NOT_HELD = 2u;
const FIRST_SLOT = 3u;

// The pixels of a grid, as contract/grids.ts lays them out.
const TILE_PIXELS = 256.0;
const LOOK_PIXELS = 64.0;
const GUTTER = 4.0;
const STEPS_A_PIXEL = 8.0;

// How much of the ground of a ball may be drawn.
const ALL = 0u;
const WHAT_TILES_TELL = 1u;

const QUARTER = 1.5707964;
const MOST_LAYERS = 16u;

struct Seen {
  @builtin(position) pixel: vec4f,
  // The place on the plane through the middle of the picture.
  @location(0) place: vec2f,
  @location(1) @interpolate(flat) ball: u32,
}

@vertex
fn box(@builtin(vertex_index) corner: u32, @builtin(instance_index) ball: u32) -> Seen {
  let share = vec2f(vec2u(corner, corner >> 1) & vec2u(1));
  // Half a pixel more on every side, because the edge of a ball shows in pixels whose middles lie just outside of it.
  let place = mix(balls[ball].box.xy, balls[ball].box.zw, share) + (share - 0.5) * pixel_at(0, eye);
  return Seen(vec4f(place / eye.reach, 0, 1), place, ball);
}

struct Out {
  @location(0) thing: u32,
  @location(1) rest: vec4u,
  @builtin(frag_depth) depth: f32,
}

@fragment
fn fill(seen: Seen) -> Out {
  let ball = balls[seen.ball];
  // Where the way that a pixel looks meets the ball follows from a square with these three numbers.
  let way = way_at(seen.place, eye);
  let start = vec3f(seen.place - ball.middle.xy, -ball.middle.z);
  let a = dot(way, way);
  let b = dot(start, way);
  let c = dot(seen.place, seen.place - 2 * ball.middle.xy) + ball.beyond;
  let inside = b * b - a * c;
  // How fast that falls toward the edge of the ball, so that the edge is as smooth as the pixels allow.
  let sees = eye.perspective;
  let falls = sees * (b * (2 * seen.place - ball.middle.xy) - sees * c * seen.place);
  let slope = 2 * length(falls - a * (seen.place - ball.middle.xy)) * pixel_at(0, eye);
  let cover = ball.strength * saturate(0.5 + inside / max(slope, 1e-30));
  if cover <= 0 { discard; }
  // The outermost pixels see past the ball. For them the point of it counts that they pass closest.
  let root = sqrt(max(inside, 0));
  // Both say the same. The first loses its last digits where the ball is large and close, and the second where it is not.
  let deep = select((-b - root) / a, c / (root - b), -b > root);
  let near = -deep;
  if sees * near >= 1 { discard; }
  let up = normalize(start + deep * way);
  let toward = -normalize(way);

  let square = max(dot(up, toward), 0);
  var skin = not_here_yet(square);
  if ball.told == ALL || (ball.told == WHAT_TILES_TELL && is_told(seen.ball, up)) {
    skin = ground_at(seen.ball, up, toward, square, pixel_at(near, eye) / ball.radius);
  }
  let faces = normalize(up - (skin.leans - up * dot(skin.leans, up)));
  let spot = on_square(up * ball.axes) * 0.5 + 0.5;
  let filled = packed(Surface(ball.thing, spot, faces, skin.colour, skin.gloss, skin.gives, cover));
  return Out(filled.thing, filled.rest, depth_of(near, eye));
}

// What stands in the place of ground that is not here yet: a plain and even disc in a dim grey, without a day side or a
// night side, and without anything on it that could be taken for ground. It gives this light by itself, so no lamp has to
// be known. It is brighter than night and darker than day, so what comes in its place is a small step and no flash.
fn not_here_yet(square: f32) -> Skin {
  var skin = matt(vec3f(0));
  skin.gives = vec3f(0.05, 0.054, 0.061) * (0.55 + 0.45 * square);
  return skin;
}

// Whether the tiles say what lies in one direction from the middle of a ball. A sheet that has no tile there has nothing
// there, and the plan knows that.
fn is_told(ball: u32, up: vec3f) -> bool {
  let first = balls[ball].first;
  for (var at = first; at < first + balls[ball].carriers; at += 1) {
    if dot(up, carriers[at].round.xyz) < carriers[at].round.w { continue; }
    let cube = on_cube(up * carriers[at].axes);
    let start = carriers[at].first;
    for (var which = start; which < start + carriers[at].sheets; which += 1) {
      let shown = tile_at(which, cube.face, cube.share);
      if shown > 0 && tiles[shown - 1].grid == NOT_HELD { return false; }
    }
  }
  return true;
}

// What the ground shows in one direction from the middle of a ball. How it leans is told along the axes of the picture.
fn ground_at(ball: u32, up: vec3f, toward: vec3f, square: f32, pixel: f32) -> Skin {
  var covers: array<f32, MOST_LAYERS>;
  // Of the sheets of a layer that meet here, the one that covers the most says how the ground looks.
  var most: array<f32, MOST_LAYERS>;
  var looks: array<u32, MOST_LAYERS>;
  var by: array<u32, MOST_LAYERS>;
  let first = balls[ball].first;
  for (var at = first; at < first + balls[ball].carriers; at += 1) {
    if dot(up, carriers[at].round.xyz) < carriers[at].round.w { continue; }
    let own = up * carriers[at].axes;
    let under = Under(own, on_cube(own), toward * carriers[at].axes, square, pixel);
    let start = carriers[at].first;
    for (var which = start; which < start + carriers[at].sheets; which += 1) {
      let cover = cover_of(which, balls[ball].tiled, under);
      if cover <= 0 { continue; }
      let layer = sheets[which].layer;
      // Where two plates meet, each covers its part of the pixels between them.
      covers[layer] = min(1, covers[layer] + cover);
      if cover > most[layer] {
        most[layer] = cover;
        looks[layer] = sheets[which].look;
        by[layer] = at;
      }
    }
  }

  let axes = balls[ball].axes;
  let north = dot(up, axes[2]);
  let seen_at = pixel / max(pow(square, 0.75), 0.1);
  var skin = Skin(vec3f(0), 0, vec3f(0), 1, vec3f(0));
  // From the top down, so that no look is worked out that something else hides.
  var left = 1.0;
  if balls[ball].clouds > 0 {
    let over = clouds(Spot(up * axes, north, seen_at, square), balls[ball].clouds);
    skin = added(skin, over, axes, over.hides);
    left -= over.hides;
  }
  for (var above = balls[ball].layers; above > 0 && left > 0.002; above -= 1) {
    let layer = above - 1;
    if covers[layer] <= 0 { continue; }
    let own = carriers[by[layer]].axes;
    let one = skin_of(looks[layer], Spot(up * own, north, seen_at, square));
    let share = left * covers[layer] * one.hides;
    skin = added(skin, one, own, share);
    left -= share;
  }
  if left <= 0.002 { return skin; }
  let spot = Spot(up * axes, north, seen_at, square);
  let changed = balls[ball].changed;
  if changed < 1 { skin = added(skin, skin_of(balls[ball].look_before, spot), axes, left * (1 - changed)); }
  return added(skin, skin_of(balls[ball].look, spot), axes, left * changed);
}

// Adds a share of one more skin, which tells how it leans along axes of its own.
fn added(skin: Skin, one: Skin, axes: mat3x3f, share: f32) -> Skin {
  return Skin(
    skin.colour + share * one.colour,
    skin.gloss + share * one.gloss,
    skin.leans + share * (axes * one.leans),
    skin.hides,
    skin.gives + share * one.gives,
  );
}

// The spot under a pixel as one carrier has it: its direction from the middle of the ball, its tile, and the way to the
// eye. Then how squarely the eye sees it, and how large a pixel is there, in radii.
struct Under {
  own: vec3f,
  cube: OnCube,
  toward: vec3f,
  square: f32,
  pixel: f32,
}

// How much of a pixel a sheet covers.
fn cover_of(which: u32, tiled: f32, under: Under) -> f32 {
  let far = far_inside(which, tiled, under.cube.face, under.cube.share);
  // However aslant the eye sees the ground, no outline is so close that this pixel could show it.
  let square = max(under.square, 0.05);
  if abs(far.x) * square >= 0.5 * under.pixel { return select(0.0, 1.0, far.x > 0); }

  // Along the way to the outline a pixel is as long as the ground lies aslant there.
  let growth = way_up(far.yz, under.own, under.cube);
  let along = dot(growth, under.toward);
  let size = dot(growth, growth) * square * square;
  let cover = saturate(0.5 + far.x / (under.pixel * sqrt(1 + select(0.0, along * along / size, size > 1e-9))));
  if far.x <= 0 { return cover; }

  // Two outlines of one sheet may share an edge, and there the distance falls to 0 with ground on both sides. So this
  // looks one pixel of the tile beyond the edge.
  let steep = dot(far.yz, far.yz);
  if steep < 0.25 { return 1; }
  let step = far.x / QUARTER + 1 / (TILE_PIXELS * f32(1u << sheets[which].level));
  let beyond = far_inside(which, tiled, under.cube.face, under.cube.share - far.yz / steep * step);
  return select(cover, 1.0, beyond.x > 0);
}

// The place in the list of tiles of the one that a sheet has at a point of a face, counted from 1. Without one it is 0.
fn tile_at(which: u32, face: u32, share: vec2f) -> u32 {
  let across = 1u << sheets[which].level;
  let tile = vec2u(clamp(share * f32(across), vec2f(0), vec2f(f32(across - 1))));
  let window = sheets[which].tiles[face];
  let size = vec2u(window.w & 0xffff, window.w >> 16);
  // For a tile that lies before the first one this goes round to a very large number.
  let spot = tile - window.yz;
  if any(spot >= size) { return 0; }
  return table[window.x + spot.y * size.x + spot.x];
}

// How far inside the outlines of a sheet a point of the ground lies, in radii of the ball. Outside them it is less than
// 0. The other two numbers say how fast that grows to the right and up on the face: by about 1, away from the outline.
fn far_inside(which: u32, tiled: f32, face: u32, share: vec2f) -> vec3f {
  let level = sheets[which].level;
  let at = tile_at(which, face, share);
  if at == 0 && tiled >= 1 { return vec3f(-1, 0, 0); }

  var far = vec3f(-1, 0, 0);
  var is_held = true;
  if at > 0 {
    let shown = tiles[at - 1];
    is_held = shown.grid != NOT_HELD;
    if is_held {
      far = in_tiles(shown.grid, shown.next, shown.gone, level - shown.coarser, share);
      let counts = sheets[which].counts;
      if counts < 1 && shown.over != NOT_HELD {
        far = mix(in_tiles(shown.over, shown.over_next, shown.over_gone, level - 1, share), far, counts);
      }
    }
  }
  if is_held && tiled >= 1 { return far; }
  return mix(in_look(which, face, share), far, select(0.0, tiled, is_held));
}

fn in_tiles(grid: u32, next: u32, gone: f32, level: u32, share: vec2f) -> vec3f {
  let across = f32(1u << level);
  let place = share * across;
  let within = place - clamp(floor(place), vec2f(0), vec2f(across - 1));
  var far = read_grid(grids, TILES_ACROSS, TILE_PIXELS, grid, within);
  if gone > 0 { far = mix(far, read_grid(grids, TILES_ACROSS, TILE_PIXELS, next, within), gone); }
  return far * vec3f(QUARTER / TILE_PIXELS / across, 1, 1);
}

fn in_look(which: u32, face: u32, share: vec2f) -> vec3f {
  let shown = sheets[which].coarse[face];
  let gone = bitcast<f32>(shown.z);
  var far = read_grid(looks, LOOKS_ACROSS, LOOK_PIXELS, shown.x, share);
  if gone > 0 { far = mix(far, read_grid(looks, LOOKS_ACROSS, LOOK_PIXELS, shown.y, share), gone); }
  return far * vec3f(QUARTER / LOOK_PIXELS, 1, 1);
}

// What a grid says at a place, in its own pixels: how far inside, and how fast that grows to the right and up.
fn read_grid(pool: texture_2d_array<f32>, slots: u32, pixels: f32, grid: u32, within: vec2f) -> vec3f {
  if grid < FIRST_SLOT { return vec3f(select(-127.5, 127.5, grid == WHOLE) / STEPS_A_PIXEL, 0, 0); }
  let slot = grid - FIRST_SLOT;
  let side = pixels + 2 * GUTTER;
  let in_layer = slot % (slots * slots);
  let corner = vec2f(vec2u(in_layer % slots, in_layer / slots)) * side;
  // The rows run from the top down.
  let place = corner + GUTTER + vec2f(within.x, 1 - within.y) * pixels - 0.5;
  let first = floor(place);
  let share = place - first;
  let four = textureGather(0, pool, by_itself, (first + 1) / (side * f32(slots)), slot / (slots * slots));
  let top = mix(four.w, four.z, share.x);
  let bottom = mix(four.x, four.y, share.x);
  let right = mix(four.z - four.w, four.y - four.x, share.y);
  return vec3f(mix(top, bottom, share.y) * 255 - 127.5, right * 255, (top - bottom) * 255) / STEPS_A_PIXEL;
}
