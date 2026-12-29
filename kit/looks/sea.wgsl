// Open water. It is dark from straight above, and it shines where it sees the lamp. It takes 6 readings.
fn sea(spot: Spot) -> Skin {
  return sea_with(spot, DEEP_WATER);
}

// The colours of water: where it is clearest, and where streams carry the most green along.
struct Water {
  clear: vec3f,
  green: vec3f,
}

// How smooth open water is, from the roughest to the calmest. What is duller than the first is taken for a shore.
const SMOOTH = vec2f(0.81, 0.965);

const DEEP_WATER = Water(vec3f(0.0016, 0.007, 0.0235), vec3f(0.0036, 0.021, 0.041));

fn sea_with(spot: Spot, water: Water) -> Skin {
  let slow = hills_on_hills(2.3 * spot.at + 9.1, 2.3 * spot.pixel, 2, 0.2);
  // Streams wind through each other and carry greener water along, drawn out into threads.
  let stream = spot.at + 0.02 * cross(spot.at, slow.xyz);
  let threads = hills_on_hills(vec3f(31, 31, 52) * stream, 42 * spot.pixel, 2, 0.45).w;
  // Wind lies on the water in long patches, and where it blows the shine is wider and duller.
  let wind = hills_on_hills(vec3f(9, 9, 17) * stream.yxz + 4.4, 13 * spot.pixel, 2, 0.3).w;
  let green = saturate(0.4 + 0.75 * slow.w + 0.3 * threads);
  var skin = matt(mix(water.clear, water.green, green * green));
  // Waves lean by about 8 degrees where a light wind blows, by twice that in a fresh one, and by less in its lee. So a shine
  // on the sea is not one spot of light. It is broken into bright and dull water by the wind and by the streams.
  skin.gloss = clamp(0.888 - 0.02 * slow.w - 0.055 * wind - 0.035 * threads, SMOOTH.x, SMOOTH.y);
  return skin;
}
