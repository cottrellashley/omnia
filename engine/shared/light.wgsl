// Works out the light that comes to the eye, from the picture that the stages have filled. It is the same for them all.
// White ground that a lamp stands straight over gives a light of 1.

// A thing in the picture, as light falls on it.
struct Body {
  // Its middle, counted from the middle of the picture, and its radius.
  middle: vec3f,
  radius: f32,
  air: Air,
  // Its lamps and the shadows on it: the first in the list, and how many.
  lamps: vec2u,
  shadows: vec2u,
  // How far under it the lowest of the ground lies that is drawn by itself.
  under: f32,
  // How far that ground has risen out of the picture from above, from 0 to 1.
  risen: f32,
}

struct Lamp {
  // The way to it from the middle of the body.
  way: vec3f,
  radius: f32,
  // The light that it gives there, for red, green and blue.
  gives: vec3f,
}

// What stands between a lamp and a body.
struct Shadow {
  middle: vec3f,
  radius: f32,
  // Which lamp of the body it stands before, and how strong the shadow is.
  lamp: u32,
  strength: f32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
// One for each thing of the plan, in its order.
@group(0) @binding(1) var<storage, read> bodies: array<Body>;
@group(0) @binding(2) var<storage, read> lamps: array<Lamp>;
@group(0) @binding(3) var<storage, read> shadows: array<Shadow>;
// The bodies that have air, by their places in the list of bodies: first how many, and then each.
@group(0) @binding(4) var<storage, read> with_air: array<u32>;
@group(0) @binding(5) var things: texture_2d<u32>;
@group(0) @binding(6) var rest: texture_2d<u32>;
@group(0) @binding(7) var depths: texture_depth_2d;
// The ground as its brightest lamp sees it, with all that throws a shadow there.
@group(0) @binding(8) var<uniform> shade: Shade;
@group(0) @binding(9) var lamps_picture: texture_depth_2d;
@group(0) @binding(10) var plain: sampler;

// Whether anything stands on a ground in this picture. For a globe alone all the work for that falls away.
override IS_BUILT: bool;

// Where no lamp reaches, the ground shows in a dim and cool light that comes from where the eye is, so hills still have a
// shape at night. That is a convention, and no source gives it.
const NIGHT = vec3f(0.024, 0.033, 0.05);
// A parallel view has no place that the eye stands at. For the air it stands so many widths before what it looks at.
const STANDS = 1.2;

@vertex
fn whole(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, 0, 1);
}

@fragment
fn light(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let at = vec2u(pixel.xy);
  let thing = textureLoad(things, at, 0).r;
  let place = place_of(pixel.xy, eye);
  let way = way_at(place, eye);
  var sum = vec3f(0);
  // How far the eye sees along this way, in widths.
  var far = 1e30;
  var cover = 0.0;
  if thing > 0 {
    let surface = unpacked(thing, textureLoad(rest, at, 0));
    far = -toward_at(textureLoad(depths, at, 0), eye);
    if thing < ON_GROUND { far -= stands_before(bodies[thing - 1], vec3f(place, 0) + far * way, way); }
    cover = surface.cover;
    sum = given_by(surface, place, far);
    if cover < 1 { sum += (1 - cover) * beyond(surface, pixel.xy, place, far); }
  }
  // Close to the ground the picture is drawn and no longer seen through air.
  if eye.drawn < 1 {
    let ground_of = thing & (ON_GROUND - 1);
    for (var next = 1u; next <= with_air[0]; next += 1) {
      sum = mix(behind_air(sum, with_air[next], ground_of, cover, place, way, far), sum, eye.drawn);
    }
  }
  // The last number is for the ink, which says there how an edge cuts the pixel.
  return vec4f(sum, 0);
}

// A ball is held deeper than it lies where some of its ground lies under it. This is how much nearer the point is.
fn stands_before(body: Body, point: vec3f, way: vec3f) -> f32 {
  if body.under <= 0 { return 0; }
  return sunk(body.under, -dot(normalize(point - body.middle), way));
}

