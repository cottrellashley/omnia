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

// It takes 1 to 3 readings for each weather that is there: fewer from afar.
fn clouds(spot: Spot, sky: Sky) -> Skin {
  // Along the equator the winds blow toward the west, and in the middle latitudes toward the east. In radians a day.
  let far = spot.north * spot.north;
  let wind = -0.07 + far * (0.85 - 0.65 * far);
  var sum = vec4f(0);
  // The two stand here one by one, and not in a list, because some chips give every pixel a list of its own.
  if sky.strength.x > 0 { sum = weather(spot, sky.turned.x, wind * sky.days.x, sky.strength.x); }
  if sky.strength.y > 0 {
    let other = weather(spot, sky.turned.y, wind * sky.days.y, sky.strength.y);
    sum += (1 - sum.w) * other;
  }
  if sky.mean > 0 {
    // A thin veil, a little thicker along the equator and toward the poles.
    let often = 0.015 + 0.03 * exp(-far / 0.015) + 0.07 * far * far;
    sum = mix(sum, vec4f(0, 0, 0, often), sky.mean);
  }
  return Skin(vec3f(0.84, 0.85, 0.86), 0, sum.xyz, sky.share * sum.w, vec3f(0), 0);
}

// How the tops of the clouds of one weather lean along the axes of the body, and how much they hide.
fn weather(spot: Spot, turned: f32, blown: f32, strength: f32) -> vec4f {
  // The weather lies turned over the body, so the body lies turned the other way under the map.
  let turn = abs(turned) + blown;
  let along = vec3f(cos(turn), sin(turn), select(1.0, -1.0, turned < 0));
  let at = vec3f(along.x * spot.at.x + along.y * spot.at.y, along.x * spot.at.y - along.y * spot.at.x, along.z * spot.at.z);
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
  let back = vec3f(along.x * leans.x - along.y * leans.y, along.x * leans.y + along.y * leans.x, along.z * leans.z);
  return vec4f(back * thick, 0.97 * thick);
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
