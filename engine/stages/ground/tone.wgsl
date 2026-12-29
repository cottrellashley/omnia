// The tone of the ground close by. What covers that ground is drawn by other rules than the look of its ball. So the land would
// change its colour on the way in. Here the two are held against each other, for wide pieces of the picture: how much lighter
// or darker the ball is there, for red, green and blue. `toned.wgsl` in the kit makes up for that, and says how it is told.
//
// The look of the balls is laid into small pictures beforehand, as it would lie under all of the cover. Then there are two
// steps. The first takes the means of both over small squares, and the second goes over wide pieces of those. So every part of
// the ground counts, and no single rock or clearing sets the tone. Beside the tone stands how full the colour of the ball is.
//
// Land and water each have a tone of their own, or a lake would turn green in a meadow. Both steps work out the land on the
// left half of their pictures, and the water on the right half.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var between: sampler;
// The look of the balls, and then the cover. Both are pictures as `laid.wgsl` has them.
@group(0) @binding(2) var ball_colours: texture_2d<f32>;
@group(0) @binding(3) var ball_rest: texture_2d<f32>;
@group(0) @binding(4) var cover_colours: texture_2d<f32>;
@group(0) @binding(5) var cover_rest: texture_2d<f32>;
// What the first step makes of them.
@group(0) @binding(6) var ball_means: texture_2d<f32>;
@group(0) @binding(7) var cover_means: texture_2d<f32>;
// The pieces of ground in the picture. They say how far each still has the colours of its ball.
@group(0) @binding(8) var<storage, read> rims: Rims;

struct Place {
  @builtin(position) at: vec4f,
  // In shares of both halves together, from the upper left.
  @location(0) place: vec2f,
}

@vertex
fn whole(@builtin(vertex_index) corner: u32) -> Place {
  let at = vec2f(vec2u(corner << 1, corner) & vec2u(2));
  return Place(vec4f(at.x * 2 - 1, 1 - at.y * 2, 0, 1), at);
}

struct Means {
  // How much light the look of the ball throws back, for red, green and blue, times how much of the square is land, or water.
  // Then that share.
  @location(0) ball: vec4f,
  // The same for the cover.
  @location(1) cover: vec4f,
}

// In a square the cover is read at so many places each way, and the look of the ball at so many.
const READS = 16;
const READS_BALL = 4;

@fragment
fn means(seen: Place) -> Means {
  let is_wet = seen.place.x >= 0.5;
  let middle = vec2f(fract(2 * seen.place.x), seen.place.y);
  let square = vec2f(2 * dpdx(seen.place.x), dpdy(seen.place.y));
  // The pictures of the cover may have room for more pixels than are drawn.
  let drawn = eye.pixels * COVER_REACHES / vec2f(textureDimensions(cover_colours));
  var sums: Means;
  for (var next = 0; next < READS * READS; next += 1) {
    let at = (middle + place_in(next, READS) * square) * drawn;
    let colours = textureSampleLevel(cover_colours, between, at, 0);
    sums.cover += light_of(colours, textureSampleLevel(cover_rest, between, at, 0).x, is_wet);
  }
  for (var next = 0; next < READS_BALL * READS_BALL; next += 1) {
    let at = middle + place_in(next, READS_BALL) * square;
    let colours = textureSampleLevel(ball_colours, between, at, 0);
    sums.ball += light_of(colours, textureSampleLevel(ball_rest, between, at, 0).x, is_wet);
  }
  return Means(sums.ball / f32(READS_BALL * READS_BALL), sums.cover / f32(READS * READS));
}

// Where one of so many places by so many lies in a square, in shares of that from its middle.
fn place_in(which: i32, reads: i32) -> vec2f {
  return (vec2f(vec2i(which % reads, which / reads)) + 0.5) / f32(reads) - 0.5;
}

// How much light a pixel of such pictures throws back, times how much of it is land, or water. Then that share. They keep the
// root of a colour, and how smooth it is, times how much is covered.
fn light_of(colours: vec4f, gloss: f32, is_wet: bool) -> vec4f {
  if colours.a < 0.002 { return vec4f(0); }
  let root = colours.rgb / colours.a;
  let wet = wet_in(gloss / colours.a);
  return vec4f(root * root, 1) * colours.a * select(1 - wet, wet, is_wet);
}

// A piece goes so far from its middle, as a share of the picture. It counts less and less toward there.
const WIDE = 0.25;
// Where less than this share of a piece is land, or water, no more and more is told of the tone of that.
const ENOUGH = 0.03;
// Nothing gets darker than such a share of itself, and nothing goes further than so far of the way to white.
const LEAST = 0.15;
const MOST = 0.5;
// What is darker than this counts as if it were as light.
const DARKEST = 0.004;
const QUARTER_TURN = 1.5707964;

@fragment
fn tone(seen: Place) -> @location(0) vec4f {
  var counts = 0.0;
  for (var next = 0u; next < rims.many; next += 1) { counts = max(counts, rims.each[next].toned); }
  let size = vec2i(textureDimensions(cover_means)) / vec2i(2, 1);
  let begins = select(0, size.x, seen.place.x >= 0.5);
  let middle = vec2f(fract(2 * seen.place.x), seen.place.y) * vec2f(size);
  let reach = WIDE * vec2f(size);
  let first = max(vec2i(floor(middle - reach)), vec2i(0));
  let last = min(vec2i(ceil(middle + reach)), size);
  var ball = vec4f(0);
  var cover = vec4f(0);
  var all = 0.0;
  for (var row = first.y; row < last.y; row += 1) {
    for (var column = first.x; column < last.x; column += 1) {
      let aside = clamp((vec2f(vec2i(column, row)) + 0.5 - middle) / reach, vec2f(-1), vec2f(1));
      let near = cos(QUARTER_TURN * aside);
      let much = near.x * near.x * near.y * near.y;
      ball += much * textureLoad(ball_means, vec2i(begins + column, row), 0);
      cover += much * textureLoad(cover_means, vec2i(begins + column, row), 0);
      all += much;
    }
  }
  let known = smoothstep(0, ENOUGH, min(ball.a, cover.a) / all);
  if known == 0 { return vec4f(1); }
  // The mean comes out as that of the ball in both ways, and no colour leaves the range that there is. If all colours were
  // made lighter by the same number of times, pale sand between dark stones would come out brighter than white.
  let has = cover.rgb / cover.a;
  let gets = ball.rgb / ball.a;
  let darker = max(gets / max(has, vec3f(DARKEST)), vec3f(LEAST));
  let lighter = min(1 - (1 - gets) / max(1 - has, vec3f(DARKEST)), vec3f(MOST));
  return vec4f(mix(vec3f(1), select(darker, 1 + lighter, gets > has), counts * known), fullness(gets));
}
