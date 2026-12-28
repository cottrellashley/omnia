// The cube that cuts a globe into tiles, as contract/tiles.ts lays it out: which face a direction goes through, and
// where.

struct OnCube {
  face: u32,
  // Where it goes through the face, which runs from -1 to 1: to the right, and up.
  place: vec2f,
  // The same as shares of the angle across the face: from its left, and from its bottom.
  share: vec2f,
  // Right and up on the face, along the axes of the globe.
  right: vec3f,
  up: vec3f,
}

fn on_cube(way: vec3f) -> OnCube {
  let far = abs(way);
  // Which end of each axis the direction is nearer to.
  let end = select(vec3f(-1), vec3f(1), way > vec3f(0));
  if far.x >= far.y && far.x >= far.z {
    let place = vec2f(end.x * way.y, way.z) / far.x;
    return OnCube(select(2u, 0u, way.x > 0), place, across(place), vec3f(0, end.x, 0), vec3f(0, 0, 1));
  }
  if far.y >= far.z {
    let place = vec2f(-end.y * way.x, way.z) / far.y;
    return OnCube(select(3u, 1u, way.y > 0), place, across(place), vec3f(-end.y, 0, 0), vec3f(0, 0, 1));
  }
  let place = vec2f(way.y, -end.z * way.x) / far.z;
  return OnCube(select(5u, 4u, way.z > 0), place, across(place), vec3f(0, 1, 0), vec3f(-end.z, 0, 0));
}

// The way along the ground in which a number grows fastest, told by how fast it grows with the two shares. Its length
// means nothing. Away from the middle of a face the two shares do not run square to each other.
fn way_up(growth: vec2f, way: vec3f, under: OnCube) -> vec3f {
  let wider = 1 + under.place * under.place;
  return growth.x * wider.y * cross(under.up, way) + growth.y * wider.x * cross(way, under.right);
}

// From a place on a face to the shares of the angle across it. It is a sum of powers, because chips differ in how well
// they know an arc tangent. It is never more than a ten-millionth off.
fn across(place: vec2f) -> vec2f {
  let square = place * place;
  var sum = vec2f(-0.00258118357);
  sum = sum * square + 0.0139182638;
  sum = sum * square - 0.0355947055;
  sum = sum * square + 0.0613839924;
  sum = sum * square - 0.0885450318;
  sum = sum * square + 0.126983762;
  sum = sum * square - 0.212184489;
  sum = sum * square + 0.636619329;
  return 0.5 + place * sum;
}
