// The last steps, as in a camera: what lies far from the middle of the picture is soft, and what is very bright spreads a
// little. Then the sample is laid over what was drawn before it, and the last step of every picture brings both onto the
// screen.

@group(0) @binding(0) var<uniform> picture: Picture;
@group(0) @binding(1) var<uniform> samples: array<Sample, 2>;
@group(1) @binding(0) var source: texture_2d<f32>;
// How far the lens spreads what is seen at each pixel.
@group(1) @binding(1) var lenses: texture_2d<f32>;
@group(1) @binding(2) var between: sampler;
@group(1) @binding(3) var soft: texture_2d<f32>;
@group(1) @binding(4) var bright: texture_2d<f32>;
// The dots that glow. Each has been spread already by how far it lies from the middle, so the lens leaves them alone.
@group(1) @binding(6) var glows: texture_2d<f32>;

// Where to read a picture that has so many times fewer pixels along each side. What lies past the part that is drawn is
// left from another picture.
fn read_at(pixels: vec2f, fewer: f32, room: vec2u) -> vec2f {
  return clamp(pixels, vec2f(0.5), picture.size / fewer - 0.5) / vec2f(room);
}

// Half the size of the picture is enough for what is soft.
@fragment
fn soften(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  let pixel = min(vec2i(corner.xy) * 2, vec2i(picture.size) - 1);
  let own_lens = textureLoad(lenses, pixel, 0).x;
  let own = abs(own_lens);
  var sum = textureLoad(source, pixel, 0).rgb;
  var weight = 1.0;
  if (own < 0.7 * picture.pixel) { return vec4f(sum, 0); }
  // Each pixel begins at an angle of its own, so that a thin line turns soft and not into a rope.
  let start = TURN * chance(u32(pixel.x) + 8191 * u32(pixel.y));
  for (var nth = 1; nth < 28; nth += 1) {
    let share = sqrt(f32(nth) / 27);
    let angle = start + 2.399963 * f32(nth);
    let away = own * share;
    let there = corner.xy * 2 + vec2f(cos(angle), sin(angle)) * away / picture.pixel;
    let at = clamp(vec2i(there), vec2i(0), vec2i(picture.size) - 1);
    let lens = textureLoad(lenses, at, 0).x;
    // What is sharp and lies in front does not run out into what is soft behind it.
    let counts = select(0.0, 1.0, abs(lens) >= 0.8 * away || lens < own_lens);
    sum += textureLoad(source, at, 0).rgb * counts;
    weight += counts;
  }
  return vec4f(sum / weight, smoothstep(0.7, 2.2, own / picture.pixel));
}

// A quarter of the size, and only what is brighter than paper. A glint of one pixel comes and goes with each step of the zoom.
// So the brighter something is, the less it counts beside what lies round it, and only a bright field shines in full.
@fragment
fn brightest(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  var sum = vec3f(0);
  var weight = 0.0;
  var dots = vec3f(0);
  let room = textureDimensions(source);
  for (var y = 0; y < 2; y += 1) {
    for (var x = 0; x < 2; x += 1) {
      let at = read_at(corner.xy * 4 + vec2f(f32(x), f32(y)) * 2 - 1, 1, room);
      let light = textureSampleLevel(source, between, at, 0).rgb;
      let counts = 1 / (1 + most_of(light));
      sum += counts * beyond_paper(light);
      weight += counts;
      dots += beyond_paper(textureSampleLevel(glows, between, at, 0).rgb);
    }
  }
  return vec4f(sum / weight + dots / 4, 1);
}

fn beyond_paper(light: vec3f) -> vec3f {
  return min(light, vec3f(12)) * smoothstep(0.75, 1.8, most_of(light));
}

fn most_of(light: vec3f) -> f32 {
  return max(light.r, max(light.g, light.b));
}