// The light that comes from what a pixel holds, as far as that covers it.
fn given_by(surface: Surface, place: vec2f, far: f32) -> vec3f {
  let way = way_at(place, eye);
  let point = vec3f(place, 0) + far * way;
  var sum = vec3f(0);
  if eye.drawn < 1 { sum = (1 - eye.drawn) * lit(surface, point, -normalize(way)); }
  if eye.drawn > 0 { sum += eye.drawn * washed(surface, point); }
  return surface.cover * sum;
}

// The light of what lies behind a thing, past its edge. A pixel holds one thing, so on an edge the rest of the pixel shows
// what a pixel a little further out holds, if that lies further away. Without this a dark line runs round whatever stands
// before something bright.
fn beyond(surface: Surface, pixel: vec2f, place: vec2f, far: f32) -> vec3f {
  let up = vec3f(place, 0) + far * way_at(place, eye) - bodies[surface.thing - 1].middle;
  let aside = (up.xy + eye.perspective * place * up.z) * vec2f(1, -1);
  // The least step that leaves the edge behind whichever way it goes, once it is cut to whole pixels.
  let next_to = pixel + 1.6 * aside / max(length(aside), 1e-30);
  if any(next_to < vec2f(0)) || any(next_to >= eye.pixels) { return vec3f(0); }
  let thing = textureLoad(things, vec2u(next_to), 0).r;
  let depth = textureLoad(depths, vec2u(next_to), 0);
  if thing == 0 || thing == surface.thing || depth > depth_of(-far, eye) { return vec3f(0); }
  let other = unpacked(thing, textureLoad(rest, vec2u(next_to), 0));
  return given_by(other, place_of(floor(next_to) + 0.5, eye), -toward_at(depth, eye));
}

// The same spot in ink and colour: a wash in the light of its hour, as the kit lays it on everything near the ground. Of
// several lamps the brightest gives the hour. What the ground gives by itself stands over the wash.
fn washed(surface: Surface, point: vec3f) -> vec3f {
  let stands = IS_BUILT && is_standing(surface);
  let body = bodies[thing_under(surface) - 1];
  let up = normalize(point - body.middle);
  var way = -up;
  var glow = vec3f(1);
  var seen = 0.0;
  if body.lamps.y > 0 {
    let lamp = lamps[body.lamps.x];
    way = normalize(lamp.way - up * body.radius);
    glow = lamp.gives;
    if body.air.high > 0 { glow *= left_of_lamp(body.air, 1, max(dot(up, way), 0)); }
    glow /= max(max(glow.r, glow.g), max(glow.b, 0.0001));
    seen = left_of_shadows(body, 0, point, lamp);
  }
  let rise = dot(up, way);
  // As the lamp goes down, its light fades from everything before the shadows grow without an end.
  seen *= smoothstep(0.03, 0.08, rise);
  let aside = way - rise * up;
  // Hills show best in a light that comes aslant, so for them the lamp stands no higher than half of the way up. What
  // stands on the ground has the light as it comes, because its shadows show the way.
  let comes = select(normalize(aside + min(rise, length(aside)) * up), way, stands);
  // Level ground is equally light at every hour of the day, as on a map, and a level roof with it.
  let falls = LEVEL * max(dot(surface.faces, comes), 0) / max(dot(up, comes), 0.2);
  if IS_BUILT && falls > 0 && seen > 0 {
    // The ground of a ball is as even as that here. How it is drawn leans more than it does. So do the ground close by and
    // the roofs on it until they have risen all the way, because they show the look of the ball till then.
    var even = up;
    if surface.thing >= ON_GROUND {
      even = surface.faces;
      if dot(even, up) > 0.7 { even = normalize(mix(up, even, body.risen)); }
    }
    seen *= lamp_left(surface) * lamp_seen(point, even, pixel_at(point.z, eye), shade, lamps_picture, plain);
  }
  let level = dot(surface.faces, up);
  var wash = wash_of(surface.colour);
  if stands {
    // What shines there is glass, and it says how much of the pixel is.
    let toward = dot(surface.faces, aside) / max(length(aside), 0.001);
    wash = mix(wash, pane_wash(toward), 0.74 * surface.gloss);
    // Windows and lamps are lit as it grows dark.
    let lit = in_light(wash, falls, seen, sky_seen(surface), level, rise, glow);
    return lit + surface.gives * (1 - by_day(rise));
  }
  let land = in_light(wash, falls, seen, 1, level, rise, glow);
  // Water is what shines. How smooth it is there says how light its wash is, so its look can lay strokes on it.
  let tone = saturate((0.9 - surface.gloss) / 0.35);
  let shaded = mix(IN_SHADE, vec3f(1), seen);
  let water = mix(DEEP_WATER, LIGHT_WATER, tone) * mix(NIGHT_WASH, shaded, by_day(rise));
  return mix(land, water, smoothstep(0.45, 0.55, surface.gloss)) + surface.gives;
}
// What a shadow leaves of the wash of water.
const IN_SHADE = vec3f(0.62, 0.68, 0.84);
const LEVEL = 0.52;

