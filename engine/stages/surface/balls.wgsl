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
  // The layers on it: the first in the list, which is the lowest, and how many.
  first: u32,
  layers: u32,
  // The box round it in the picture: from the left and the bottom to the right and the top.
  box: vec4f,
  // How strong it is drawn.
  strength: f32,
  // How much of its ground may be drawn: ALL of it, only WHAT_TILES_TELL, or nothing yet.
  told: u32,
  // The sheet that holds the picture of its ground, counted from 1. Without a picture this is 0.
  picture: u32,
  // How many times as steep as they are the slopes of that picture are told.
  steeper: f32,
  // How far under it the lowest of the ground lies that is drawn by itself.
  under: f32,
  // Whether plants grow on its land: 1 or 0.
  living: f32,
  // How many of its layers lie under that picture, from the lowest up, and how far the picture has come out over them.
  beneath: u32,
  pictured: f32,
  // What lies in the sky over it.
  @align(16) sky: Sky,
  // How flat it is, as kit/shaders/pressed.wgsl reads it.
  pressed: vec3f,
  // The slot of its coarse picture, counted from 1, and in the upper half how far that has come in. Without one this is 0.
  coarse: u32,
  // What the date does to the ground of its picture.
  @align(16) dated: Dated,
  // The maps of the climate that its land shows.
  @align(16) climate: ClimateMaps,
  // Of one that gives light, how many times as hot it is as one whose light is white.
  warmth: f32,
  // The optional settlement grid in the map table, counted from one.
  settlements: u32,
  countryside: u32,
}

// The sheets of one layer: the first in the list, and how many.
struct Layer {
  first: u32,
  sheets: u32,
}

struct Sheet {
  // A circle round all that it shows in this picture: the way to its middle, and the cosine of its reach.
  round: vec4f,
  // What carries it.
  carrier: u32,
  look: u32,
  level: u32,
  land: u32,
  // For each face of the cube, where its tiles stand in the table: the first place, the first tile across and up, and
  // how many there are across and up.
  tiles: array<vec4u, 6>,
  // For each face, its coarse look: a grid, the grid that it goes over into, and how far it has gone.
  coarse: array<vec4u, 6>,
  // For each face, where the middle of the picture lies on those tiles. Only an eye that is NEAR is told it.
  middle: array<MiddleOnTiles, 6>,
}

// What carries sheets: a plate, or the ground itself.
struct Carrier {
  // The axes that its tiles are cut along, as the eye sees them.
  axes: mat3x3f,
  // Where the middle of the picture lies along those. Only an eye that is NEAR is told it.
  middle: MiddleOn,
}

// What one tile is drawn from, side by side.
struct Tile {
  // How much of it is told. The rest is not here yet.
  told: f32,
  // Those that count for nothing come last. Where all of them come to less than 1, the coarse look counts for the rest.
  parts: array<Part, 4>,
}