fn spread(corner: vec2f, step: vec2f) -> vec4f {
  let room = textureDimensions(source);
  var sum = vec3f(0);
  var weight = 0.0;
  for (var nth = -7; nth <= 7; nth += 1) {
    let away = f32(nth) * 1.5;
    let counts = exp(-away * away / 38) + 0.18 * exp(-abs(away) / 9);
    sum += textureSampleLevel(source, between, read_at(corner + step * away, 4, room), 0).rgb * counts;
    weight += counts;
  }
  return vec4f(sum / weight, 1);
}

@fragment
fn spread_across(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  return spread(corner.xy, vec2f(picture.mark / picture.pixel, 0) * 0.9);
}

@fragment
fn spread_down(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  return spread(corner.xy, vec2f(0, picture.mark / picture.pixel) * 0.9);
}

@group(1) @binding(7) var depths: texture_depth_2d;
// The picture that the sample is laid over.
@group(1) @binding(8) var surface: texture_2d<f32>;

struct Taken {
  @builtin(position) corner: vec4f,
  // What the light of the sample is multiplied with.
  @location(0) @interpolate(flat) by: vec3f,
  // The mean of its light on the face, or that of a plain bed in full light, and the mean of the light of the surface there.
  @location(1) @interpolate(flat) mean: vec3f,
  @location(2) @interpolate(flat) around: vec3f,
  // How far the surface is of another colour than the bed of the sample, from 0 to 1.
  @location(3) @interpolate(flat) differs: f32,
}

// How much of the light in a sample of its own reaches the eye.
const ALONE = 0.58;
// At so many places the light of the surface is read, all round the middle of the face, and that of the face itself.
const READ = 256;

// How far a surface is of another colour than its sample, and not only in another light, for how many times as much of each
// colour it gives. The light of a sky, of a low sun or of a lamp is more blue or more orange, with its green between the two.
// So where the green alone falls behind, the sample is a green sod in dry grass. Dyed like that, its earth would be magenta.
fn of_another_colour(times: vec3f) -> f32 {
  let each = log(times);
  return smoothstep(0.25, 0.6, (each.r + each.b) / 2 - each.g);
}

fn taken_by(corner: vec4f, by: vec3f, mean: vec3f, around: vec3f) -> Taken {
  return Taken(corner, by, mean, around, of_another_colour(around / mean));
}

// While a sample lies in the surface that it is cut from, it takes on what is seen of that surface there: its colour, its
// light, its shadow, and the way it is drawn. So the two are the same on the whole, whoever drew the surface.
@vertex
fn taken(@builtin(vertex_index) corner: u32) -> Taken {
  let all = corner_of_all(corner);
  if (picture.kept <= 0 && picture.spread == 0) { return taken_by(all, vec3f(ALONE), vec3f(1), vec3f(1)); }
  which = 0;
  // Two ways along the face, and its middle.
  let out = picture.face.xyz;
  let along = normalize(cross(select(vec3f(0, 1, 0), vec3f(1, 0, 0), abs(out.y) > 0.9), out));
  let middle = middle_of_face();
  var around = vec3f(0);
  // What the recipe says that the sample looks like counts a little. It is all there is where nothing of the face is seen.
  var own = thrown(picture.wash.rgb, picture.wash.a, out, vec3f(0, 0, 1), 1, 1);
  var through = 1.0;
  var seen = 1.0;
  for (var nth = 0; nth < READ; nth += 1) {
    let away = 0.4 * samples[0].reach * sqrt((f32(nth) + 0.5) / f32(READ));
    let angle = 2.399963 * f32(nth);
    let place = middle + away * (cos(angle) * along + sin(angle) * cross(out, along));
    let at = drawn_at(place, picture.perspective) * vec2f(1, -1) / picture.pixel + picture.size / 2;
    let pixel = clamp(vec2i(at), vec2i(0), vec2i(picture.size) - 1);
    around += textureLoad(surface, pixel, 0).rgb;
    if (textureLoad(depths, pixel, 0) <= 0) { continue; }
    let one = textureLoad(source, pixel, 0);
    own += one.rgb;
    through += one.a;
    seen += 1;
  }
  let mean = max(own / seen, vec3f(1e-4));
  around = max(around / f32(READ), vec3f(1e-5));
  // What one sees into has things of many colours in it, and so has a sod in dry grass. Such a sample gets as light as the
  // surface is, and keeps its own colours.
  let is_clear = smoothstep(0.02, 0.1, 1 - through / seen);
  let has_many = max(is_clear, of_another_colour(around / mean));
  let taken_on = mix(around / mean, vec3f(dot(around, EYES) / dot(mean, EYES)), has_many);
  let by = exp(mix(vec3f(log(ALONE)), log(taken_on), picture.kept));
  if (picture.spread < 0) { return taken_by(all, by, thrown(vec3f(0.5), 1, out, vec3f(0, 0, 1), 1, 1), around); }
  if (picture.spread == 0 || samples[0].round == 0) { return taken_by(all, by, mean, around); }
  return taken_by(all, by, mean_of_bed(middle, along), around);
}