// How much of the light of a lamp comes to a shade from all the walls and streets round it.
const AROUND = vec3f(0.26, 0.22, 0.18);

// The light that a spot of a thing gives toward the eye.
fn lit(surface: Surface, point: vec3f, toward: vec3f) -> vec3f {
  let body = bodies[thing_under(surface) - 1];
  let up = normalize(point - body.middle);
  let stands = IS_BUILT && surface.thing >= ON_GROUND;
  var open = 1.0;
  if stands { open = sky_seen(surface); }
  var sum = surface.gives;
  var night = 1.0;
  for (var next = 0u; next < body.lamps.y; next += 1) {
    let lamp = lamps[body.lamps.x + next];
    let way = normalize(lamp.way - up * body.radius);
    let rise = dot(up, way);
    var reaches = left_of_shadows(body, next, point, lamp) * lamp.gives;
    if body.air.high > 0 {
      // Before the lamp comes up, the air over the ground is lit already.
      let sky = (0.02 + 0.5 * (1 - exp(-3.5 * body.air.scatters))) * smoothstep(-0.12, 0.5, rise) * reaches;
      sum += surface.colour * sky * open;
      reaches *= left_of_lamp(body.air, 1, rise);
      // Walls and streets throw light at each other. So a shade between them is never only as blue as the sky.
      if stands { sum += surface.colour * reaches * AROUND * max(rise, 0) * open; }
    }
    // What stands on the ground may stand in the way of the brightest lamp, and so may its own shapes.
    if stands && next == 0 {
      let pixel = pixel_at(point.z, eye);
      reaches *= lamp_left(surface) * lamp_seen(point, surface.faces, pixel, shade, lamps_picture, plain);
    }
    // A lamp has a size, so it does not go down all at once.
    let size = lamp.radius / length(lamp.way);
    let is_up = saturate(0.5 + rise / max(2 * size, 0.01));
    sum += reaches * is_up * thrown_back(surface, way, toward);
    night -= is_up * max(max(reaches.r, reaches.g), reaches.b);
  }
  let seen = max(dot(surface.faces, toward), 0);
  return sum + surface.colour * NIGHT * (0.25 + 0.75 * seen * seen) * saturate(night);
}

// How much of the light that comes one way is thrown back another: evenly from what is rough, and as a shine from what
// is smooth.
fn thrown_back(surface: Surface, way: vec3f, toward: vec3f) -> vec3f {
  let faces = surface.faces;
  let falls = dot(faces, way);
  if falls <= 0 { return vec3f(0); }
  let even = surface.colour * falls;
  if surface.gloss <= 0 { return even; }
  // A smooth surface is taken as many small mirrors that lean each their own way, as waves do. This says how much.
  let leans = max((1 - surface.gloss) * (1 - surface.gloss) * 1.6, 0.0004);
  let sees = max(dot(faces, toward), 0.001);
  let half = normalize(way + toward);
  let square = max(dot(faces, half), 0.001);
  // Most of them lean a little, and some a good deal. So a shine has a bright heart, and a wide and faint ring round it.
  let steep = 1 / (square * square) - 1;
  let turned = (0.72 * exp(-steep / leans) + 0.28 / 6 * exp(-steep / (6 * leans))) / (leans * pow(square, 4));
  // Two hundredths come back from water that is seen from straight above, and nearly all from water seen along its face.
  let mirror = 0.02 + 0.98 * pow(1 - max(dot(half, toward), 0), 5);
  let shine = mirror * turned * not_hidden(falls, leans) * not_hidden(sees, leans) / (4 * sees);
  // A mirror for the lamp would burn a white hole into the picture. So it comes near to a limit, as on a film.
  return even + shine / (1 + 0.5 * shine);
}

