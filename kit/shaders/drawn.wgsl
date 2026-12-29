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
  full: vec4f,
  between: vec4f,
  night: vec4f,
  lamps: vec4f,
  deep: vec4f,
  light: vec4f,
  pane: vec4f,
}

// Whether the theme has colours of its own that it draws things to. Ink and colour has none, so its pictures are spared
// the work.
override HAS_PALETTE: bool = true;

// The wash that stands for a real colour of the ground or of a thing. It keeps the hue, and is fuller and a little lighter.
// `colour` is what the ground throws back of red, green and blue light, each from 0 to 1. `stands` says whether it is the
// colour of a thing that stands on the ground.
fn wash_of(colour: vec3f, stands: bool, theme: Theme) -> vec3f {
  let grey = grey_of(colour);
  let full = theme.wash.z * pow(max(grey + theme.wash.x * (colour - grey), vec3f(0)), vec3f(theme.wash.y));
  return mix(in_palette(full, stands, theme), theme.paper.rgb, theme.paper.a);
}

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
  // Snow is different. It throws so much light about that its shade is pale, and one slope of it goes over softly into the next.
  let snow = like_snow(wash);
  let soft = mix(theme.shade.a, 1, snow);
  let shade = mix(theme.shade.rgb, SNOW_IN_SHADE, snow);
  let brightest = mix(theme.full.rgb, min(theme.full.rgb, SNOW_IN_LIGHT), snow);
  let lit = smoothstep(0.10 * (1 - soft), mix(0.34, 0.62, soft), falls) * seen;
  let full = smoothstep(mix(0.42, 0.2, soft), mix(0.60, 0.95, soft), falls);
  let light = mix(shade, pow(glow, vec3f(mix(0.6, 0.3, snow))) * mix(min(theme.aslant.rgb, brightest), brightest, full), lit);
  // Between walls that stand close it is a little darker.
  let day = mix(wash, snow_wash(wash), snow) * light * mix(theme.between.rgb, vec3f(1), smoothstep(0.2, 0.95, open));
  let night = wash * theme.night.rgb * mix(0.6, 1.15, 0.5 + 0.5 * up);
  return mix(night, day, by_day(rise));
}

// How far a wash is that of snow, from 0 to 1. Snow is light, and a little blue. Pale stone, paint and sand are a little red,
// and as light as snow only where a camera saw nothing but white.
fn like_snow(wash: vec3f) -> f32 {
  let least = min(wash.r, min(wash.g, wash.b));
  let blue = smoothstep(-0.06, 0.14, (wash.b - wash.r) / max(grey_of(wash), 0.0001));
  return smoothstep(0.4, 0.75, least) * max(blue, smoothstep(0.66, 0.86, least));
}
// The lightest snow stays under the white of the screen, or nobody would see how it lies.
fn snow_wash(wash: vec3f) -> vec3f {
  return SNOW * min(grey_of(wash), LIGHTEST_SNOW);
}
const SNOW = vec3f(0.965, 1.005, 1.05);
const LIGHTEST_SNOW = 0.86;
const SNOW_IN_SHADE = vec3f(0.58, 0.65, 0.79);
const SNOW_IN_LIGHT = vec3f(1.08, 1.08, 1.08);

// The ink at its hour. The washes of the night are as dark as ink is by day. So dark ink gets darker still, or nobody would
// see its lines. Light ink stays as it is.
fn ink_at(rise: f32, theme: Theme) -> vec3f {
  return theme.ink.rgb * mix(theme.night.a, 1, by_day(rise));
}

// How many of the windows and lamps are lit.
fn lamps_lit(rise: f32, theme: Theme) -> f32 {
  return max(1 - by_day(rise), theme.lamps.a);
}

// Water in the light of its hour: washes in long strokes that lie in the way of the wind, paler at a shore.
// `strokes`: how light the water is there, and how much of a lighter stroke, as `strokes_of` lays them. `near`: how near the
// shore is, from 0 for open water to 1. `seen`: how much of the lamp is seen from it.
fn water_wash(strokes: vec2f, near: f32, seen: f32, rise: f32, theme: Theme) -> vec3f {
  let trough = theme.deep.rgb * vec3f(0.62, 0.77, 0.88);
  let deep = mix(trough, theme.light.rgb, smoothstep(-0.58, 1.16, strokes.x));
  let stroke = deep * (1 + 0.09 * smoothstep(0.23, 0.5, strokes.y));
  let wash = mix(stroke, theme.light.rgb * SHALLOWS, 0.6 * near);
  let shaded = mix(IN_SHADE, vec3f(1), seen);
  return wash * mix(theme.night.rgb, shaded, by_day(rise));
}
// Water close to the shore, against the lighter of its two colours.
const SHALLOWS = vec3f(1.31, 1.24, 1.13);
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