// How far round the sample a bed is read that has a look of its own, in reaches, and for how many places its colour counts.
const READ_ROUND = 5.0;
const TOLD_COUNTS = 8.0;

// The mean of the light of such a bed, wherever nothing else stands on it. The places lie closer together near the sample,
// because in the end no more than that is seen of it.
fn mean_of_bed(middle: vec3f, along: vec3f) -> vec3f {
  let out = picture.face.xyz;
  let across = cross(out, along);
  var sum = TOLD_COUNTS * thrown(samples[0].taken_on.rgb, 1, out, vec3f(0, 0, 1), 1, 1);
  var counted = TOLD_COUNTS;
  for (var nth = 0; nth < READ; nth += 1) {
    let away = READ_ROUND * samples[0].reach * (f32(nth) + 0.5) / f32(READ);
    let angle = 2.399963 * f32(nth);
    let place = middle - picture.sunk * out + away * (cos(angle) * along + sin(angle) * across);
    let at = floor(drawn_at(place, picture.perspective) * vec2f(1, -1) / picture.pixel + picture.size / 2);
    if (any(at < vec2f(0)) || any(at >= picture.size)) { continue; }
    let pixel = vec2i(at);
    let point = (at + 0.5 - picture.size / 2) * vec2f(1, -1) * picture.pixel;
    if (!in_the_bed(seen_at(point, textureLoad(depths, pixel, 0)))) { continue; }
    sum += textureLoad(source, pixel, 0).rgb;
    counted += 1;
  }
  return max(sum / counted, vec3f(1e-4));
}

// The middle of the side that the sample was cut from, as the eye sees it.
fn middle_of_face() -> vec3f {
  let out = picture.face.xyz;
  return vec3f(picture.cut.xy, (picture.face.w - dot(picture.cut.xy, out.xy)) / max(out.z, 0.05));
}

// What floats in space was cut from no surface, so none goes into the dusk round it.
fn floats() -> bool { return picture.kept <= 0 && picture.dusk <= 0; }

// How much of the light of the surface is left at a point. The dusk comes in from the edges of the picture, and what is left is
// a pool of light round the face. What floats in space opens out of its middle, as each further sample does in the one before it.
fn still_lit(point: vec2f) -> f32 {
  let away = distance(point, picture.cut.xy);
  if (floats()) { return 1 - (1 - picture.rest) * (1 - smoothstep(0.25, 1.0, away / picture.cut.z)); }
  let far = away / picture.lit;
  return picture.rest * (1 - picture.dusk * (1 - exp(-far * far)));
}

// Where the sample was seen at a pixel: how deep that lies under its face, and how far from the middle of it, in widths.
struct Seen {
  deep: f32,
  far: f32,
}

