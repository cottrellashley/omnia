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
  // How far that ground has risen out of the picture from above, and how much what covers it counts by then, from 0 to 1.
  risen: f32,
  covered: f32,
  // How flat it is, as kit/shaders/pressed.wgsl reads it.
  pressed: vec3f,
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
@group(0) @binding(11) var<uniform> theme: Theme;
// The paint of ink and colour, and what its patterns are read from.
@group(0) @binding(12) var<uniform> paint: Paint;
@group(0) @binding(13) var round_again: sampler;
@group(0) @binding(14) var brick: texture_3d<f32>;
// The winter on the ground close by. What covers that ground has it already, and here it comes to all that stands on it.
@group(0) @binding(15) var<uniform> winter: Winter;
@group(0) @binding(16) var ranges: texture_3d<f32>;
@group(0) @binding(17) var cells: texture_3d<f32>;

// Whether anything stands on a ground in this picture. For a globe alone all the work for that falls away.
override IS_BUILT: bool;
// Whether any of this picture is in ink and colour. What a camera sees is spared all the work for that.
override IS_DRAWN: bool;

// Where no lamp reaches, the ground shows in a dim and cool light that comes from where the eye is. That is a convention, and
// no source gives it. A ball in space has a night that is all but black.
const NIGHT = vec3f(0.0065, 0.0095, 0.015);
// An eye that has nothing but a night before it gets used to the dark. So hills have a shape at night for whoever comes near,
// and the way down to a drawn ground, whose night is brighter, has no step in it. It begins where a ball has the first of
// these radii, in widths, and ends at the second. There the eye sees about ten times as much.
const NEARS = vec2f(0.7, 3.2);
// By the time that a lamp has risen so far, as a sine, nothing is left of the dim light. The two together only ever grow.
const DAWNS = 0.2;
// A parallel view has no place that the eye stands at. For the air it stands so many widths before what it looks at.
const STANDS = 1.2;

// The camera can see through a clear blue sky. Keep the old exposure in dust and smoke,
// while a body is still a point of light and when the eye is close to the ground.
fn blue_sky(body: Body) -> f32 {
  // Without a lamp there is no blue sky to light the dark side. What the eye
  // still makes out of the ground then has only its own colour in NIGHT.
  if body.lamps.y == 0 { return 0; }
  let clear = smoothstep(0.005, 0.07, body.air.scatters.b - body.air.scatters.r) *
    (1 - smoothstep(0.01, 0.1, body.air.haze + body.air.soot));
  return clear * smoothstep(0.045, 0.25, body.radius) * (1 - smoothstep(8, 30, body.radius));
}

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
  // What a camera sees there, and the same spot as a drawing.
  var sum = vec3f(0);
  var wash = vec3f(0);
  // How far the eye sees along this way, in widths.
  var far = 1e30;
  var cover = 0.0;
  if thing > 0 {
    let surface = unpacked(thing, textureLoad(rest, at, 0));
    far = -toward_at(textureLoad(depths, at, 0), eye);
    if thing < ON_GROUND { far -= stands_before(bodies[thing - 1], vec3f(place, 0) + far * way, way); }
    cover = surface.cover;
    // What the pixel holds, and past its edge what lies behind that. A chip builds the whole light of a spot anew for each
    // place that asks for it, so both are turns of one loop.
    var spot = Held(true, surface, place, far);
    var share = 1.0;
    for (var turn = 0u; turn < 2; turn += 1) {
      let given = given_by(spot.surface, spot.place, spot.far);
      sum += share * given.seen;
      wash += share * given.drawn;
      if turn == 1 || cover >= 1 { break; }
      spot = beyond(surface, pixel.xy, place, far);
      share = 1 - cover;
      if !spot.is_there { break; }
    }
  }
  // Close to the ground the picture is drawn and no longer seen through air.
  if eye.drawn < 1 {
    let ground_of = thing & (ON_GROUND - 1);
    for (var next = 1u; next <= with_air[0]; next += 1) {
      sum = behind_air(sum, with_air[next], ground_of, cover, place, way, far);
      if next == with_air[0] { break; }
    }
  }
  sum *= eye.used;
  // The last number is for the ink, which says there how an edge cuts the pixel.
  if !IS_DRAWN || eye.drawn <= 0 { return vec4f(sum, 0); }
  if eye.drawn >= 1 { return vec4f(wash, 0); }
  // One goes over into the other by the roots of their light, because a screen and an eye tell light by about its root. By
  // the light itself the brighter of the two would take the picture over at once.
  let root = mix(sqrt(sum), sqrt(wash), eye.drawn);
  return vec4f(root * root, 0);
}

