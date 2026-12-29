// Clouds over a body with clear air, as they are seen from space. No source says where they lay at an hour. So they are
// the weather of one real day, on a map that `sky.ts` tells of, laid over the body turned some other way each time.
//
// A shader that uses them binds that map as `sky_map`, and `round_again`, a sampler, as well as what the noise needs.

// What lies in the sky over a body. Two weathers are there at once, and the one goes as the other comes.
struct Sky {
  // How far each is turned eastward round the axis. One that is less than 0 lies the other way up as well, so what stood
  // over the north stands over the south.
  turned: vec2f,
  // How many days ago each was as it is on the map. Since then the winds have carried its parts apart.
  days: vec2f,
  // How much of each is there, from 0 to 1. The thin clouds are the first to go, and the last to come.
  strength: vec2f,
  // How much of the sky shows no weather at all, but the mean of very many. So it is when days go by like moments.
  mean: f32,
  // How cloudy it is, from 0 to 1.
  share: f32,
}

// How many pixels of the map lie side by side on one of its six sides, and how large one is, in radii of the body.
const SKY_PIXELS = 1024.0;
const SKY_PIXEL = 1.7 / SKY_PIXELS;

struct Weather {
  top: vec4f,
  shade: f32,
}

// It takes 1 to 3 readings for each weather, and one more under a cloud in daylight.
// The lamp is zero without a dated picture. The shadow fades in with that picture,
// and out as the weather goes over to its mean.
fn clouds(spot: Spot, sky: Sky, lamp: vec3f) -> Skin {
  // Along the equator the winds blow toward the west, and in the middle latitudes toward the east. In radians a day.
  let far = spot.north * spot.north;
  let wind = -0.07 + far * (0.85 - 0.65 * far);
  let rise = dot(spot.at, lamp);
  let sun = smoothstep(0.02, 0.22, rise) * dot(lamp, lamp) * (1 - sky.mean);
  let toward = lamp * (0.002 / max(rise, 0.14));
  var sum = Weather();
  // The two stand here one by one, and not in a list, because some chips give every pixel a list of its own.
  if sky.strength.x > 0 { sum = weather(spot, sky.turned.x, wind * sky.days.x, sky.strength.x, toward, sun); }
  if sky.strength.y > 0 {
    let other = weather(spot, sky.turned.y, wind * sky.days.y, sky.strength.y, toward, sun);
    sum.top += (1 - sum.top.w) * other.top;
    sum.shade += (1 - sum.shade) * other.shade;
  }
  if sky.mean > 0 {
    // A thin veil, a little thicker along the equator and toward the poles.
    let often = 0.015 + 0.03 * exp(-far / 0.015) + 0.07 * far * far;
    sum.top = mix(sum.top, vec4f(0, 0, 0, often), sky.mean);
  }
  // Clear gaps in the clouds let through the colour of the ground. Where the cloud is
  // between it and the lamp some of that light is lost. Keep the tops in full light.
  // Preserve average cloud cover on a small unresolved disc and where
  // there is no incident lamp. Otherwise contrast aliases into bright points.
  let resolved = saturate(dot(lamp,lamp)) * (1 - smoothstep(0.004,0.02,spot.pixel));
  let white = sum.top.w * mix(1, mix(0.52, 1, smoothstep(0.05, 0.65, sum.top.w)),resolved);
  let cover = white + (1 - white) * 0.62 * sun * sum.shade;
  let top = white / max(cover, 1e-6);
  // Clear both the cloud and the shadow on approach. The last trace of haze can
  // otherwise change the colour of a dark lake even when its water stays the same.
  let visible = sky.share * mix(1,sqrt(sky.share),resolved);
  let tint = mix(vec3f(0.84, 0.85, 0.86),vec3f(0.94, 0.96, 1),resolved);
  return Skin(tint * top, 0, sum.top.xyz * top, visible * cover, vec3f(0), 0);
}

fn turned_sky(at: vec3f, along: vec3f) -> vec3f {
  return vec3f(along.x * at.x + along.y * at.y, along.x * at.y - along.y * at.x, along.z * at.z);
}

// How the tops of the clouds of one weather lean along the axes of the body, and how much they hide.
fn weather(spot: Spot, turned: f32, blown: f32, strength: f32, toward: vec3f, sun: f32) -> Weather {
  // The weather lies turned over the body, so the body lies turned the other way under the map.
  let turn = abs(turned) + blown;
  let along = vec3f(cos(turn), sin(turn), select(1.0, -1.0, turned < 0));
  let at = turned_sky(spot.at, along);
  let copy = log2(max(spot.pixel, 1e-9) / SKY_PIXEL);
  var thick = textureSampleLevel(sky_map, round_again, at, max(copy, 0)).r;
  var leans = vec3f(0);
  if copy < 1 && thick > 0 {
    // Finer than the map the clouds break up into heaps, about 30 km across on a body as large as ours, and smaller ones.
    let near = saturate(1 - copy);
    let heaps = hills_on_hills(190 * at, 190 * spot.pixel, 2, 0.5);
    thick = saturate(thick + near * (0.55 * heaps.w) * sqrt(thick) * (1 - 0.6 * thick));
    leans = near * (rises(at) + 0.22 * thick * heaps.xyz * HIGH * 190);
  }
  // What goes, goes from its thin edges inward.
  let worn = 1.5 * (1 - strength);
  thick *= smoothstep(worn - 0.5, worn, thick);
  var shade = 0.0;
  if sun > 0 {
    let to_lamp = turned_sky(spot.at + toward, along);
    let over = textureSampleLevel(sky_map, round_again, to_lamp, max(copy, 0)).r;
    shade = over * smoothstep(worn - 0.5, worn, over);
  }
  let back = turned_sky(leans, along * vec3f(1, -1, 1));
  return Weather(vec4f(back * thick, 0.97 * thick), shade);
}

// How high the thickest clouds reach, in radii of the body, and twice as much, so that their shapes show from afar.
const HIGH = 0.004;

// How fast the tops of the clouds rise along the three axes of the map, out of the four pixels round a place.
fn rises(at: vec3f) -> vec3f {
  // The side of the cube, and the ways to the right and down on it, as a chip counts them.
  let far = abs(at);
  let end = select(vec3f(-1), vec3f(1), at > vec3f(0));
  var out = vec3f(0, 0, end.z);
  var right = vec3f(end.z, 0, 0);
  var down = vec3f(0, -1, 0);
  if far.x >= far.y && far.x >= far.z {
    out = vec3f(end.x, 0, 0);
    right = vec3f(0, 0, -end.x);
  } else if far.y >= far.z {
    out = vec3f(0, end.y, 0);
    right = vec3f(1, 0, 0);
    down = vec3f(0, 0, end.y);
  }
  let place = vec2f(dot(at, right), dot(at, down)) / dot(at, out);
  // It asks for the corner where the four meet, so every chip gives the same four.
  let corner = 2 * round((0.5 * place + 0.5) * SKY_PIXELS) / SKY_PIXELS - 1;
  let four = textureGather(0, sky_map, round_again, out + corner.x * right + corner.y * down);
  let grows = 0.25 * SKY_PIXELS * vec2f(four.y + four.z - four.x - four.w, four.x + four.y - four.z - four.w);
  return HIGH * dot(at, out) * (grows.x * (right - place.x * out) + grows.y * (down - place.y * out));
}