fn seen_at(point: vec2f, depth: f32) -> Seen {
  let toward = toward_of(depth);
  let place = vec3f(point * (1 - picture.perspective * toward), toward);
  return Seen(picture.face.w - dot(place, picture.face.xyz), distance(place, middle_of_face()));
}

// How much red, green and blue light count for how bright a thing looks.
const EYES = vec3f(0.3, 0.6, 0.1);

// What is clear and lets less of the light through than this shows in full before the bed, once that has sunk so far, in reaches.
const HARDLY_CLEAR = 0.93;
const SEEN_INTO = 0.3;

// Nearer to the bed than this share of the reach, a place counts as lying in it.
const IN_THE_BED = 0.002;

fn in_the_bed(seen: Seen) -> bool {
  return abs(seen.deep - picture.sunk) < IN_THE_BED * samples[0].reach;
}

@fragment
fn shown(in: Taken) -> @location(0) vec4f {
  let pixel = vec2i(in.corner.xy);
  let point = (in.corner.xy - picture.size / 2) * vec2f(1, -1) * picture.pixel;
  let sharp = textureLoad(source, pixel, 0).rgb;
  let blurred = textureSampleLevel(soft, between, read_at(in.corner.xy / 2, 2, textureDimensions(soft)), 0);
  // The soft picture has half the size, so it misses thin lines. A pixel that is sharp itself stays so.
  let own = smoothstep(0.7, 2.2, abs(textureLoad(lenses, pixel, 0).x) / picture.pixel);
  let dots = textureLoad(glows, pixel, 0).rgb;
  var light = mix(sharp, blurred.rgb, min(blurred.a, own)) + dots;
  // What is bright spreads, and the corners are a little darker, once the sample is in a light of its own.
  let alone = 1 - picture.kept;
  let glare = textureSampleLevel(bright, between, read_at(in.corner.xy / 4, 4, textureDimensions(bright)), 0).rgb;
  light += glare * 0.55 * alone;
  let vignette = 1 - 0.32 * alone * smoothstep(0.35, 1.15, length(point));
  light *= vignette;
  let depth = textureLoad(depths, pixel, 0);
  // What fills the room behind the sample is none of that surface, so it has a light of its own from the start.
  let given = light * select(vec3f(ALONE), in.by, depth > 0);
  // What it opened in is gone, and so is the bed that it was cut from. That stays in the dusk for a little longer than there is
  // light of the surface. What floats in space first gets dark in its middle, and then opens to the corners.
  if (picture.rest <= 0 && picture.kept <= 0 && !(floats() && picture.cut.z > 0)) { return vec4f(given, 1); }

  let left = still_lit(point);
  if (depth <= 0 || floats()) {
    // The dots of what floats in space shine out of whatever is there, before anything fills the room between them. They take on
    // their own colours as that goes, because blue light on top of white would look darker than the white. All else of the
    // sample would be dark against a glow, so it comes with what fills the room.
    let shine = picture.shows * (1 - smoothstep(0.35, 1.0, distance(point, picture.cut.xy) / picture.cut.z));
    let early = select(0.0, max(0, shine - (1 - left)), floats());
    let sparks = mix(dots, vec3f(dot(dots, vec3f(0.3, 0.6, 0.1))), left);
    return vec4f(given, 1) * (1 - left) + vec4f(sparks * vignette * ALONE * early, 0);
  }
  let seen = seen_at(point, depth);
  let has_look = picture.spread > 0;
  let is_block = has_look && samples[0].round == 0;
  // How much of the sample shows there. Its look spreads from the middle of the face outward.
  let shows = picture.shows * (1 - smoothstep(0.35, 1.0, seen.far / select(picture.cut.z, picture.spread, has_look)));
  if (picture.spread == 0) { return vec4f(given, 1) * max(1 - left, shows); }

  // The surface takes on the fine look of the sample, each part of it in its own colour, and keeps its own light, its joints
  // and its shadows. What has another colour than the face, such as a joint, takes on only what is light and dark in it. So
  // does all of the surface where it is of another colour than the sample.
  let there = textureLoad(surface, pixel, 0).rgb;
  let look = dot(light / in.mean, EYES);
  let own_parts = there + (light - in.mean) * dot(there, EYES) / dot(in.mean, EYES);
  let other = distance(normalize(there + 1e-5), normalize(in.around + 1e-5));
  let is_other = max(smoothstep(0.08, 0.25, other), in.differs);
  let fine = mix(max(own_parts, 0.1 * there), there * look, is_other);
  let is_bed = in_the_bed(seen);
  if (!is_bed && is_block) { return vec4f(mix(given, fine, picture.stays), 1); }
  // As the bed sinks, one sees through what is clear no longer the bed, but what fills the room.
  let through = textureLoad(source, pixel, 0).a;
  let into = smoothstep(0.0, SEEN_INTO, picture.sunk / samples[0].reach) * smoothstep(1.0, HARDLY_CLEAR, through);
  which = 0;
  let dusk = behind(point) * ALONE * vignette;
  // What stands on the bed comes in over it. The bed itself goes into the dusk.
  let filled = max(light + through * (behind(point) - in.mean), 0.3 * light) * in.by;
  let colour = select(given, mix(mix(dusk, fine, left), filled, into), is_bed);
  return vec4f(colour * shows + dusk * (1 - left) * (1 - shows), 1 - left * (1 - shows));
}