// The light of one spot: as a camera sees it, and as a drawing has it.
struct Given {
  seen: vec3f,
  drawn: vec3f,
}

// A ball is held deeper than it lies where some of its ground lies under it. This is how much nearer the point is.
fn stands_before(body: Body, point: vec3f, way: vec3f) -> f32 {
  if body.under <= 0 { return 0; }
  return sunk(body.under, -dot(normalize(point - body.middle), way));
}

// The light that comes from what a pixel holds, as far as that covers it.
fn given_by(held: Surface, place: vec2f, far: f32) -> Given {
  let way = way_at(place, eye);
  let point = vec3f(place, 0) + far * way;
  var surface = held;
  if IS_BUILT && winter.ball > 0 && is_standing(held) && thing_under(held) == winter.ball {
    surface = with_snow_on_top(held, point);
  }
  var given = Given(vec3f(0), vec3f(0));
  if eye.drawn < 1 { given.seen = surface.cover * lit(surface, point, -normalize(way)); }
  if IS_DRAWN && eye.drawn > 0 { given.drawn = surface.cover * washed(surface, point); }
  return given;
}

// What stands on a ground in its winter. Snow lies on whatever faces the sky: on a roof and not on a wall, and on the upper
// side of a tree.
fn with_snow_on_top(held: Surface, point: vec3f) -> Surface {
  let up = normalize(point - winter.middle);
  let holds = smoothstep(HOLDS.x, HOLDS.y, dot(held.faces, up));
  if holds <= 0 { return held; }
  let much = MOST_HELD * holds * snow_lies(point, pixel_at(point.z, eye));
  if much <= 0 { return held; }
  var surface = held;
  surface.colour = mix(held.colour, max(held.colour, WHITE_SNOW), much);
  surface.gloss = held.gloss * (1 - much);
  return surface;
}
// Nothing holds any snow that faces the sky less than this, and from the second on it holds all of it. Both are sines.
const HOLDS = vec2f(0.45, 0.8);
// Some of its own colour always shows, or nobody would find a house in a white land, and no wood would be dark.
const MOST_HELD = 0.7;

// What a pixel holds, if it holds anything: at which place of the picture, and how far off.
struct Held {
  is_there: bool,
  surface: Surface,
  place: vec2f,
  far: f32,
}

// What lies behind a thing, past its edge. A pixel holds one thing, so on an edge the rest of the pixel shows what a pixel a
// little further out holds, if that lies further away. Without this a dark line runs round whatever stands before something
// bright.
fn beyond(surface: Surface, pixel: vec2f, place: vec2f, far: f32) -> Held {
  let body = bodies[surface.thing - 1];
  let up = up_from(vec3f(place, 0) + far * way_at(place, eye) - body.middle, body.pressed);
  let aside = (up.xy + eye.perspective * place * up.z) * vec2f(1, -1);
  // The least step that leaves the edge behind whichever way it goes, once it is cut to whole pixels.
  let next_to = pixel + 1.6 * aside / max(length(aside), 1e-30);
  let nothing = Held(false, surface, place, far);
  if any(next_to < vec2f(0)) || any(next_to >= eye.pixels) { return nothing; }
  let thing = textureLoad(things, vec2u(next_to), 0).r;
  let depth = textureLoad(depths, vec2u(next_to), 0);
  if thing == 0 || thing == surface.thing || depth > depth_of(-far, eye) { return nothing; }
  let other = unpacked(thing, textureLoad(rest, vec2u(next_to), 0));
  return Held(true, other, place_of(floor(next_to) + 0.5, eye), -toward_at(depth, eye));
}

