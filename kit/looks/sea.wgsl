// Open water. It is dark from straight above, and it shines where it sees the lamp. It takes 6 readings.
fn sea(spot: Spot) -> Skin {
  let slow = hills_on_hills(2.3 * spot.at + 9.1, 2.3 * spot.pixel, 2, 0.2);
  // Streams wind through each other and carry greener water along, drawn out into threads.
  let stream = spot.at + 0.02 * cross(spot.at, slow.xyz);
  let threads = hills_on_hills(vec3f(31, 31, 52) * stream, 42 * spot.pixel, 2, 0.45).w;
  // Wind lies on the water in long patches, and where it blows the shine is wider and duller.
  let wind = hills_on_hills(vec3f(9, 9, 17) * stream.yxz + 4.4, 13 * spot.pixel, 2, 0.3).w;
  let green = saturate(0.4 + 0.75 * slow.w + 0.3 * threads);
  var skin = matt(mix(vec3f(0.0016, 0.007, 0.0235), vec3f(0.0036, 0.021, 0.041), green * green));
  skin.gloss = 0.944 - 0.014 * slow.w - 0.016 * wind - 0.006 * threads;
  return skin;
}
