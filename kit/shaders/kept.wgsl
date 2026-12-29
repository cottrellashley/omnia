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
  // How much its cover counts over the look of the ball, from 0 to 1.
  covered: f32,
  // 1 where some of that cover may not be here yet, and 0 where all of it is.
  is_late: f32,
  // How far that cover still has the colours of its ball, from 0 to 1.
  toned: f32,
  // How far the buildings of a separate survey have risen above an aerial map.
  survey: f32,
}

// On the way in the cover of a ground counts more and more over the look of its ball, and along its rim less and less of it
// is left. The place is told in widths from the middle of the picture.
fn kept_at(place: vec2f) -> f32 {
  return kept_together(place).x;
}

// The usual share, and the share over water where the two shores might differ.
fn kept_together(place: vec2f) -> vec2f {
  var most = vec2f(0);
  for (var next = 0u; next < rims.many; next += 1) {
    let one = rims.each[next];
    let on = on_level_ground(place, one.ball);
    // While a ground made by rules still has the colours of its globe, bring
    // its shapes through first. Otherwise two shores can show at once and the
    // partly wet strip between them takes the colour of neither land nor water.
    // Keep the first trace of cover and the fade at the rim as they were.
    let shapes = one.toned * smoothstep(0.04, 0.4, one.covered);
    // Leave a little of the globe until the end, but keep the gloss of open
    // water (0.85) above the range that means shallows (0.7 to 0.8).
    let kept = mix(one.covered, 1, 0.96 * shapes);
    let shore = smoothstep(0.01, 0.44, one.survey);
    let left = left_at(on, Rim(one.middle, one.rim_begins, one.rim_ends));
    let shares = mix(vec2f(kept), vec2f(1), shore * vec2f(0.11, 0.11 + 0.85*left));
    most = max(most, shares * left);
  }
  return most;
}

// Whether the ball shows through at a place: where the cover of a ground does not count in full yet or is late, and along its
// rim. Past the rim there is no ground to look at. Whoever reads the cover may look at places so far beside its own.
fn is_ball_in(place: vec2f, beside: f32) -> bool {
  var is_in = false;
  for (var next = 0u; next < rims.many; next += 1) {
    let one = rims.each[next];
    let out = distance(on_level_ground(place, one.ball), one.middle);
    if one.covered >= 1 && one.is_late == 0 && out <= one.rim_begins { return false; }
    if out < one.rim_ends + beside { is_in = true; }
  }
  return is_in;
}

// What a picture without depth shows at a place of it, if all of the ground lay as high as in its middle.
fn on_level_ground(place: vec2f, ball: vec3f) -> vec3f {
  let aside = dot(place, place) - 2 * dot(place, ball.xy);
  return vec3f(place, -aside / (sqrt(max(ball.z * ball.z - aside, 0)) - ball.z));
}