// The same spot in ink and colour: a wash in the light of its hour, as the kit lays it on everything near the ground. Of
// several lamps the brightest gives the hour. What the ground gives by itself stands over the wash.
fn washed(surface: Surface, point: vec3f) -> vec3f {
  let stands = IS_BUILT && is_standing(surface);
  let body = bodies[thing_under(surface) - 1];
  let up = up_from(point - body.middle, body.pressed);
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
  // As the lamp goes down, its light fades from everything before the shadows grow without an end. Smoke in the air throws
  // it about, and under much of it noon is as dark as dusk.
  let clear = exp(-3.6 * body.air.soot);
  seen *= smoothstep(0.03, 0.08, rise) * clear;
  let hour = mix(min(rise, DUSK), rise, clear);
  let aside = way - rise * up;
  // Hills show best in a light that comes aslant, so for them the lamp stands no higher than half of the way up. What
  // stands on the ground has the light as it comes, because its shadows show the way.
  let comes = select(normalize(aside + min(rise, length(aside)) * up), way, stands);
  // Level ground is equally light at every hour of the day, as on a map, and a level roof with it.
  let falls = LEVEL * max(dot(surface.faces, comes), 0) / max(dot(up, comes), 0.2);
  if IS_BUILT && falls > 0 && seen > 0 {
    // The ground of a ball is as even as that here. How it is drawn leans more than it does. So do the ground close by until
    // its cover counts in full, and the roofs on it until they have risen, because they show the look of the ball till then.
    var even = up;
    if surface.thing >= ON_GROUND {
      let is_land = (surface.thing & LAND) != 0;
      if is_land { even = hill_under(surface); } else { even = surface.faces; }
      let own = select(body.risen, body.covered, is_land);
      if dot(even, up) > 0.7 { even = normalize(mix(up, even, own)); }
    }
    seen *= lamp_left(surface) * lamp_seen(point, even, pixel_at(point.z, eye), shade, lamps_picture, plain);
  }
  let level = dot(surface.faces, up);
  var wash = wash_of(surface.colour, stands, theme);
  // What shines on a thing is glass, and it says how much of the pixel is.
  if stands {
    let toward = dot(surface.faces, aside) / max(length(aside), 0.001);
    wash = mix(wash, pane_wash(toward, theme), 0.74 * surface.gloss);
  }
  // Windows and lamps are lit as it grows dark. What the ground of a body gives by itself is not a lamp.
  var gives = surface.gives;
  if IS_BUILT && surface.thing >= ON_GROUND {
    gives *= theme.lamps.rgb * lamps_lit(hour, theme) * lamps_look(body.radius);
  }
  let lit = in_light(wash, falls, seen, sky_seen(surface), level, hour, glow, theme);
  let grain = grain_of(point);
  if stands { return grain * lit + gives; }
  var laid = lit;
  // The ground tells of the ink that lies on it, such as that of a shore. Open water that covers it has none, and tells how
  // much of its own waves shows through the strokes of the wind.
  var ink = surface.spot.y;
  var strokes = wet_in(surface.gloss);
  if strokes >= 1 && (surface.thing & LAND) != 0 {
    strokes = 1 - ink;
    ink = 0;
  }
  if strokes > 0 {
    let water = water_wash(strokes_of(point), near_shore_in(surface.gloss), seen, hour, theme);
    laid = mix(lit, water, strokes);
  }
  return mix(grain * laid + gives, ink_at(hour, theme), ink * theme.ink.a);
}
const LEVEL = 0.52;
// How high the lamp stands at dusk, as a sine.
const DUSK = -0.1;

// How much of the light of a lamp comes to a shade from all the walls and streets round it.
const AROUND = vec3f(0.26, 0.22, 0.18);

