// Where a point of the ground lies on the tiles of a globe, for an eye that is close to it. `on_cube` finds the same from
// the way to the point from the middle of the ball, which holds only from far off. Here a point is counted from the middle
// of the picture. engine/plan/near.ts works out in 64 bits where that lies, and says when this way is the one to take.
// A shader that uses this is given kit/shaders/cube.wgsl as well.

// The middle of the picture, as those have it who are cut along the same axes.
struct MiddleOn {
  // The way to it from the middle of the ball, in radii, along those axes.
  way: vec3f,
  // How much further that goes along the first axis than along the second, along the second than along the third, and
  // along the third than along the first, whichever end of them it goes to.
  further: vec3f,
}

// The same place on the tiles of one face, at one level.
struct MiddleOnTiles {
  // The pixel that it lies in, counted from the lower left of the first tile that is shown there.
  pixel: vec2i,
  // Where in that pixel it lies.
  share: vec2f,
}

// A point of the ground on the cube.
struct Near {
  cube: OnCube,
  // How much larger its two shares are than those of the middle of the picture on that face.
  grown: vec2f,
}

// A place on the tiles of a face.
struct OnTile {
  // The tile, counted from the first one that is shown. One that lies before that is less than 0.
  tile: vec2i,
  // The pixel in the tile, counted from its lower left, and where in that pixel the place lies: up to 1 at the end of the
  // face. They stay apart, because one number would lose the end of the second where a pixel of the tile is stretched
  // over many of the picture.
  pixel: vec2i,
  share: vec2f,
}

// How far along its way a pixel meets a ball, by the three numbers of the square that says so and by the root of
// `b * b - a * c`. Both ways to tell it say the same. The first loses its digits where the middle of the ball lies behind
// the picture, and the second where it lies before it.
fn meets_at(a: f32, b: f32, c: f32, root: f32) -> f32 {
  return select((-b - root) / a, c / (root - b), b < 0);
}

// The place of a point of the ground. `moved` is the way to it from the middle of the picture, in radii, along the axes
// that the tiles are cut along.
fn near_on_cube(middle: MiddleOn, moved: vec3f) -> Near {
  // The point lies on the face of the axis that the way to it goes furthest along. How far these grow apart is small
  // where that is a close call, so no digit is lost there.
  let end = select(vec3f(-1), vec3f(1), middle.way > vec3f(0));
  let grown = end * moved;
  let further = middle.further + (grown - grown.yzx);
  var face = select(5u, 4u, end.z > 0);
  var out = vec3f(0, 0, end.z);
  var right = vec3f(0, 1, 0);
  var up = vec3f(-end.z, 0, 0);
  if further.x >= 0 && further.z <= 0 {
    face = select(2u, 0u, end.x > 0);
    out = vec3f(end.x, 0, 0);
    right = vec3f(0, end.x, 0);
    up = vec3f(0, 0, 1);
  } else if further.y >= 0 {
    face = select(3u, 1u, end.y > 0);
    out = vec3f(0, end.y, 0);
    right = vec3f(-end.y, 0, 0);
    up = vec3f(0, 0, 1);
  }

  // Both ways as that face has them: to its right, up, and out of it.
  let start = vec3f(dot(right, middle.way), dot(up, middle.way), dot(out, middle.way));
  let more = vec3f(dot(right, moved), dot(up, moved), dot(out, moved));
  let to = start + more;
  // Seen along a side of the face, each of them is a way on a plane. This is the tangent of the angle between the two.
  // It is made of products with the little way between them alone, so it keeps all its digits however small it is.
  let tangents = (more.xy * start.z - more.z * start.xy) / (to.xy * start.xy + to.z * start.z);
  let place = to.xy / to.z;
  return Near(OnCube(face, place, across(place), right, up), shares_of(tangents));
}

