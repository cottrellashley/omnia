// How much counts of what covers the ground, at each place of a picture. A shader that uses this binds the pieces of ground
// by the name `rims`. engine/plan/land.ts writes them.

// All pieces of ground in a picture. How many there are has the room of a whole piece, so that all rows are alike.
struct Rims {
  @size(48) many: u32,
  each: array<PieceOfGround>,
}

struct PieceOfGround {
  // Its rim, as in Rim.
  middle: vec3f,
  rim_begins: f32,
  // The middle of its ball, counted from the middle of the picture.
  ball: vec3f,
  rim_ends: f32,
  // How far it has risen out of the picture from above, from 0 to 1.
  risen: f32,
}

// While the ground rises out of the picture from above, its cover counts only as far as it has, and along its rim less and
// less of it is left. The place is told in widths from the middle of the picture.
fn kept_at(place: vec2f) -> f32 {
  var most = 0.0;
  for (var next = 0u; next < rims.many; next += 1) {
    let one = rims.each[next];
    let on = on_level_ground(place, one.ball);
    most = max(most, one.risen * left_at(on, Rim(one.middle, one.rim_begins, one.rim_ends)));
  }
  return most;
}

// What a picture without depth shows at a place of it, if all of the ground lay as high as in its middle.
fn on_level_ground(place: vec2f, ball: vec3f) -> vec3f {
  let aside = dot(place, place) - 2 * dot(place, ball.xy);
  return vec3f(place, -aside / (sqrt(max(ball.z * ball.z - aside, 0)) - ball.z));
}
