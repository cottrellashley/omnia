// What a look says of one spot of a thing.
struct Skin {
  // How much of the light it throws back, for red, green and blue.
  colour: vec3f,
  // How smooth it is: 0 is chalk, and 1 a mirror.
  gloss: f32,
  // How the ground leans: how fast it rises along the three axes of the thing. Only what goes along the ball counts.
  leans: vec3f,
  // How much it hides of what lies under it.
  hides: f32,
  // The light that it gives by itself.
  gives: vec3f,
}

// The spot that a look is asked about.
struct Spot {
  // Its place on a ball of radius 1, along the axes of what carries it.
  at: vec3f,
  // How far north it lies on the globe itself: the sine of the latitude.
  north: f32,
  // The size of a pixel there, in radii of the ball.
  pixel: f32,
  // How squarely the eye sees it: 1 from straight above, and 0 at the edge of the ball.
  square: f32,
}

fn matt(colour: vec3f) -> Skin {
  return Skin(colour, 0, vec3f(0), 1, vec3f(0));
}

fn mixed(one: Skin, other: Skin, share: f32) -> Skin {
  return Skin(
    mix(one.colour, other.colour, share),
    mix(one.gloss, other.gloss, share),
    mix(one.leans, other.leans, share),
    mix(one.hides, other.hides, share),
    mix(one.gives, other.gives, share),
  );
}