// How much of the small mirrors the others do not hide, on the way to a lamp or to the eye.
fn not_hidden(rise: f32, leans: f32) -> f32 {
  let clear = rise / sqrt(leans * max(1 - rise * rise, 0.000001));
  if clear >= 1.6 { return 1; }
  return (3.535 * clear + 2.181 * clear * clear) / (1 + 2.276 * clear + 2.577 * clear * clear);
}

// How much of a lamp is still to be seen from a point, past everything that stands before it.
fn left_of_shadows(body: Body, which: u32, point: vec3f, lamp: Lamp) -> f32 {
  var left = 1.0;
  for (var next = 0u; next < body.shadows.y; next += 1) {
    let shadow = shadows[body.shadows.x + next];
    if shadow.lamp != which { continue; }
    let to_lamp = lamp.way + body.middle - point;
    let to_body = shadow.middle - point;
    let far_lamp = length(to_lamp);
    let far_body = length(to_body);
    if far_body >= far_lamp || dot(to_lamp, to_body) <= 0 { continue; }
    // Two discs in the sky, by their angles, and how far apart they stand there.
    let of_lamp = lamp.radius / far_lamp;
    let of_body = shadow.radius / far_body;
    let apart = length(cross(to_lamp, to_body)) / (far_lamp * far_body);
    let over = saturate((of_lamp + of_body - apart) / (2 * min(of_lamp, of_body)));
    let whole = min(1, (of_body * of_body) / (of_lamp * of_lamp));
    left *= 1 - shadow.strength * whole * over * over * (3 - 2 * over);
  }
  return left;
}

// Lays the air of a body over the light that has come so far.
fn behind_air(sum: vec3f, which: u32, thing: u32, cover: f32, place: vec2f, way: vec3f, far: f32) -> vec3f {
  let body = bodies[which];
  let start = (vec3f(place, 0) - body.middle) / body.radius;
  let step = length(way);
  let onward = way / step;
  let top = top_of(body.air);
  let middle = -dot(start, onward);
  let inside = middle * middle - dot(start, start) + top * top;
  if inside <= 0 { return sum; }
  let stands = -(max(body.middle.z + body.radius, 0) + STANDS);
  let enters = max(middle - sqrt(inside), stands * step / body.radius);
  let leaves = middle + sqrt(inside);
  let ends = max(far * step / body.radius, enters);
  // The pixels on the edge of the body see its ground, and past it as well.
  let is_ground = thing == which + 1;
  let open = select(select(1.0, 0.0, ends <= enters), 1 - cover, is_ground);
  // Nearly all of the air on a way to the ground lies close to its end. Seen from above it gets thicker so evenly that 5
  // steps show what 500 would. Along the ground it takes more of them.
  let ground = start + ends * onward;
  let is_aslant = dot(ground, onward) > -0.35;
  // The air past the edge is thickest where the way comes closest to the body.
  let closest = start + max(middle, enters) * onward;

  var result = sum;
  var left = vec3f(1);
  for (var next = 0u; next < body.lamps.y; next += 1) {
    let lamp = lamps[body.lamps.x + next];
    let to_lamp = normalize(lamp.way);
    if is_ground {
      let many = select(5u, 10u, is_aslant);
      let bent = select(2.5, 2.0, is_aslant);
      let one = through_air(body.air, start, onward, enters, ends, to_lamp, many, bent);
      let reaches = left_of_shadows(body, next, body.middle + body.radius * ground, lamp);
      left = one.left;
      result += cover * reaches * one.comes * lamp.gives;
    }
    if open > 0 {
      let one = through_air(body.air, start, onward, enters, leaves, to_lamp, 12, 1);
      let reaches = left_of_shadows(body, next, body.middle + body.radius * closest, lamp);
      result += open * reaches * one.comes * lamp.gives;
    }
  }
  return result - sum + sum * left;
}