// The whole sample, each colour multiplied with how much of the pixel it covers.
@group(1) @binding(5) var whole: texture_2d<f32>;

// How bright a pixel looks, more or less: in even steps for the eye, and never more than 1.
fn bright_at(pixel: vec2i) -> f32 {
  let there = clamp(pixel, vec2i(0), vec2i(picture.size) - 1);
  return bright_of(textureLoad(whole, there, 0).rgb);
}

fn bright_of(light: vec3f) -> f32 {
  let sum = max(dot(light, vec3f(0.3, 0.6, 0.1)), 0.0);
  return sqrt(1.4 * sum / (1 + sum));
}

// Smooths the steps along an edge, and lays the sample over what is there. Where two sides differ, it reads along the line
// between them.
@fragment
fn laid_over(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  let pixel = vec2i(corner.xy);
  let here = textureLoad(whole, pixel, 0);
  // A dot is round already, and is no edge.
  let dots = textureLoad(glows, pixel, 0).rgb;
  if (max(dots.r, max(dots.g, dots.b)) > 0.004) { return here; }
  let own = bright_of(here.rgb);
  let right = bright_at(pixel + vec2i(1, 0));
  let left = bright_at(pixel - vec2i(1, 0));
  let below = bright_at(pixel + vec2i(0, 1));
  let above = bright_at(pixel - vec2i(0, 1));
  let corners = vec4f(bright_at(pixel + vec2i(1, 1)), bright_at(pixel + vec2i(-1, 1)), bright_at(pixel + vec2i(1, -1)), bright_at(pixel + vec2i(-1, -1)));
  let most = max(own, max(max(right, left), max(below, above)));
  let least = min(own, min(min(right, left), min(below, above)));
  if (most - least < max(0.03, 0.10 * most)) { return here; }
  let across = 2 * (right - left) + corners.x + corners.z - corners.y - corners.w;
  let down = 2 * (below - above) + corners.x + corners.y - corners.z - corners.w;
  let steep = max(length(vec2f(across, down)), 1e-4);
  let along = vec2f(-down, across) / steep;
  let near = whole_at(corner.xy + along * 0.55) + whole_at(corner.xy - along * 0.55);
  let far = whole_at(corner.xy + along * 1.5) + whole_at(corner.xy - along * 1.5);
  return near * 0.36 + far * 0.14;
}

fn whole_at(pixels: vec2f) -> vec4f {
  return textureSampleLevel(whole, between, read_at(pixels, 1, textureDimensions(whole)), 0);
}
