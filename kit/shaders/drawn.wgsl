// Ink and colour: how everything on the ground is coloured (D-0140). Flat washes of the real colours, one cool wash for all
// shade, and deep blue washes at night. It reads no picture. What comes out is what the screen shows, as an amount of
// light. So no curve of a film is laid over it.

// Every line is drawn in this ink, by day and by night.
const INK = vec3f(0.030, 0.026, 0.050);
// Warm paper that shines through each wash a little. No paper is left bare.
const PAPER = vec3f(0.95, 0.87, 0.72);
// The one wash for all shade. It is laid over the colour, so shade is never black and never grey.
const SHADE = vec3f(0.35, 0.42, 0.69);
// What the night leaves of a colour, before the lamps are lit.
const NIGHT_WASH = vec3f(0.125, 0.15, 0.30);
// Water, where it is deep and where it is lighter. Strokes in the way of the wind go from one to the other.
const DEEP_WATER = vec3f(0.066, 0.178, 0.226);
const LIGHT_WATER = vec3f(0.122, 0.282, 0.318);
// Water close to the shore.
const SHALLOWS = vec3f(0.160, 0.350, 0.360);

// The wash that stands for a real colour of the ground or of a thing. It keeps the hue, and is fuller and a little lighter.
// `colour` is what the ground throws back of red, green and blue light, each from 0 to 1.
fn wash_of(colour: vec3f) -> vec3f {
  let grey = dot(colour, vec3f(0.3, 0.55, 0.15));
  let full = 1.06 * pow(max(grey + 1.62 * (colour - grey), vec3f(0)), vec3f(0.77));
  return mix(full, PAPER, 0.055);
}

// A pane of glass by day. It shows the sky, which is a little lighter on the side that the lamp stands on.
// `toward`: how far the pane faces that side, from -1 to 1.
fn pane_wash(toward: f32) -> vec3f {
  return vec3f(0.085, 0.150, 0.205) + 0.05 * toward;
}

// A wash in the light of its hour.
// `falls`: how squarely the light of the lamp meets this side, from 0 to 1.
// `seen`: how much of the lamp is seen from it, from 0 to 1. The line of a shadow is as sharp as this makes it.
// `open`: how much of the sky is seen from it, from 0 to 1. It is 1 where nobody has worked it out.
// `up`: how far the side faces up. It is 1 for level ground, 0 for a wall, and -1 for the underside of a bridge.
// `rise`: how high the lamp stands, as the sine of its height over the ground.
// `glow`: the colour of the light of the lamp, with the strongest of its three parts at 1.
fn in_light(wash: vec3f, falls: f32, seen: f32, open: f32, up: f32, rise: f32, glow: vec3f) -> vec3f {
  // Three steps, each of which goes over softly into the next: shade, light that comes aslant, and full light.
  let lit = smoothstep(0.10, 0.34, falls) * seen;
  let full = smoothstep(0.42, 0.60, falls);
  let light = mix(SHADE, pow(glow, vec3f(0.6)) * mix(vec3f(1.06, 1, 0.95), vec3f(1.36), full), lit);
  // Between walls that stand close it is a little darker.
  let day = wash * light * mix(vec3f(0.62, 0.60, 0.72), vec3f(1), smoothstep(0.2, 0.95, open));
  let night = wash * NIGHT_WASH * mix(0.6, 1.15, 0.5 + 0.5 * up);
  return mix(night, day, by_day(rise));
}

// How far it is day, from the height of the lamp: 0 by night, and 1 by day.
fn by_day(rise: f32) -> f32 {
  return smoothstep(-0.02, 0.2, rise);
}

// How strong the line is that a pixel holds, where a thing ends before another. The line lies beside the nearer of the
// two. `behind`: how much further the other one lies, and `pen`: how wide the pen is there, both in metres.
// Close by a smaller step makes a line, down to the edge of a brick. The line of a small step is weaker than that of a
// tower.
fn line_at_an_edge(behind: f32, pen: f32) -> f32 {
  let whole = smoothstep(min(0.55, 5.5 * pen) + 1.2 * pen, min(1.6, 16 * pen) + 2.4 * pen, behind);
  return 0.9 * whole * mix(0.7, 1, smoothstep(min(4, 40 * pen), min(20, 200 * pen), behind));
}

// How strong the line is where one side of a thing meets another, from the ways in which the two sides face. From far off
// a house is a few pixels large, and only its outline is left.
fn line_at_a_fold(faces: vec3f, other: vec3f, pixel: f32) -> f32 {
  return 0.65 * smoothstep(0.22, 0.5, 1 - dot(faces, other)) * (1 - smoothstep(1.5, 5, pixel));
}

// How strong the ink of things is, from how many metres lie across the shorter side of the picture. A thing that is a few
// pixels wide is not drawn round, or its lines would run together. Its washes alone tell what it is. The ink of the ground
// itself, on coasts and beside roads, is always whole.
fn ink_of_things(across: f32) -> f32 {
  return mix(1, 0.2, smoothstep(log2(1690.0), log2(22500.0), log2(across)));
}

// The colour of the ground from afar, before it becomes a wash. A satellite sees woods and towns through the air, and
// leaves, roofs and streets through each other, so both come out grey. This gives each back a little of its own.
// `colour` is what the satellite saw, and `leaf` how much of it is covered by plants, from 0 to 1.
fn ground_of(colour: vec3f, leaf: f32) -> vec3f {
  let grey = max(dot(colour, vec3f(0.3, 0.55, 0.15)), 0.004);
  return colour * pow(grey / 0.075, 0.30) * mix(vec3f(1.17, 1.08, 1), vec3f(0.76, 1.14, 0.54), leaf);
}

// Water by day: washes in long strokes that lie in the way of the wind, paler at the shore and deeper far out.
// `broad` and `fine` are patterns of chance from 0 to 1 that lie on the water, 0.42 and 0.06 of the picture long.
// `crest` is a second one, as long as the fine one. `off` is how far the shore is, in widths of the pen.
fn water_of(broad: f32, fine: f32, crest: f32, off: f32) -> vec3f {
  let deep = mix(DEEP_WATER, LIGHT_WATER, smoothstep(0.38, 0.74, 0.6 * broad + 0.4 * fine));
  let stroke = deep * (1 + 0.14 * smoothstep(0.55, 0.61, crest));
  let near = mix(stroke, SHALLOWS, 0.6 * exp(-max(off, 0) / 5));
  return near * mix(1, 0.80, smoothstep(12, 150, off));
}