// The light that a spot of a thing gives toward the eye.
fn lit(surface: Surface, point: vec3f, toward: vec3f) -> vec3f {
  let body = bodies[thing_under(surface) - 1];
  let from_middle = point - body.middle;
  let up = up_from(from_middle, body.pressed);
  // The outermost pixels look past the ground, and a shadow comes to the place that they pass before it comes to the ground.
  let out = from_middle * (body.radius / length(unpressed(from_middle, body.pressed)));
  let ground = body.middle + out;
  let pixel = pixel_at(point.z, eye);
  let stands = IS_BUILT && surface.thing >= ON_GROUND;
  var open = 1.0;
  if stands { open = sky_seen(surface); }
  var sum = vec3f(0);
  var night = 1.0;
  var day = 0.0;
  let sky = blue_sky(body);
  let water = sky * wet_in(surface.gloss);
  for (var next = 0u; next < body.lamps.y; next += 1) {
    let lamp = lamps[body.lamps.x + next];
    let way = normalize(lamp.way - out);
    let rise = dot(up, way);
    if next == 0 { day = by_day(rise); }
    var reaches = left_of_shadows(body, next, ground, lamp) * lamp.gives;
    if body.air.high > 0 {
      sum += surface.colour * sky_over(body.air, rise) * reaches * open;
      reaches *= left_of_lamp(body.air, 1, rise);
      // Walls and streets throw light at each other. So a shade between them is never only as blue as the sky.
      if stands { sum += surface.colour * reaches * AROUND * max(rise, 0) * open; }
    }
    // What stands on the ground may stand in the way of the brightest lamp, and so may its own shapes.
    if stands && next == 0 {
      reaches *= lamp_left(surface) * lamp_seen(point, surface.faces, pixel, shade, lamps_picture, plain);
    }
    // A lamp has a size, so it does not go down all at once. Where there is air, clouds and hills stand in each other's
    // light long before that.
    let size = lamp.radius / length(lamp.way);
    let is_up = mix(saturate(0.5 + rise / max(2 * size, 0.01)), smoothstep(-0.02, 0.16, rise), gathered(body.air));
    // It takes the angle of the ground that one pixel sees.
    let back = thrown_back(surface, way, toward, pixel / body.radius);
    // Keep the bright heart of a reflection silver. Its edges take the colour of
    // the water under a blue sky.
    let sea = water * (1 - smoothstep(0.04, 0.26, back.r));
    sum += reaches * is_up * back * mix(vec3f(1), vec3f(0.38, 0.92, 1.23), sea);
    // The dim light goes as that of the lamp comes, and not as the lamp comes up. A lamp that stands low gives almost nothing
    // yet, so a dark line would run all along between day and night.
    night -= is_up * smoothstep(0, DAWNS, rise) * max(max(reaches.r, reaches.g), reaches.b);
    if next + 1 == body.lamps.y { break; }
  }
  // Windows and street lamps are lit as it grows dark.
  var burns = 1.0;
  if stands { burns = (1 - day) * lamps_look(body.radius); }
  sum += surface.gives * burns;
  let seen = max(dot(surface.faces, toward), 0);
  let used = pow(clamp(body.radius, NEARS.x, NEARS.y) / NEARS.x, 1.5);
  let dim = surface.colour * used * NIGHT * (0.25 + 0.75 * seen * seen);
  // The same convention as NIGHT, for a globe in clear air. On the dark side the eye can still
  // make out a coast against the water. Only the lamps mark settlements.
  // Open water is already blue. Keep its night exposure below the diffuse glow of land.
  let tint = vec3f(0.7, 0.85, 1.45 - 0.45 * water);
  let reflected = mix(dim, dim * tint + vec3f(0.0012, 0.0045, 0.012) * (1 - 0.85 * water), sky);
  return sum + reflected * saturate(night);
}

// How much light the sky over a spot gives, for a lamp that stands so high. Before it comes up, the air is lit already.
fn sky_over(air: Air, rise: f32) -> vec3f {
  let gives = 0.02 * gathered(air) + 0.5 * (1 - exp(-3.5 * air.scatters));
  return gives * exp(-air.soot * BROWN) * smoothstep(-0.12, 0.5, rise);
}