struct Part {
  // A grid, and in the upper half of the word the grid that it goes over into.
  grids: u32,
  // By how many levels these two are coarser than the tile. In a picture that goes over spot by spot, the upper half of the
  // word says by how many levels the first of them is coarser than the other.
  coarser: u32,
  // How far the one has gone over into the other. Where each spot goes over by itself, it is BY_SPOT and more, and where
  // only the shores do, SHORES_ALONE and more: the number that the date has reached is told on top of that, as a share of
  // 255 (`contract/pictures.ts`).
  gone: f32,
  counts: f32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> balls: array<Ball>;
@group(0) @binding(2) var<storage, read> layers: array<Layer>;
@group(0) @binding(3) var<storage, read> sheets: array<Sheet>;
@group(0) @binding(4) var<storage, read> carriers: array<Carrier>;
@group(0) @binding(5) var<storage, read> tiles: array<Tile>;
// For each tile that a sheet may have, its place in the list above, counted from 1.
@group(0) @binding(6) var<storage, read> table: array<u32>;
@group(0) @binding(7) var grids: texture_2d_array<f32>;
@group(0) @binding(8) var looks: texture_2d_array<f32>;
@group(0) @binding(9) var by_itself: sampler;
// What the looks are made of.
@group(0) @binding(10) var round_again: sampler;
@group(0) @binding(11) var brick: texture_3d<f32>;
@group(0) @binding(12) var ranges: texture_3d<f32>;
@group(0) @binding(13) var cells: texture_3d<f32>;
@group(0) @binding(16) var sky_map: texture_cube<f32>;
// The pieces of ground in the picture, for `kept.wgsl` in the kit.
@group(0) @binding(18) var<storage, read> rims: Rims;
// The maps of climates, for the looks of land.
@group(0) @binding(19) var climates: texture_2d_array<f32>;

// How many slots of the two pools lie side by side in one layer of their textures.
override TILES_ACROSS: u32;
override LOOKS_ACROSS: u32;

// Whether the eye is so close to these balls that a place on their tiles has to be counted from the middle of the picture.
// engine/plan/near.ts says when, and why.
override NEAR: bool;
// Whether one of the balls has a picture of its ground. The others then need no shader that knows of pictures.
override PICTURED: bool;

// What stands in the place of a grid where there is none.
const NOTHING = 0u;
const WHOLE = 1u;
const FIRST_SLOT = 2u;

// The pixels of a grid, as contract/grids.ts lays them out.
const TILE_PIXELS = 256.0;
const LOOK_PIXELS = 64.0;
const GUTTER = 4.0;
const STEPS_A_PIXEL = 8.0;

// How much of the ground of a ball may be drawn.
const ALL = 0u;
const WHAT_TILES_TELL = 1u;

const QUARTER = 1.5707964;

// The squares of the net on which a ball lies under the ground close by.
const COLUMNS = 48u;
const ROWS = 32u;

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

// A spot on the ground of a ball.
struct Ground {
  // The way to it from the middle of the ball, in the room where that is round. Its length is 1.
  up: vec3f,
  // The way to it from the middle of the picture, in radii of the ball. It keeps its digits however close the eye is.
  moved: vec3f,
}

// Where the way that a pixel looks meets a ball.
struct Met {
  // How much of the pixel the ball covers. Where that is 0 the pixel sees nothing of it, and the rest is not told.
  cover: f32,
  // How far that spot lies toward the eye, from the middle of the picture.
  near: f32,
  ground: Ground,
}

fn meet(place: vec2f, which: u32) -> Met {
  return meet_so_large(place, which, balls[which].beyond);
}

// The same for a ball round the same middle that may be larger or smaller. `beyond` says how large it is, as in Ball.
fn meet_so_large(place: vec2f, which: u32, beyond: f32) -> Met {
  let ball = balls[which];
  // It follows from a square with these three numbers.
  let way = way_at(place, eye);
  let start = vec3f(place - ball.middle.xy, -ball.middle.z);
  // A flat ball gives the same numbers in the room where it is round.
  let along = dot(way, ball.pressed);
  let high = dot(start, ball.pressed);
  let a = dot(way, way) + along * along;
  let b = dot(start, way) + high * along;
  let c = dot(place, place - 2 * ball.middle.xy) + beyond + high * high;
  let inside = b * b - a * c;
  // How fast that falls toward the edge of the ball, so that the edge is as smooth as the pixels allow.
  let sees = eye.perspective;
  let falls = sees * (b * (2 * place - ball.middle.xy) - sees * c * place);
  let slope = 2 * length(falls - a * (place - ball.middle.xy)) * pixel_at(0, eye);
  let cover = ball.strength * saturate(0.5 + inside / max(slope, 1e-30));
  // The outermost pixels see past the ball. For them the point of it counts that they pass closest.
  let deep = meets_at(a, b, c, sqrt(max(inside, 0)));
  let up = normalize(unpressed(start + deep * way, ball.pressed));
  let ground = Ground(up, (vec3f(place, 0) + deep * way) / ball.radius);
  return Met(select(cover, 0, -sees * deep >= 1), -deep, ground);
}

struct Out {
  @location(0) thing: u32,
  @location(1) rest: vec4u,
  @builtin(frag_depth) depth: f32,
}

@fragment
fn fill(seen: Seen) -> Out {
  let met = meet(seen.place, seen.ball);
  if met.cover <= 0 { discard; }
  let filled = filled_with(seen, met);
  return Out(filled.thing, filled.rest, depth_on(seen, met));
}

// A ball that fills the whole picture, as a net of flat squares. It lies under the ground close by, which is drawn before it.
// A shader that finds the depth of its pixels by itself is asked for each of them, even where something lies in front. So
// here the corners tell the depth, and the chip leaves out what nobody sees. Such a square is so much smaller than the ball
// that it is flat to a small part of a pixel.
@vertex
fn net(@builtin(vertex_index) along: u32, @builtin(instance_index) row: u32) -> Seen {
  let corner = vec2u(along >> 1, row % ROWS + (along & 1));
  let at = vec2f(corner) / vec2f(f32(COLUMNS), f32(ROWS)) * 2 - 1;
  var seen = Seen(vec4f(at, 0, 1), at * eye.reach, row / ROWS);
  seen.pixel.z = depth_on(seen, meet(seen.place, seen.ball));
  return seen;
}

// A place that corners tell is rounded in each square of the net by itself, and otherwise than over a whole picture. So each
// pixel finds its own here. If it did not, single pixels of a ball would change as ground close by comes on it.
@fragment
fn fill_under(seen: Seen) -> Filled {
  let own = Seen(seen.pixel, place_of(seen.pixel.xy, eye), seen.ball);
  return filled_with(own, meet(own.place, own.ball));
}

fn depth_on(seen: Seen, met: Met) -> f32 {
  let down = -dot(straight_up(met.ground, balls[seen.ball].pressed), way_at(seen.place, eye));
  return depth_of(met.near - sunk(balls[seen.ball].under, down), eye);
}

// What the picture is told of the spot where a pixel meets a ball.
fn filled_with(seen: Seen, met: Met) -> Filled {
  let ball = balls[seen.ball];
  let toward = -normalize(way_at(seen.place, eye));
  let up = straight_up(met.ground, ball.pressed);
  let square = max(dot(up, toward), 0);
  var skin = not_here_yet(square);
  let here = here_at(seen.ball, met.ground);
  if here > 0 {
    let ground = ground_at(seen.ball, met.ground, toward, square, pixel_at(met.near, eye) / ball.radius);
    skin = between(skin, ground, here);
  }
  let faces = normalize(up - along_ground(skin.leans, up));
  return packed(Surface(ball.thing, vec2f(1, skin.ink), faces, skin.colour, skin.gloss, skin.gives, met.cover));
}

// Which way is straight up from a spot.
fn straight_up(spot: Ground, pressed: vec3f) -> vec3f {
  if all(pressed == vec3f(0)) { return spot.up; }
  return normalize(unpressed(spot.up, pressed));
}

// What is left of a way once it is laid on ground that goes out this way.
fn along_ground(way: vec3f, up: vec3f) -> vec3f {
  return way - up * dot(way, up);
}

// All of the pictures of the cover, which reach further than the picture itself.
@vertex
fn all_round(@builtin(vertex_index) corner: u32, @builtin(instance_index) ball: u32) -> Seen {
  let at = vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1;
  return Seen(vec4f(at, 0, 1), held_by_cover(at, eye), ball);
}

// Lays the ground of a ball flat under what covers it, just as `fill` shows it. There it lies while the ground close by
// rises out of the picture from above. So that begins without a step.
//
// What covers the ground is laid as if all of it lay as high as the middle of the picture (`cover.wgsl`), and so is this.
// Each place shows the spot of the ball that lies right under it. On high land that is another one than the eye would see
// there if it looked past the land at the bare ball.
@fragment
fn lay_under(seen: Seen) -> Cover {
  // While something moves, only every second pixel each way is worked out. Then one is as wide as two of the picture.
  let wide = round(dpdx(seen.place.x) * eye.pixels.x / (2 * eye.reach.x));
  // The ground of a ball takes long to work out. So that is done only where the ground close by lets it through.
  let short = min(eye.pixels.x, eye.pixels.y);
  if !is_ball_in(seen.place, (LOOKS_ASIDE * max(1, short / 720) + 2) / short) { discard; }
  let met = meet_so_large(seen.place, seen.ball, THROUGH_THE_MIDDLE);
  if met.cover <= 0 || here_at(seen.ball, met.ground) < 1 { discard; }
  let toward = -normalize(way_at(seen.place, eye));
  let up = straight_up(met.ground, balls[seen.ball].pressed);
  let pixel = wide * pixel_at(met.near, eye) / balls[seen.ball].radius;
  let skin = ground_at(seen.ball, met.ground, toward, max(dot(up, toward), 0), pixel);
  // The lamps in a picture from above go over into those that stand in its streets. The light of those is told as it is.
  var gives = skin.gives;
  if any(gives > vec3f(0)) { gives /= lamps_look(balls[seen.ball].radius); }
  let lamps = vec2f(as_street_lamps(gives, skin.colour), skin.ink);
  // If a surveyed quay extends beyond the aerial shore, bring it in
  // before its buildings. Elsewhere the aerial streets can still show.
  // With cover a already laid and globe b beneath it, the share of the
  // cover after dividing by alpha is a / (a + b*(1-a)). Solve for b.
  var shares = kept_together(seen.place);
  // heights tiles
  shares *= visible_cover(seen.place);
  // heights end
  let a = shares.x;
  // A map between two dates can contain only part of a water pixel.
  // Include its landward stroke, so the old waterline fades with it.
  let wet = max(smoothstep(0.04,0.4,skin.gloss), saturate(skin.ink));
  let desired = mix(a, shares.y, wet);
  var below = 1.0;
  if desired > a { below = a * (1-desired) / (desired * (1-a)); }
  var laid = covering(skin.colour, skin.gloss, along_ground(skin.leans, up).xy, lamps, below);
  // Nothing in the third picture says how much of a pixel is covered. So its lamps and its ink say themselves how far they
  // count.
  laid.lamps.a = 1 - a;
  return laid;
}

// The `beyond` of a ball whose ground goes through the middle of the picture.
const THROUGH_THE_MIDDLE = 0.0;

// How much is known of what lies at a spot of a ball.
fn here_at(ball: u32, spot: Ground) -> f32 {
  if balls[ball].told == WHAT_TILES_TELL { return told_at(ball, spot); }
  return select(0.0, 1.0, balls[ball].told == ALL);
}

// What stands in the place of ground that is not here yet: a plain and even disc in a dim grey, without a day side or a
// night side, and without anything on it that could be taken for ground. It gives this light by itself, so no lamp has to
// be known. It is brighter than night and darker than day, so what comes in its place is a small step and no flash.
fn not_here_yet(square: f32) -> Skin {
  var skin = matt(vec3f(0));
  skin.gives = vec3f(0.05, 0.054, 0.061) * (0.55 + 0.45 * square);
  return skin;
}

// One skin on its way into another.
fn between(one: Skin, other: Skin, gone: f32) -> Skin {
  return Skin(
    mix(one.colour, other.colour, gone),
    mix(one.gloss, other.gloss, gone),
    mix(one.leans, other.leans, gone),
    1,
    mix(one.gives, other.gives, gone),
    mix(one.ink, other.ink, gone),
  );
}

// How much the tiles tell of what lies at a spot of a ball. A sheet that has no tile there has nothing there, and the plan
// knows that.
fn told_at(ball: u32, spot: Ground) -> f32 {
  var told = 1.0;
  let first = balls[ball].first;
  for (var at = first; at < first + balls[ball].layers; at += 1) {
    for (var which = layers[at].first; which < layers[at].first + layers[at].sheets; which += 1) {
      if dot(spot.up, sheets[which].round.xyz) < sheets[which].round.w { continue; }
      told = min(told, told_by(which, spot));
    }
  }
  if PICTURED && balls[ball].picture > 0 { told = min(told, told_by(balls[ball].picture - 1, spot)); }
  return told;
}

fn told_by(which: u32, spot: Ground) -> f32 {
  let on = on_carrier(sheets[which].carrier, spot);
  let shown = place_of_tile(which, on.cube.face, on_tiles(which, on).tile);
  if shown == 0 { return 1; }
  return tiles[shown - 1].told;
}

// What the ground shows at a spot of a ball. How it leans is told along the axes of the picture.
//
// It goes from the top down, so that no look is worked out that something else hides: the clouds, the layers, the picture
// from above, the layers that lie under that one, and at last the body itself.
fn ground_at(ball: u32, spot: Ground, toward: vec3f, square: f32, pixel: f32) -> Skin {
  let up = spot.up;
  let axes = balls[ball].axes;
  let covers = pixel / max(pow(square, 0.75), 0.1);
  let bare = Spot(up * axes, dot(up, axes[2]), covers, square, balls[ball].climate, balls[ball].warmth);
  var skin = Skin(vec3f(0), 0, vec3f(0), 1, vec3f(0), 0);
  var left = 1.0;
  if balls[ball].sky.share > 0 {
    let over = clouds(bare, balls[ball].sky, balls[ball].dated.lamp * balls[ball].pictured);
    skin = added(skin, over, axes, over.hides);
    left -= over.hides;
  }
  let beneath = select(0u, balls[ball].beneath, PICTURED);
  add_layers(&skin, &left, ball, vec2u(beneath, balls[ball].layers), spot, toward, bare, pixel);
  if left <= 0.002 { return skin; }
  var seen = FromAbove();
  if PICTURED { seen = picture_at(ball, spot, toward, square, pixel); }
  if PICTURED && seen.share > 0 {
    // heights tiles
    let source = seen;
    // heights end
    seen = at_its_date(seen, balls[ball].dated, bare.at, pixel, balls[ball].radius);
    if balls[ball].countryside != 0 && seen.land > 0 && eye.drawn > 0 {
      seen = over_fields(seen, balls[ball].countryside - 1, bare.at, covers, balls[ball].dated);
    }
    // heights tiles
    if balls[ball].thing == u32(survey_grid.thing) && seen.land > 0 {
      let survey_axes = mat3x3f(survey_grid.x,survey_grid.y,survey_grid.z);
      seen = on_survey(seen,source,balls[ball].dated,normalize(spot.up*survey_axes),spot.moved * survey_axes,covers);
    }
    // heights end
    if balls[ball].settlements != 0 && seen.land > 0 && eye.drawn > 0 {
      seen = over_settlements(seen, balls[ball].settlements - 1, bare.at, covers, balls[ball].dated);
    }
  }
  var ground = matt(vec3f(0));
  let look = balls[ball].look;
  // A chip builds all looks and all patterns anew for each place that asks for one. So there is one place here for the
  // patterns below a map and for that below a look, and one for the look that the body has and for the one that it comes from.
  let is_mapped = PICTURED && seen.share > 0;
  // Tiles and the coarse picture end at sizes of their own, and so each has a pattern of its own. While the one comes out
  // over the other, so does its pattern. If one size became the other, all of the pattern would slide over the ground.
  let rung = select(LOOKS_END, WHOLE_FACE, is_mapped);
  var grain = vec4f(0);
  for (var turn = select(0u, 1u, seen.coarse >= 1); turn < 2; turn += 1) {
    let share = select(seen.coarse, 1 - seen.coarse, turn == 0);
    let ends = select(COARSE_ENDS, select(LOOKS_END, seen.mapped, is_mapped), turn == 0);
    // Slopes come and go softly, as in `coming_over`.
    grain += vec4f(vec3f(smoothstep(0, 1, share)), share) * grain_of(look, bare, ends, rung);
    if turn == 1 || seen.coarse <= 0 { break; }
  }
  // Land in a picture hides the body, so nobody works out how that one looks there.
  if !hides_body(seen) {
    let changed = balls[ball].changed;
    for (var turn = select(1u, 0u, changed < 1); turn < 2; turn += 1) {
      let one = skin_of(select(look, balls[ball].look_before, turn == 0), bare);
      ground = mixed(ground, one, select(changed, 1.0, turn == 0));
      if turn == 1 { break; }
    }
    if !is_mapped {
      ground.leans += changed * grain.xyz;
      ground.colour *= max(1 + changed * grain.w, 0.2);
    }
  }
  if !is_mapped && beneath == 0 { return added(skin, ground, axes, left); }
  var over = ground;
  if is_mapped {
    var wet = water_at_its_date(ground, seen, balls[ball].dated, bare.at, pixel);
    // heights survey
    if balls[ball].thing==u32(survey_grid.thing) && wet.gloss>0.5 && seen.land<1 {
      wet = sea_floor(wet,bare.at,pixel);
    }
    // heights end
    over = with_picture(wet, grained(seen, grain), balls[ball].living);
    over.gives += seen.gives;
  }
  if seen.share > 0.999 { return added(skin, over, axes, left); }
  // All that lies under the picture, laid together first: the layers that began before it, and the body itself.
  var under = Skin(vec3f(0), 0, vec3f(0), 1, vec3f(0), 0);
  var rest = 1.0;
  add_layers(&under, &rest, ball, vec2u(0, beneath), spot, toward, bare, pixel);
  under = added(under, ground, axes, rest);
  // Where no tile of the picture is here yet, that is all there is to see.
  if is_mapped {
    over.leans = axes * over.leans;
    under = coming_over(under, over, seen.share);
  }
  return added(skin, under, AS_SEEN, left);
}

// The axes of the picture itself, along which a skin tells how it leans once it is laid on others.
const AS_SEEN = mat3x3f(1, 0, 0, 0, 1, 0, 0, 0, 1);

// Adds some layers of a ball, from the top down: those from the first of two places in its list up to the second. `left` is
// how much still shows of what lies under them.
//
// It keeps nothing for each layer: where every pixel has lists of its own, some chips take a quarter longer for the whole
// picture.
fn add_layers(
  skin: ptr<function, Skin>,
  left: ptr<function, f32>,
  ball: u32,
  places: vec2u,
  spot: Ground,
  toward: vec3f,
  bare: Spot,
  pixel: f32,
) {
  let up = spot.up;
  for (var above = places.y; above > places.x && *left > 0.002; above -= 1) {
    let layer = layers[balls[ball].first + above - 1];
    let behind = layer.first + layer.sheets;
    var covers = 0.0;
    // Of the sheets that meet here, the one that covers the most says how the ground looks.
    var most = 0.0;
    var by = 0u;
    for (var which = layer.first; which < behind; which += 1) {
      if dot(up, sheets[which].round.xyz) >= sheets[which].round.w {
        let turned = carriers[sheets[which].carrier].axes;
        let on = on_carrier(sheets[which].carrier, spot);
        let cover = cover_of(which, balls[ball].tiled, Under(up * turned, on, toward * turned, bare.square, pixel, 0));
        if cover > most {
          most = cover;
          by = which;
        }
        // Where two plates meet, each covers its part of the pixels between them.
        covers = min(1, covers + cover);
      }
      if covers >= 1 || which + 1 == behind { break; }
    }
    if covers > 0 {
      let turned = carriers[sheets[by].carrier].axes;
      let here = Spot(up * turned, bare.north, bare.pixel, bare.square, bare.climate, bare.warmth);
      var one = skin_of(sheets[by].look, here);
      // heights ages
      if sheets[by].land>0 && balls[ball].thing==u32(survey_grid.thing) {
        one = carried_land(one,here,spot.moved*turned);
      }
      // heights end
      let share = *left * covers * one.hides;
      *skin = added(*skin, one, turned, share);
      *left -= share;
    }
    if above == places.x + 1 || *left <= 0.002 { break; }
  }
}

// Adds a share of one more skin, which tells how it leans along axes of its own.
fn added(skin: Skin, one: Skin, axes: mat3x3f, share: f32) -> Skin {
  return Skin(
    skin.colour + share * one.colour,
    skin.gloss + share * one.gloss,
    skin.leans + share * (axes * one.leans),
    skin.hides,
    skin.gives + share * one.gives,
    skin.ink + share * one.ink,
  );
}

// The spot under a pixel as one carrier has it: its direction from the middle of the ball, its place on the cube, and the
// way to the eye. Then how squarely the eye sees it, and how large a pixel is there, in radii. Last, how much ice lies on
// the ball, which only a picture asks for.
struct Under {
  own: vec3f,
  on: Near,
  toward: vec3f,
  square: f32,
  pixel: f32,
  ice: f32,
}

// How much of a pixel a sheet covers.
//
// Close to an outline it reads the sheet twice. A chip builds anew all that reads a sheet for each place that asks for it, so
// both readings are turns of one loop, and nearly every pixel is done after the first.
fn cover_of(which: u32, tiled: f32, under: Under) -> f32 {
  let square = max(under.square, 0.05);
  var on = under.on;
  var cover = 0.0;
  for (var turn = 0u; turn < 2; turn += 1) {
    let far = far_inside(which, tiled, on);
    if turn == 1 {
      if far.x > 0 { cover = 1; }
      break;
    }
    // However aslant the eye sees the ground, no outline is so close that this pixel could show it. Nearly all of the ground
    // lies so well inside.
    let is_clear = abs(far.x) * square >= 0.5 * under.pixel;
    if is_clear && far.x > 0 {
      cover = 1;
      break;
    }
    // Along the way to the outline a pixel is as long as the ground lies aslant there.
    let long = under.pixel * aslant(far.yz, under);
    if !is_clear { cover = saturate(0.5 + far.x / long); }
    if far.x <= 0 {
      cover = max(cover, past_the_outline(which, far, under, long));
      break;
    }
    // Two outlines of one sheet may share an edge, and there the distance falls to 0 with ground on both sides. So the
    // second turn looks one pixel of the tile beyond the edge.
    let steep = dot(far.yz, far.yz);
    if steep < 0.25 {
      cover = 1;
      break;
    }
    let step = far.yz / steep * (far.x / QUARTER + 1 / (TILE_PIXELS * f32(1u << sheets[which].level)));
    on.cube.share -= step;
    on.grown -= step;
  }
  return cover;
}

// How much of a pixel outside an outline is covered by the capes that a ragged coast has there.
//
// They only ever reach out of an outline, and never cut into it. Two outlines often share an edge, and bays along that would
// open a sea in the middle of a land. The noise lies on what carries the sheet, so a coast keeps its shape as it drifts.
// `long`: how long a pixel is along the way to the outline.
fn past_the_outline(which: u32, far: vec3f, under: Under, long: f32) -> f32 {
  // A grid tells no distance beyond 16 of its pixels.
  let told = 15 * QUARTER / TILE_PIXELS / f32(1u << sheets[which].level);
  let most = min(frayed_by(sheets[which].look), told);
  if far.x <= -most { return 0; }
  let capes = capes_at(under.own, under.pixel);
  let out = far.x + most * capes.w;
  // The capes make the edge steeper than an outline is, and it is no wider than a pixel all the same.
  let steep = most * length(capes.xyz);
  return saturate(0.5 + out / (long * sqrt(1 + steep * steep)));
}

// Where a spot lies on the cube, for what is carried so.
fn on_carrier(carrier: u32, spot: Ground) -> Near {
  if NEAR { return near_on_cube(carriers[carrier].middle, spot.moved * carriers[carrier].axes); }
  return Near(on_cube(spot.up * carriers[carrier].axes), vec2f(0));
}

// Where that is on the tiles of a sheet. The tile is counted from the first one that the sheet has.
fn on_tiles(which: u32, on: Near) -> OnTile {
  let level = sheets[which].level;
  let first = sheets[which].tiles[on.cube.face].yz;
  if NEAR { return on_tile(sheets[which].middle[on.cube.face], on.grown, first, level); }
  let across = f32(1u << level);
  let place = on.cube.share * across;
  let tile = clamp(floor(place), vec2f(0), vec2f(across - 1));
  let within = (place - tile) * TILE_PIXELS;
  let pixel = clamp(floor(within), vec2f(0), vec2f(TILE_PIXELS - 1));
  return OnTile(vec2i(tile) - vec2i(first), vec2i(pixel), within - pixel);
}

// The place of a tile of a sheet in the list, counted from 1. Where the sheet has none, this is 0.
fn place_of_tile(which: u32, face: u32, tile: vec2i) -> u32 {
  let window = sheets[which].tiles[face];
  let size = vec2u(window.w & 0xffff, window.w >> 16);
  // A tile that lies before the first one goes round to a very large number.
  let spot = vec2u(tile);
  if any(spot >= size) { return 0; }
  return table[window.x + spot.y * size.x + spot.x];
}

// How many times as long as from straight above a pixel is along the way in which something grows on the ground.
fn aslant(grows: vec2f, under: Under) -> f32 {
  let square = max(under.square, 0.05);
  let growth = way_up(grows, under.own, under.on.cube);
  let along = dot(growth, under.toward);
  let size = dot(growth, growth) * square * square;
  return sqrt(1 + select(0.0, along * along / size, size > 1e-9));
}

// How far inside the outlines of a sheet a point of the ground lies, in radii of the ball. Outside them it is less than
// 0. The other two numbers say how fast that grows to the right and up on the face: by about 1, away from the outline.
fn far_inside(which: u32, tiled: f32, on: Near) -> vec3f {
  let level = sheets[which].level;
  let place = on_tiles(which, on);
  let at = place_of_tile(which, on.cube.face, place.tile);
  if at == 0 && tiled >= 1 { return vec3f(-1, 0, 0); }

  var far = vec3f(-1, 0, 0);
  var counts = 1.0;
  if at > 0 {
    let first = sheets[which].tiles[on.cube.face].yz;
    far = vec3f(0);
    counts = 0;
    for (var next = 0u; next < 4; next += 1) {
      let part = tiles[at - 1].parts[next];
      far += part.counts * in_part(part, level - part.coarser, over_tile(place, first, part.coarser));
      counts += part.counts;
      if next == 3 || tiles[at - 1].parts[next + 1].counts <= 0 { break; }
    }
  }
  // What is a thousandth short of 1 falls short by rounding alone, or is as good as all.
  let left = 1 - tiled * counts;
  if left < 0.001 { return far; }
  return tiled * far + left * in_look(which, on.cube.face, on.cube.share);
}

fn in_part(part: Part, level: u32, place: OnTile) -> vec3f {
  let four = four_round(place, 256);
  var far = read_tile(part.grids & 0xffff, four);
  if part.gone > 0 { far = mix(far, read_tile(part.grids >> 16, four), part.gone); }
  return far * vec3f(QUARTER / TILE_PIXELS / f32(1u << level), 1, 1);
}

// What the grid of a tile says between four of its pixels, in pixels of it: how far inside, and how fast that grows to the
// right and up.
fn read_tile(grid: u32, four: Four) -> vec3f {
  if grid < FIRST_SLOT { return all_of(grid); }
  let slot = grid - FIRST_SLOT;
  let side = TILE_PIXELS + 2 * GUTTER;
  let in_layer = slot % (TILES_ACROSS * TILES_ACROSS);
  let corner = vec2f(vec2u(in_layer % TILES_ACROSS, in_layer / TILES_ACROSS)) * side;
  let at = (corner + GUTTER + vec2f(four.first) + 1) / (side * f32(TILES_ACROSS));
  return steps_in(textureGather(0, grids, by_itself, at, slot / (TILES_ACROSS * TILES_ACROSS)), four.share) / STEPS_A_PIXEL;
}

// The same where one word stands in the place of a grid: far inside everywhere, or far outside.
fn all_of(grid: u32) -> vec3f {
  return vec3f(select(-127.5, 127.5, grid == WHOLE) / STEPS_A_PIXEL, 0, 0);
}

fn in_look(which: u32, face: u32, share: vec2f) -> vec3f {
  let shown = sheets[which].coarse[face];
  let gone = bitcast<f32>(shown.z);
  var far = read_look(shown.x, share);
  if gone > 0 { far = mix(far, read_look(shown.y, share), gone); }
  return far * vec3f(QUARTER / LOOK_PIXELS, 1, 1);
}

// What the grid of a coarse look says at a place on its face, in pixels of that grid.
fn read_look(grid: u32, share: vec2f) -> vec3f {
  if grid < FIRST_SLOT { return all_of(grid); }
  let slot = grid - FIRST_SLOT;
  let side = LOOK_PIXELS + 2 * GUTTER;
  let in_layer = slot % (LOOKS_ACROSS * LOOKS_ACROSS);
  let corner = vec2f(vec2u(in_layer % LOOKS_ACROSS, in_layer / LOOKS_ACROSS)) * side;
  // The rows run from the top down.
  let place = corner + GUTTER + vec2f(share.x, 1 - share.y) * LOOK_PIXELS - 0.5;
  let first = floor(place);
  let four = textureGather(0, looks, by_itself, (first + 1) / (side * f32(LOOKS_ACROSS)), slot / (LOOKS_ACROSS * LOOKS_ACROSS));
  return steps_in(four, place - first) / STEPS_A_PIXEL;
}
