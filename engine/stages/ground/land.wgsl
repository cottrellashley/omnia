// The land: each tile is a net of even squares, and its heights raise the corners of that. What covers the ground says how
// it looks. Where nothing does, the ball shows.

// One tile of the net, as the brain has placed it in the picture. engine/plan/land.ts writes it.
struct Land {
  // The face of the cube that the tile lies on, as the eye sees it: to the right on it, up on it, and out through its
  // middle. Between them stands how much the cover of the ground counts over the look of its ball.
  right: vec3f,
  covered: f32,
  up: vec3f,
  // Where the rim of the ground ends, as in Rim.
  rim_ends: f32,
  out: vec3f,
  // 1 while some of its cover is late, and else 0. Until all of that is out, the ground has the look of its ball where it is
  // missing, and it is drawn there too. So it does not rise by itself as its cover comes.
  is_late: f32,
  // The corner of the net that lies nearest to the middle of the picture, in widths from there, and how far that is from
  // the middle of the ball. It has the height that the page counts from.
  near: vec3f,
  radius: f32,
  // The same corner in squares of the net, and as the tangents of its two angles on the face.
  near_corner: vec2f,
  near_on_face: vec2f,
  // How large the angle of one square is, in radians.
  square: f32,
  // How long one step of height is, in widths.
  step: f32,
  // How high over that height the middle of the picture lies. What covers the ground is drawn as if all of it lay there.
  flat_at: f32,
  // How many squares of the page one square of the net is across: 1, or less where the page is that of a coarser tile.
  share: f32,
  // Where the tile begins in its page, in squares from the left and the bottom of that.
  first: vec2f,
  // The slot of the page. A tile that is flat has none.
  slot: u32,
  // The ball that the land lies on, by its number among the things of the plan, counted from 1.
  ball: u32,
  // The middle of the ground, and where its rim begins.
  middle: vec3f,
  rim_begins: f32,
  // A neighbouring dated measurement may be in its own resolution. Each step already includes its weight.
  other_slot: u32,
  other_step: f32,
  other_share: f32,
  other_x: f32,
  other_y: f32,
  // One-based first tile of the preceding survey of the same globe.
  prior: u32,
  generated: u32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> lands: array<Land>;
// The heights of all pages, one layer for each. The rows run from the top down.
@group(0) @binding(2) var heights: texture_2d_array<u32>;
@group(0) @binding(3) var cover_colours: texture_2d<f32>;
@group(0) @binding(4) var cover_rest: texture_2d<f32>;
@group(0) @binding(5) var cover_between: sampler;
// How much of the light of the street lamps falls there at night, and the ink that lies on it.
@group(0) @binding(6) var cover_lamps: texture_2d<f32>;
// How much lighter or darker each wide piece of it is to be.
@group(0) @binding(7) var cover_tone: texture_2d<f32>;

// So many squares a tile is across, and so many rows of heights lie round it, as contract/heights.ts has it.
override SQUARES: i32;
override ROUND_IT: i32;

const NO_SLOT = 0xffffffffu;
// Round each tile the net goes one square further, and hangs down there by so many squares. So nobody looks through between
// two tiles, not even where one of them has coarser heights than the other. Along the rim it hangs less and less, or it would
// stand out from the ball there.
const HANGS = 4.0;

struct Drawn {
  @builtin(position) at: vec4f,
  @location(0) faces: vec3f,
  // Where the ground would be if all of it lay as high as the middle of the picture.
  @location(1) flat_ground: vec3f,
  @location(2) @interpolate(flat) ball: u32,
  @location(3) @interpolate(flat) covered: f32,
  // How much there is of the ground: less than 1 along its rim.
  @location(4) left: f32,
  @location(7) @interpolate(flat) rim: vec4f,
  @location(6) @interpolate(flat) prior: u32,
  @location(5) @interpolate(flat) is_late: f32,
}

// Each row of squares is one strip. Its corners come from below and from above in turn.
@vertex
fn raise(@builtin(vertex_index) along: u32, @builtin(instance_index) row: u32) -> Drawn {
  let rows = u32(SQUARES + 2);
  let land = lands[row / rows];
  let corner = vec2f(vec2u(along >> 1, row % rows + (along & 1))) - 1;
  let on = clamp(corner, vec2f(0), vec2f(f32(SQUARES)));
  let angles = (on - land.near_corner) * land.square;
  let way = way_on(mat3x3f(land.right, land.up, land.out), land.near_on_face, angles, land.radius);
  let raised = height_at(land, on);
  let ground = land.near + way.moved;

  // How far the ground goes from one corner of the net to the next, to the right and up. Away from the middle of a face the
  // two do not run square to each other.
  let place = land.near_on_face + on_face(angles, land.near_on_face);
  let wide = land.square * land.radius * (1 + place * place) / sqrt(1 + dot(place, place));
  let to_right = wide.x * along_ground(land.right, way.out) + raised.grows.x * way.out;
  let to_top = wide.y * along_ground(land.up, way.out) + raised.grows.y * way.out;

  var drawn: Drawn;
  drawn.flat_ground = ground + way.out * land.flat_at;
  drawn.left = left_at(drawn.flat_ground, Rim(land.middle, land.rim_begins, land.rim_ends));
  let hangs = select(0, HANGS * land.square * land.radius * drawn.left, any(on != corner));
  drawn.at = in_picture(ground + way.out * (raised.high - hangs), eye);
  // At its end the ground is lit as the ball is, and that is even.
  drawn.faces = mix(way.out, normalize(cross(to_right, to_top)), drawn.left);
  drawn.rim = vec4f(land.middle, land.rim_ends);
  drawn.prior = select(0u,land.prior,land.generated != 0);
  drawn.ball = land.ball;
  drawn.covered = land.covered;
  drawn.is_late = land.is_late;
  return drawn;
}

@fragment
fn fill(drawn: Drawn) -> Filled {
  // Do not let a generated hill pierce surveyed ground. Both surfaces
  // measure the edge on the same unraised sphere, independent of zoom.
  if distance(drawn.flat_ground, drawn.rim.xyz) >= drawn.rim.w { discard; }
  var prior = drawn.prior;
  while prior != 0 {
    let survey = lands[prior-1];
    if distance(drawn.flat_ground, survey.middle) < survey.rim_ends { discard; }
    prior = survey.prior;
  }
  let cover = cover_at(drawn.flat_ground, eye);
  // A pixel shows the land or the ball, and never half of each. The line of ink that goes there hides the steps. Along the
  // rim the land has the look of the ball by then, so nobody sees where it ends. A chip may tell a pixel on the edge of a
  // square a little less than nothing of what is left.
  let is_covered = cover.own > 0.5 * drawn.covered * max(drawn.left, 0);
  let is_laid = drawn.is_late > 0 && drawn.left > 0 && cover.much > 0.5;
  if !is_covered && !is_laid { discard; }
  // The look of the ball may lie on it still, and that says by itself how the ground leans.
  let hill = normalize(drawn.faces);
  let faces = leaning(hill, cover.leans);
  let laid = textureSampleLevel(cover_lamps, cover_between, cover.at, 0).rg;
  // The aerial part already has the intended hue. Matching it against a
  // neighbourhood average a second time washes the colours off the slopes.
  let toned_share = select(1.0,smoothstep(0.0,0.72,cover.own),drawn.is_late>0);
  let colour = mix(cover.colour,toned(cover, eye),toned_share);
  let gives = in_lamplight(colour, laid.r);
  var ink = laid.g;
  var gloss = cover.gloss;
  if eye.drawn > 0 {
    let shore = shore_round(cover.at, gloss, max(1, min(eye.pixels.x, eye.pixels.y) / 720));
    ink = max(ink, SHORE_INK * shore.ink * cover.own);
    // At a shore the strokes of the wind lie over whatever the water shows by itself.
    if shore.near > 0 {
      gloss = mix(gloss, gloss_near_shore(shore.near), eye.drawn);
      ink *= 1 - shore.near;
    }
  }
  // It sees all of the sky, and no shape of its own hides the lamp from it. Where it has the look of the ball, whether along
  // its rim or under a cover that comes late, no line may show where it ends.
  let is = drawn.ball | ON_GROUND | LAND | select(0, GOES_OVER, drawn.left < 1 || !is_covered);
  return packed(Surface(is, vec2f(told_hill(hill), ink), faces, colour, gloss, gives, 1));
}
// How strong the ink of a shore is.
const SHORE_INK = 0.9;

// What is left of a way once it is laid on ground that goes out this way.
fn along_ground(way: vec3f, out: vec3f) -> vec3f {
  return way - out * dot(way, out);
}

struct Raised {
  // How high the ground lies, in steps of the page.
  high: f32,
  // How much higher it lies one square of the page further to the right, and further up.
  grows: vec2f,
}

// Combine the displacements and their slopes in picture units, using the same two grids as camera and picking.
fn height_at(land: Land, on: vec2f) -> Raised {
  if land.slot == NO_SLOT { return Raised(0, vec2f(0)); }
  let a = height_in_survey(land.slot, land.first + on * land.share);
  var raised = Raised(a.high * land.step, a.grows * (land.step * land.share));
  if land.other_slot != NO_SLOT {
    let b = height_in_survey(land.other_slot, vec2f(land.other_x, land.other_y) + on * land.other_share);
    raised.high += b.high * land.other_step;
    raised.grows += b.grows * (land.other_step * land.other_share);
  }
  return raised;
}

// The heights lie on a curve that comes through each of them, as `heightAt` of contract/ground.ts has it. Where the net has
// the squares of the page, each corner has one height, and the rest falls away.
fn height_in_survey(slot: u32, place: vec2f) -> Raised {
  let start = clamp(floor(place), vec2f(0), vec2f(f32(SQUARES - 1)));
  let past = place - start;
  let across = parts_of_four(past.x);
  let above = parts_of_four(past.y);
  let across_grows = growth_of_four(past.x);
  let above_grows = growth_of_four(past.y);
  let left = i32(start.x) - 1 + ROUND_IT;
  let bottom = SQUARES + ROUND_IT - (i32(start.y) - 1);
  var raised = Raised(0, vec2f(0));
  for (var up = 0; up < 4; up += 1) {
    let row = vec4f(
      height_on(slot, left, bottom - up),
      height_on(slot, left + 1, bottom - up),
      height_on(slot, left + 2, bottom - up),
      height_on(slot, left + 3, bottom - up),
    );
    raised.high += above[up] * dot(across, row);
    raised.grows += vec2f(above[up] * dot(across_grows, row), above_grows[up] * dot(across, row));
  }
  return raised;
}

fn height_on(slot: u32, column: i32, row: i32) -> f32 {
  return f32(textureLoad(heights, vec2i(column, row), slot, 0).r);
}

// How much each of four heights in a row counts at a share of the way from the second to the third.
fn parts_of_four(share: f32) -> vec4f {
  let square = share * share;
  let cube = square * share;
  return vec4f(2 * square - cube - share, 3 * cube - 5 * square + 2, 4 * square - 3 * cube + share, cube - square) / 2;
}

// How fast each of those grows with that share.
fn growth_of_four(share: f32) -> vec4f {
  let square = share * share;
  return vec4f(4 * share - 3 * square - 1, 9 * square - 10 * share, 8 * share - 9 * square + 1, 3 * square - 2 * share) / 2;
}