// Air that only just gathers round a body does next to nothing yet. This says how far it has come, from 0 to 1.
fn gathered(air: Air) -> f32 {
  return saturate(air.scatters.g / 0.02);
}

// How much of the light that comes one way is thrown back another: evenly from what is rough, and as a shine from what
// is smooth.
fn thrown_back(surface: Surface, way: vec3f, toward: vec3f, pixel: f32) -> vec3f {
  let faces = surface.faces;
  let falls = dot(faces, way);
  if falls <= 0 { return vec3f(0); }
  let even = surface.colour * falls;
  if surface.gloss <= 0 { return even; }
  // A smooth surface is taken as many small mirrors that lean each their own way, as waves do. This says how much. On a
  // small ball the ground itself turns within a pixel, and its mirrors with it.
  let sees = max(dot(faces, toward), 0.001);
  let dull = (1 - surface.gloss) * (1 - surface.gloss);
  let leans = max(dull * select(WAVES, PANES, is_standing(surface)), 0.0004) + pixel * pixel / (6 * max(sees, 0.1));
  let half = normalize(way + toward);
  let square = max(dot(faces, half), 0.001);
  // Most of them lean a little, and some a good deal. So a shine has a bright heart, and goes over softly into the sea.
  let steep = 1 / (square * square) - 1;
  let turned = (0.7 * exp(-steep / leans) + 0.3 / 5 * exp(-steep / (5 * leans))) / (leans * pow(square, 4));
  // Two hundredths come back from water that is seen from straight above, and nearly all from water seen along its face.
  let mirror = 0.02 + 0.98 * pow(1 - max(dot(half, toward), 0), 5);
  // What is only just smooth shines a little. Else the shine would go out at once as ice turns to rock, or as land comes out.
  let begins = min(1, surface.gloss / 0.1);
  let shine = begins * 0.5 * mirror * turned * not_hidden(falls, leans) * not_hidden(sees, leans) / (4 * sees);
  // A mirror for the lamp would burn a white hole into the picture. So it comes near to a limit, as on a film.
  return even + shine / (1 + 1.1 * shine);
}
// How far those mirrors lean, against how dull the surface is. Waves lean much further than glass is bent. At the smoothness
// of the sea this is what was measured on real waves in a light wind.
const WAVES = 1.8;
const PANES = 0.4;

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
  let step = length(way);
  let onward = way / step;
  // All lengths are in radii of the body. Those along the way are counted from where it comes closest to the middle.
  let beside = vec3f(place - body.middle.xy - body.middle.z * way.xy, 0) / body.radius;
  let closest = beside - dot(beside, onward) * onward;
  let apart = length(closest);
  let pixel = pixel_at(body.middle.z, eye) / body.radius;
  let top = top_of(body.air);
  if apart - 0.5 * pixel >= top { return sum; }
  let clear = blue_sky(body);
  // Attenuate the veil over the centre of a clear globe. Toward the horizon the path
  // through that blue air grows longer and the scattered light takes over.
  let rim = smoothstep(0.65, 1, apart);
  let blue = mix(vec3f(1), mix(vec3f(0.30, 0.64, 0.89), vec3f(0.46, 1.30, 1.95), rim), clear);
  let aside = closest / max(apart, 1e-9);
  let picture = body.middle.z * step / body.radius + dot(beside, onward);
  let stands = picture - (comes_out(body) + STANDS) * step / body.radius;
  let ends = picture + far * step / body.radius;

  // Seen from afar the air is a bright thread along the edge of the body, far thinner than a pixel. A pixel with one way
  // through it would hit that thread or miss it, and the light of a small body would leap while it grows. So the pixels
  // there have several ways, which stand the closer together the nearer they come to the edge.
  let is_edge = pixel > 0.2 * body.air.high && apart > 1 - 3 * pixel;
  let ways = select(1u, WAYS, is_edge);
  // The part of the pixel before the ground of the body, and the part past its edge, by how far they lie from the edge.
  let inside = max(vec2f(1 - apart) + vec2f(-0.5, 0.5) * pixel, vec2f(0));
  let past = clamp(vec2f(apart - 1) + vec2f(-0.5, 0.5) * pixel, vec2f(0), vec2f(top - 1));
  let is_ground = thing == which + 1;
  var open = select(0.0, 1.0, apart + 0.5 * pixel > 1 && ends > max(stands, -top));
  if is_ground { open *= 1 - cover; }
  if is_edge && open > 0 { open = (past.y - past.x) / pixel; }

  var result = sum;
  var left = vec3f(1);
  for (var next = 0u; next < body.lamps.y; next += 1) {
    let lamp = lamps[body.lamps.x + next];
    let to_lamp = normalize(lamp.way);
    if is_ground {
      var comes = vec4f(0);
      var goes_on = vec3f(0);
      for (var at = 0u; at < ways; at += 1) {
        let near = select(vec2f(1 - apart, 1), one_way(inside, body.air.high, at), is_edge);
        let from_middle = clamp(1 - near.x, 0, 1);
        let half = sqrt(1 - from_middle * from_middle);
        // Close by, the picture says where the ground lies, with all its hills. On a ball that is small in the picture
        // that is not exact enough beside air so thin.
        let ground = select(ends, -half, is_edge || body.radius < 1);
        let enters = max(-sqrt(top * top - from_middle * from_middle), stands);
        // Nearly all of the air on a way to the ground lies close to its end. Seen from above it gets thicker so evenly
        // that 5 steps show what 500 would. Along the ground it takes more of them, and through smoke everywhere.
        let is_aslant = half < 0.35 || body.air.soot > 0;
        let many = select(5u, 10u, is_aslant);
        let bent = select(2.5, 2.0, is_aslant);
        let one = through_air(body.air, from_middle * aside, onward, enters, max(ground, enters), to_lamp, many, bent);
        comes += near.y * vec4f(one.comes, 1);
        goes_on += near.y * one.left;
        if at + 1 == ways { break; }
      }
      left = goes_on / comes.w;
      let ground = min(apart, 1) * aside + max(ends, stands) * onward;
      let reaches = left_of_shadows(body, next, body.middle + body.radius * ground, lamp);
      result += cover * reaches * comes.rgb / comes.w * lamp.gives * blue;
    }
    if open > 0 {
      var comes = vec4f(0);
      for (var at = 0u; at < ways; at += 1) {
        let near = select(vec2f(apart - 1, 1), one_way(past, body.air.high, at), is_edge);
        let from_middle = max(1 + near.x, 1);
        let half = sqrt(max(top * top - from_middle * from_middle, 0));
        let one = through_air(body.air, from_middle * aside, onward, max(-half, stands), half, to_lamp, 12, 1);
        comes += near.y * vec4f(one.comes, 1);
        if at + 1 == ways { break; }
      }
      let reaches = left_of_shadows(body, next, body.middle + body.radius * max(apart, 1) * aside, lamp);
      result += open * reaches * comes.rgb / comes.w * lamp.gives * blue;
    }
    if next + 1 == body.lamps.y { break; }
  }
  return result - sum + sum * left;
}

// How far the ground of a body comes out of the plane of the picture toward the eye, as far as the picture shows it. A ball
// whose ground is seen aslant from close by comes out much further past the edge of the picture, and nobody stands so far
// off.
fn comes_out(body: Body) -> f32 {
  let aside = max(length(body.middle.xy) - length(eye.reach), 0);
  return max(body.middle.z + sqrt(max(body.radius * body.radius - aside * aside, 0)), 0);
}

// So many ways through each side of an edge give its light to within 3% of what 1,000 of them would give.
const WAYS = 3u;

// One of the ways through a part of a pixel, which reaches from one distance from the edge of a body to another: how far
// from the edge it lies, and how much it counts beside the others. What is there is about as thin as the air is high.
fn one_way(part: vec2f, high: f32, at: u32) -> vec2f {
  let ends = log(1 + part / high);
  let grows = exp(mix(ends.x, ends.y, (f32(at) + 0.5) / f32(WAYS)));
  return vec2f(high * (grows - 1), grows);
}