// From the tangents of two angles to their shares of a right angle. No tangent may be more than 1. It is never more than a
// ten-millionth of itself off, also for the smallest. The arc tangent of a chip may be off by thousands of times that.
fn shares_of(tangents: vec2f) -> vec2f {
  let square = tangents * tangents;
  var sum = vec2f(-0.00298783255);
  sum = sum * square + 0.0154395619;
  sum = sum * square - 0.0378702205;
  sum = sum * square + 0.0631163554;
  sum = sum * square - 0.0892507911;
  sum = sum * square + 0.127131212;
  sum = sum * square - 0.212198044;
  sum = sum * square + 0.636619709;
  return tangents * sum;
}

// The place on the tiles of a level, for a point whose shares are so much larger than those of the middle of the picture.
// `first` is the first tile that is shown. A tile holds its left edge and its lower one, and not the other two. So a point
// on the upper edge of a face, or on its right one, is brought onto the last tile there.
fn on_tile(middle: MiddleOnTiles, grown: vec2f, first: vec2u, level: u32) -> OnTile {
  let place = middle.share + grown * (256 * f32(1u << level));
  let whole = floor(place);
  let pixel = middle.pixel + vec2i(whole);
  // A shift to the right keeps the sign, so one pixel before the first tile lies in the tile before it.
  let tile = pixel >> vec2u(8);
  let start = -vec2i(first);
  let end = start + i32(1u << level) - 1;
  let before = tile < start;
  let beyond = tile > end;
  return OnTile(
    clamp(tile, start, end),
    select(select(pixel & vec2i(255), vec2i(0), before), vec2i(255), beyond),
    select(select(place - whole, vec2f(0), before), vec2f(1), beyond),
  );
}

// The same place on the tile that lies so many levels over it. `first` is the first tile that is shown, counted from the
// lower left of the face, and so is the tile that comes back.
fn over_tile(place: OnTile, first: vec2u, levels: u32) -> OnTile {
  let tile = vec2u(vec2i(first) + place.tile);
  let pixel = vec2u(place.pixel);
  // Each level halves the count of pixels. The first eight levels take what they drop from the pixel in the tile, and
  // those that follow take it from the tile.
  let near = min(levels, 8);
  let far = levels - near;
  let dropped = vec2f(tile & vec2u((1u << far) - 1)) * 256 + vec2f(pixel & vec2u((1u << near) - 1)) + place.share;
  return OnTile(
    vec2i(tile >> vec2u(levels)),
    vec2i((((tile >> vec2u(far)) << vec2u(8 - near)) | (pixel >> vec2u(near))) & vec2u(255)),
    dropped / f32(1u << levels),
  );
}

// The same place on a grid that has half as many pixels for each tile.
fn halved(place: OnTile) -> OnTile {
  return OnTile(place.tile, place.pixel >> vec2u(1), 0.5 * (vec2f(place.pixel & vec2i(1)) + place.share));
}

// The four pixels of a grid whose middles lie round a place, and where between them it lies.
struct Four {
  // The upper left one of them, counted from the upper left of the tile, because the rows of a grid run from the top
  // down. It may lie one pixel outside of the tile.
  first: vec2i,
  // From its middle to the right, and down.
  share: vec2f,
}

// `pixels`: how many of them the grid of a tile has across.
fn four_round(place: OnTile, pixels: i32) -> Four {
  let corner = vec2f(place.share.x - 0.5, 0.5 - place.share.y);
  let whole = floor(corner);
  return Four(vec2i(place.pixel.x, pixels - 1 - place.pixel.y) + vec2i(whole), corner - whole);
}

// What a grid says there, in its own steps: how far inside, and how fast that grows for each pixel to the right and up.
// The four are given as textureGather gives them. Each is made a whole count of steps from the outline before they are
// mixed. So the mix is a small number close to the outline, and tells its place to a ten-millionth of a pixel of the tile.
fn steps_in(four: vec4f, share: vec2f) -> vec3f {
  let steps = round(four * 255) - 127.5;
  let top = steps.w + (steps.z - steps.w) * share.x;
  let bottom = steps.x + (steps.y - steps.x) * share.x;
  let right = mix(steps.z - steps.w, steps.y - steps.x, share.y);
  return vec3f(top + (bottom - top) * share.y, right, top - bottom);
}
