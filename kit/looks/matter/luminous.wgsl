// What gives light, and what has no hard outside. Nobody can see what is smaller than light, so these are ways of drawing it.

// Light with a body: a drop that is lit from within, and where the form is clear, a ball or a strand of mist without any
// edge. For the mist `glow` says how bright its middle is beside its wash, and `rough` how torn it is, from 0 to 1. Mist
// that is torn has to be a ball in the middle of its piece.
fn luminous(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let eye = speck.eye;
  let same = speck.same;
  var out = plainly;
  let straight = saturate(dot(facing, eye));
  let radius = max(length(place), 1e-9);
  if (stuff.clear > 0) {
    // The longer the way of the eye through it, the more light there is: most in the middle, and none at the rim.
    var thick = straight * straight * straight;
    if (stuff.rough > 0) {
      // It is torn where the way of the eye comes nearest to its middle. So it turns as a body does.
      let inside = (place - eye * radius * straight) / radius;
      let broad = waves(inside * 1.7 + 9 * same);
      let fine = waves(inside * 4.3 + 1.6 * broad + 5 * same);
      thick *= max(0.0, 1 + stuff.rough * (1.5 * broad.x + 1.1 * fine.y));
    }
    // What is left for the lamp to light and for the rim to throw back is next to nothing.
    out.glow = 10;
    out.wash = stuff.wash * stuff.glow * thick / (30.8 * (1 - pow(stuff.clear, 1.6)));
    out.rough = 0;
    out.facing = eye;
  } else {
    let slow = waves(place / radius * 2.1 + 9 * same);
    let fine = waves(place / radius * 5.3 + 1.5 * slow);
    out.glow = stuff.glow * (0.16 + 0.84 * straight * straight) * (1 + 0.5 * slow.x + 0.35 * fine.y);
    out.wash = stuff.wash * (1 + 0.25 * fine.x);
    out.facing = normalize(facing + 0.12 * fine);
  }
  return out;
}

// What has no hard outside: light goes in at its rim and comes out again, as in down, in fog, or in a drop of milk.
fn downy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let eye = speck.eye;
  let same = speck.same;
  var out = plainly;
  let straight = saturate(dot(facing, eye));
  let rim = 1 - straight;
  let slow = waves(place / max(length(place), 1e-9) * 1.9 + 9 * same);
  out.wash = stuff.wash * (0.55 + 0.25 * slow.x + 1.1 * rim * rim);
  out.glow = stuff.glow * (0.12 + 1.5 * rim * rim * rim);
  out.facing = normalize(facing + 0.10 * slow);
  return out;
}
