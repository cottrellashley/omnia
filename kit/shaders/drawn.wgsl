// Ink and colour: how everything on the ground is coloured (D-0140). Flat washes of the real colours, one cool wash for all
// shade, and deep blue washes at night. It reads no picture. What comes out is what the screen shows, as an amount of
// light. So no curve of a film is laid over it. A theme has the same steps, and numbers of its own for them.

// What a theme says. `kit/looks/themes.ts` holds the numbers of each, and tells what they are for.
struct Theme {
  ink: vec4f,
  paper: vec4f,
  wash: vec4f,
  leaf: vec4f,
  warm: vec4f,
  grey: vec4f,
  street: vec4f,
  shade: vec4f,
  aslant: vec4f,
  full: vec3f,
  focus: f32,
  between: vec4f,
  night: vec4f,
  lamps: vec4f,
  deep: vec4f,
  light: vec4f,
  pane: vec4f,
  space: vec4f,
}

// Whether the theme has colours of its own that it draws things to. Ink and colour has none, so its pictures are spared
// the work.
override HAS_PALETTE: bool = true;

// Water close to the shore.
const SHALLOWS = vec3f(0.160, 0.350, 0.360);

// The wash that stands for a real colour of the ground or of a thing. It keeps the hue, and is fuller and a little lighter.
// `colour` is what the ground throws back of red, green and blue light, each from 0 to 1. `stands` says whether it is the
// colour of a thing that stands on the ground.
fn wash_of(colour: vec3f, stands: bool, theme: Theme) -> vec3f {
  return mix(in_palette(fuller(colour, theme), stands, theme), theme.paper.rgb, theme.paper.a);
}

fn fuller(colour: vec3f, theme: Theme) -> vec3f {
  let grey = grey_of(colour);
  return theme.wash.z * pow(max(grey + theme.wash.x * (colour - grey), vec3f(0)), vec3f(theme.wash.y));
}

// What a theme makes of a picture of space. Light and shade are those of a camera, so the colours alone are drawn to its
// palette, and the dark to a dark of its own. It is flat, because nothing there has a paper that it lies on.
fn space_of(seen: vec3f, theme: Theme) -> vec3f {
  if !HAS_PALETTE { return seen; }
  let painted = in_palette(fuller(seen, theme), true, theme) * theme.full / FULL_LIGHT;
  let dark = theme.space.rgb * exp(-grey_of(seen) / 0.02);
  return mix(seen, painted + dark, theme.space.a);
}
// Full light in ink and colour, which every other theme has more or less of.
const FULL_LIGHT = 1.36;

fn grey_of(colour: vec3f) -> f32 {
  return dot(colour, vec3f(0.3, 0.55, 0.15));
}

// A wash drawn toward the colours that a theme has for its sort: for plants, for what is warm, for what is blue, and for
// what is grey. How light it is stays, so whatever could be told apart can still be told apart.
fn in_palette(wash: vec3f, stands: bool, theme: Theme) -> vec3f {
  if !HAS_PALETTE { return wash; }
  let grey = max(grey_of(wash), 0.0001);
  let leaf = smoothstep(0.08, 0.3, (wash.g - 0.6 * wash.r - 0.4 * wash.b) / grey);
  let warm = smoothstep(0.12, 0.6, (wash.r - wash.b) / grey) * (1 - leaf);
  let blue = smoothstep(0.3, 1.2, (wash.b - wash.r) / grey) * (1 - leaf);
  let greys = select(theme.street, theme.grey, stands);
  // How far each sort goes. What is blue goes to the lighter colour of water, as far as plants go to theirs.
  let sorts = vec4f(leaf, warm, blue, 1 - max(leaf, max(warm, blue)));
  let far = sorts * vec4f(theme.leaf.a, theme.warm.a, theme.leaf.a, greys.a);
  let all = far.x + far.y + far.z + far.w;
  let sea = theme.light.rgb / grey_of(theme.light.rgb);
  let to = far.x * theme.leaf.rgb + far.y * theme.warm.rgb + far.z * sea + far.w * greys.rgb;
  return mix(wash, to * (grey / max(grey_of(to), 0.0001)), all);
}

// A pane of glass by day. It shows the sky, which is a little lighter on the side that the lamp stands on.
// `toward`: how far the pane faces that side, from -1 to 1.
fn pane_wash(toward: f32, theme: Theme) -> vec3f {
  return theme.pane.rgb + theme.pane.a * toward;
}

// A wash in the light of its hour.
// `falls`: how squarely the light of the lamp meets this side, from 0 to 1.
// `seen`: how much of the lamp is seen from it, from 0 to 1. The line of a shadow is as sharp as this makes it.
// `open`: how much of the sky is seen from it, from 0 to 1. It is 1 where nobody has worked it out.
// `up`: how far the side faces up. It is 1 for level ground, 0 for a wall, and -1 for the underside of a bridge.
// `rise`: how high the lamp stands, as the sine of its height over the ground.
// `glow`: the colour of the light of the lamp, with the strongest of its three parts at 1.
fn in_light(
  wash: vec3f,
  falls: f32,
  seen: f32,
  open: f32,
  up: f32,
  rise: f32,
  glow: vec3f,
  theme: Theme,
) -> vec3f {
  // Three steps, each of which goes over softly into the next: shade, light that comes aslant, and full light.
  let soft = theme.shade.a;
  let lit = smoothstep(0.10 * (1 - soft), mix(0.34, 0.62, soft), falls) * seen;
  let full = smoothstep(mix(0.42, 0.2, soft), mix(0.60, 0.95, soft), falls);
  let light = mix(theme.shade.rgb, pow(glow, vec3f(0.6)) * mix(theme.aslant.rgb, theme.full, full), lit);
  // Between walls that stand close it is a little darker.
  let day = wash * light * mix(theme.between.rgb, vec3f(1), smoothstep(0.2, 0.95, open));
  let night = wash * theme.night.rgb * mix(0.6, 1.15, 0.5 + 0.5 * up);
  return mix(night, day, by_day(rise));
}

// How many of the windows and lamps are lit.
fn lamps_lit(rise: f32, theme: Theme) -> f32 {
  return max(1 - by_day(rise), theme.lamps.a);
}

// Water in the light of its hour. `tone`: how light it is, from 0 to 1. `seen`: how much of the lamp is seen from it.
fn water_wash(tone: f32, seen: f32, rise: f32, theme: Theme) -> vec3f {
  let shaded = mix(IN_SHADE, vec3f(1), seen);
  return mix(theme.deep.rgb, theme.light.rgb, tone) * mix(theme.night.rgb, shaded, by_day(rise));
}
// What a shadow leaves of the wash of water.
const IN_SHADE = vec3f(0.62, 0.68, 0.84);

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
fn water_of(broad: f32, fine: f32, crest: f32, off: f32, theme: Theme) -> vec3f {
  let deep = mix(theme.deep.rgb, theme.light.rgb, smoothstep(0.38, 0.74, 0.6 * broad + 0.4 * fine));
  let stroke = deep * (1 + 0.14 * smoothstep(0.55, 0.61, crest));
  let near = mix(stroke, SHALLOWS, 0.6 * exp(-max(off, 0) / 5));
  return near * mix(1, 0.80, smoothstep(12, 150, off));
}
