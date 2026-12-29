// Land in an age without cold poles: woods grow as far as there is land, and snow lies on the highest mountains alone. It
// takes 11 readings.
fn mild_land(spot: Spot) -> Skin {
  return land_under(spot, PLANTS, 0.8);
}
