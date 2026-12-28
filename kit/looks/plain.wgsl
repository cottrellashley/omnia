// The look of anything that has no look of its own yet: grey ground, a little uneven.
fn plain(spot: Spot) -> Skin {
  let rough = hills_on_hills(3 * spot.at, 3 * spot.pixel, 3, 0.15);
  var skin = matt(vec3f(0.26) * (1 + 0.35 * rough.w));
  skin.leans = 0.055 * rough.xyz;
  return skin;
}
